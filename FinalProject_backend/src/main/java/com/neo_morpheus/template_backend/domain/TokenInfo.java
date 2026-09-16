package com.neo_morpheus.template_backend.domain;

import java.util.Map;

import lombok.Data;
import lombok.Getter;
import lombok.Setter;

@Data
@Getter
@Setter
public class TokenInfo {
    String subject;
    long expiration;
    Map<String, Object> claims;
}
