package com.neo_morpheus.template_backend.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * T-14 契約測試。
 *
 * <ol>
 *   <li>啟動應用後取得 /v3/api-docs，與快照 src/test/resources/contract/openapi-snapshot.json 比對：
 *       快照中的路徑、HTTP 方法、參數、請求內容型別、Schema 欄位只要被刪除、改名或改型別，測試就失敗
 *       （新增不影響）。快照不存在，或以 -Dcontract.update=true 執行時，寫入新快照。</li>
 *   <li>前端 src/app/apis 與 src/shared 中各 service 使用的網址，在快照裡都要找得到。</li>
 * </ol>
 */
class OpenApiContractIT extends AbstractIntegrationIT {
    static final Path SNAPSHOT = Path.of("src", "test", "resources", "contract", "openapi-snapshot.json");
    static final Path FRONTEND_SRC = Path.of("..", "src");
    private static final ObjectMapper JSON = new ObjectMapper().enable(SerializationFeature.INDENT_OUTPUT);

    private JsonNode current;

    @BeforeEach
    void loadCurrentContract() throws IOException {
        var response = new ApiClient("http://localhost:" + port, null).get("/v3/api-docs");
        assertThat(response.status()).as("/v3/api-docs 不需登入").isEqualTo(200);
        current = JSON.readTree(response.body());
        if (!Files.exists(SNAPSHOT) || Boolean.getBoolean("contract.update")) {
            Files.createDirectories(SNAPSHOT.getParent());
            // 移除 servers（含隨機連接埠），其餘原樣保存
            ((com.fasterxml.jackson.databind.node.ObjectNode) current).remove("servers");
            Files.writeString(SNAPSHOT, JSON.writeValueAsString(current), StandardCharsets.UTF_8);
        }
    }

    @Test
    void T14_no_path_method_parameter_or_schema_field_was_removed_renamed_or_retyped() throws IOException {
        JsonNode snapshot = JSON.readTree(Files.readString(SNAPSHOT, StandardCharsets.UTF_8));
        List<String> breaking = new ArrayList<>();

        for (Iterator<Map.Entry<String, JsonNode>> paths = snapshot.path("paths").fields(); paths.hasNext(); ) {
            var path = paths.next();
            JsonNode currentPath = current.path("paths").path(path.getKey());
            for (Iterator<Map.Entry<String, JsonNode>> ops = path.getValue().fields(); ops.hasNext(); ) {
                var op = ops.next();
                String id = op.getKey().toUpperCase() + " " + path.getKey();
                JsonNode currentOp = currentPath.path(op.getKey());
                if (currentOp.isMissingNode()) {
                    breaking.add("刪除或改名端點：" + id);
                    continue;
                }
                for (JsonNode param : op.getValue().path("parameters")) {
                    JsonNode match = findParam(currentOp, param.path("name").asText(), param.path("in").asText());
                    if (match == null) {
                        breaking.add("刪除或改名參數：" + id + " " + param.path("name").asText());
                    } else if (!typeOf(param.path("schema")).equals(typeOf(match.path("schema")))) {
                        breaking.add("參數改型別：" + id + " " + param.path("name").asText());
                    }
                }
                JsonNode body = op.getValue().path("requestBody").path("content");
                for (Iterator<String> types = body.fieldNames(); types.hasNext(); ) {
                    String type = types.next();
                    JsonNode currentBody = currentOp.path("requestBody").path("content").path(type);
                    if (currentBody.isMissingNode()) {
                        breaking.add("請求內容型別改變：" + id + " " + type);
                    } else if (!typeOf(body.path(type).path("schema")).equals(typeOf(currentBody.path("schema")))) {
                        breaking.add("請求 Schema 改變：" + id);
                    }
                }
            }
        }

        JsonNode schemas = snapshot.path("components").path("schemas");
        for (Iterator<Map.Entry<String, JsonNode>> it = schemas.fields(); it.hasNext(); ) {
            var schema = it.next();
            JsonNode currentSchema = current.path("components").path("schemas").path(schema.getKey());
            if (currentSchema.isMissingNode()) {
                breaking.add("刪除或改名 Schema：" + schema.getKey());
                continue;
            }
            for (Iterator<Map.Entry<String, JsonNode>> props = schema.getValue().path("properties").fields(); props.hasNext(); ) {
                var prop = props.next();
                JsonNode currentProp = currentSchema.path("properties").path(prop.getKey());
                if (currentProp.isMissingNode()) {
                    breaking.add("刪除或改名欄位：" + schema.getKey() + "." + prop.getKey());
                } else if (!typeOf(prop.getValue()).equals(typeOf(currentProp))) {
                    breaking.add("欄位改型別：" + schema.getKey() + "." + prop.getKey()
                        + " " + typeOf(prop.getValue()) + " → " + typeOf(currentProp));
                }
                Set<String> removedEnum = new TreeSet<>();
                prop.getValue().path("enum").forEach(v -> removedEnum.add(v.asText()));
                currentProp.path("enum").forEach(v -> removedEnum.remove(v.asText()));
                if (!removedEnum.isEmpty()) {
                    breaking.add("列舉值被移除：" + schema.getKey() + "." + prop.getKey() + " " + removedEnum);
                }
            }
        }

        assertThat(breaking).as("破壞性契約變更").isEmpty();
    }

