package com.neo_morpheus.template_backend.utils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.regex.Pattern;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * 密碼雜湊與比對（BCrypt）。
 * 相容尚未雜湊之舊資料：資料庫中仍為明碼之密碼可比對成功，由呼叫端於登入成功後改存雜湊。
 */
@Component
public class PasswordHasher {

    private static final Pattern BCRYPT_HASH = Pattern.compile("^\\$2[aby]?\\$\\d{2}\\$[./A-Za-z0-9]{53}$");

    private final PasswordEncoder passwordEncoder;

    public PasswordHasher(PasswordEncoder passwordEncoder) {
        this.passwordEncoder = passwordEncoder;
    }

    public String hash(String rawPassword) {
        return passwordEncoder.encode(rawPassword);
    }

    public boolean matches(String rawPassword, String storedPassword) {
        if (rawPassword == null || storedPassword == null) {
            return false;
        }
        if (isHashed(storedPassword)) {
            return passwordEncoder.matches(rawPassword, storedPassword);
        }
        // 舊資料仍為明碼：以固定時間比較，避免以回應時間推測密碼
        return MessageDigest.isEqual(
            rawPassword.getBytes(StandardCharsets.UTF_8),
            storedPassword.getBytes(StandardCharsets.UTF_8)
        );
    }

    public boolean isHashed(String storedPassword) {
        return storedPassword != null && BCRYPT_HASH.matcher(storedPassword).matches();
    }
}
