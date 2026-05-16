package com.datalense.backend.dto;

import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record SignupRequest(String name, String email, String password) {
    }

    public record LoginRequest(String email, String password) {
    }

    public record UserDto(UUID id, String name, String email, Instant createdAt) {
    }

    public record AuthResponse(String token, UserDto user) {
    }
}
