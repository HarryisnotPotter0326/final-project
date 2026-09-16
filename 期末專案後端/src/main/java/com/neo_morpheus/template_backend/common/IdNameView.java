package com.neo_morpheus.template_backend.common;

import java.util.UUID;

public record IdNameView(
    UUID id,
    String name
) {
}