    @Test
    void T14_every_frontend_api_url_exists_in_contract() throws IOException {
        JsonNode snapshot = JSON.readTree(Files.readString(SNAPSHOT, StandardCharsets.UTF_8));
        Set<String> contractPaths = new TreeSet<>();
        snapshot.path("paths").fieldNames().forEachRemaining(p -> contractPaths.add(normalize(p)));

        Set<String> frontendUrls = frontendApiUrls();
        assertThat(frontendUrls).as("從前端程式碼擷取到的網址").hasSizeGreaterThan(40);

        Set<String> missing = new TreeSet<>();
        for (String url : frontendUrls) {
            if (contractPaths.stream().noneMatch(path -> matches(path, url))) {
                missing.add(url);
            }
        }
        assertThat(missing).as("前端使用但後端契約沒有的網址").isEmpty();
    }

    // ------------------------------------------------------------------ 輔助

    private static JsonNode findParam(JsonNode op, String name, String in) {
        for (JsonNode p : op.path("parameters")) {
            if (name.equals(p.path("name").asText()) && in.equals(p.path("in").asText())) {
                return p;
            }
        }
        return null;
    }

    /** 型別簽章：type、format、$ref、陣列元素型別、additionalProperties 型別。 */
    private static String typeOf(JsonNode schema) {
        if (schema == null || schema.isMissingNode()) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        sb.append(schema.path("type").asText("")).append('|').append(schema.path("format").asText(""))
            .append('|').append(schema.path("$ref").asText(""));
        if (schema.has("items")) {
            sb.append("|items:").append(typeOf(schema.path("items")));
        }
        if (schema.path("additionalProperties").isObject()) {
            sb.append("|map:").append(typeOf(schema.path("additionalProperties")));
        }
        return sb.toString();
    }

    static Set<String> frontendApiUrls() throws IOException {
        Pattern literal = Pattern.compile("(['\"`])((?:\\$\\{this\\.baseUrl\\}|\\$\\{base\\}|/api)(?:(?!\\1).)*)\\1");
        Set<String> urls = new TreeSet<>();
        for (Path root : List.of(FRONTEND_SRC.resolve("app").resolve("apis"), FRONTEND_SRC.resolve("shared"))) {
            try (Stream<Path> files = Files.walk(root)) {
                for (Path file : files.filter(f -> f.toString().endsWith(".ts") && !f.toString().endsWith(".spec.ts")).toList()) {
                    String source = Files.readString(file, StandardCharsets.UTF_8);
                    Matcher matcher = literal.matcher(source);
                    while (matcher.find()) {
                        String url = matcher.group(2)
                            .replace("${this.baseUrl}", "/api")
                            .replaceAll("\\?.*$", "")
                            .replaceAll("\\$\\{[^}]*}", "{}");
                        if (url.equals("/api") || url.equals("/api/") || url.startsWith("/api{}")
                            || url.contains("/api/mock") || !url.startsWith("/api/")) {
                            continue; // 純前綴或完全動態組成的路徑無法靜態比對
                        }
                        urls.add(url.replaceAll("/+$", ""));
                    }
                }
            }
        }
        return urls;
    }

    private static String normalize(String path) {
        return path.replaceAll("\\{[^}]*}", "{}");
    }

    private static boolean matches(String contractPath, String frontendUrl) {
        String[] a = contractPath.split("/");
        String[] b = frontendUrl.split("/");
        if (a.length != b.length) {
            return false;
        }
        for (int i = 0; i < a.length; i++) {
            if (a[i].equals("{}") || b[i].equals("{}")) {
                continue;
            }
            if (!a[i].equals(b[i])) {
                return false;
            }
        }
        return true;
    }
}
