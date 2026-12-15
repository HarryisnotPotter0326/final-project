package com.neo_morpheus.template_backend.utils;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.UUID;

public class SecurityContextUtil {

    private SecurityContextUtil() {}

    public static UUID getUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }

        Object principal = auth.getPrincipal();

        if (principal instanceof String s) {
            try {
                return UUID.fromString(s);
            } catch (IllegalArgumentException ignore) {}
        }

        return null;
    }

    public static UUID getRoleId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) return null;
    
        Object details = auth.getDetails();
    
        if (details instanceof java.util.Map<?, ?> map) {
            Object role = map.get("role");
            if (role != null) {
                try { return UUID.fromString(role.toString()); }
                catch (IllegalArgumentException ignore) {}
            }
        }
    
        if (details instanceof String s) {
            try { return UUID.fromString(s); } catch (IllegalArgumentException ignore) {}
        }
        if (details instanceof UUID u) return u;
    
        return null;
    }
    
}
