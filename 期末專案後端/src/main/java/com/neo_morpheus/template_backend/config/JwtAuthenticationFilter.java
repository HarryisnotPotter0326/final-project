package com.neo_morpheus.template_backend.config;

import java.io.IOException;
import java.util.List;
import java.util.Map;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.neo_morpheus.template_backend.utils.JwtUtils;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtUtils jwtUtils;

    public JwtAuthenticationFilter(JwtUtils jwtUtils) {
        this.jwtUtils = jwtUtils;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7);
        try {
            String userIdStr = jwtUtils.extractUsername(token);
            if (userIdStr != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                String roleId = jwtUtils.extractClaim(token, claims -> {
                    Object role = claims.get("role");
                    return role == null ? null : role.toString();
                });
                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    userIdStr,
                    null,
                    List.of()
                );
                if (roleId != null && !roleId.isBlank()) {
                    auth.setDetails(Map.of("role", roleId));
                } else {
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                }
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        } catch (Exception ex) {
            // Ignore invalid token and continue, Security will handle authorization
        }

        filterChain.doFilter(request, response);
    }
}
