package com.lostquest.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * SIGNED_IN carries the same token fields as {@link LoginResponse}. EMAIL_REQUIRED means the provider gave no
 * verified email for a new account: nothing was saved, and the client should resend with an email.
 * {@code providerAccessToken} is set only for Kakao EMAIL_REQUIRED after a one-time auth code was exchanged.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record SocialLoginResponse(
        Status status,
        String accessToken,
        String tokenType,
        Long expiresIn,
        AuthUserResponse user,
        String providerAccessToken
) {
    public enum Status { SIGNED_IN, EMAIL_REQUIRED }

    public static SocialLoginResponse signedIn(LoginResponse login) {
        return new SocialLoginResponse(Status.SIGNED_IN, login.accessToken(), login.tokenType(), login.expiresIn(), login.user(), null);
    }

    public static SocialLoginResponse emailRequired() {
        return new SocialLoginResponse(Status.EMAIL_REQUIRED, null, null, null, null, null);
    }

    public static SocialLoginResponse emailRequired(String providerAccessToken) {
        return new SocialLoginResponse(Status.EMAIL_REQUIRED, null, null, null, null, providerAccessToken);
    }
}
