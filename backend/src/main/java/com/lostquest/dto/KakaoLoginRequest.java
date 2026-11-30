package com.lostquest.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * {@code accessToken} is the Kakao user access token from the JS SDK. {@code email} is sent only after the
 * server answered EMAIL_REQUIRED (Kakao gave no verified address); it is ignored otherwise.
 */
public record KakaoLoginRequest(
        @NotBlank @Size(max = 4096) String accessToken,
        @Email(regexp = EmailRules.PATTERN, message = EmailRules.MESSAGE) @Size(max = 254) String email
) {
    public KakaoLoginRequest {
        email = email == null || email.isBlank() ? null : email.trim();
    }
}
