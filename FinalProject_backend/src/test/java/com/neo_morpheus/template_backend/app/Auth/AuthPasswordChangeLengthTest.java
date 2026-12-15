package com.neo_morpheus.template_backend.app.Auth;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.neo_morpheus.template_backend.common.GlobalExceptionHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;

/**
 * T-01 邊界值：BR-11 變更密碼時新密碼長度 8～255。
 *
 * <p>從 HTTP 進入 {@code POST /api/auth/password/change}，驗證 Bean Validation 與
 * GlobalExceptionHandler 一起回應的狀態碼。AuthService 以 mock 取代，只在長度合法時才會被呼叫。
 */
class AuthPasswordChangeLengthTest {
    private final AuthService authService = mock(AuthService.class);
    private MockMvc mvc;

    @BeforeEach
    void setup() {
        reset(authService);
        LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        mvc = MockMvcBuilders.standaloneSetup(new AuthController(authService))
            .setControllerAdvice(new GlobalExceptionHandler())
            .setValidator(validator)
            .build();
    }

    @ParameterizedTest(name = "BR11 新密碼長度 {0} → HTTP {1}")
    @CsvSource({
        "7, 400",   // 下界 − 1：無效
        "8, 200",   // 下界：有效
        "255, 200", // 上界：有效
        "256, 400", // 上界 + 1：無效
    })
    void BR11_new_password_length_boundary(int length, int expectedStatus) throws Exception {
        String body = "{\"code\":\"123456\",\"password\":\"" + "a".repeat(length) + "\"}";

        var result = mvc.perform(post("/api/auth/password/change")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().is(expectedStatus));

        if (expectedStatus == 400) {
            // 錯誤格式與 GlobalExceptionHandler 一致：status=false、code=400001
            result.andExpect(jsonPath("$.status").value(false))
                .andExpect(jsonPath("$.code").value(400001));
            verify(authService, never()).changePassword(any());
        } else {
            result.andExpect(jsonPath("$.status").value(true));
            verify(authService).changePassword(any());
        }
    }
}
