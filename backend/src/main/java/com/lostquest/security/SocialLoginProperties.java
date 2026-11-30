package com.lostquest.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Social login settings. Google's client id is public. Kakao's REST API key stays on the server and is used only to
 * exchange an authorization code for a user access token; the browser uses the separate JavaScript key.
 */
@ConfigurationProperties(prefix = "app.social-login")
public record SocialLoginProperties(@DefaultValue Google google, @DefaultValue Kakao kakao) {

    public record Google(String clientId) {
        public boolean configured() {
            return clientId != null && !clientId.isBlank();
        }
    }

    public record Kakao(String restApiKey) {
        public boolean configured() {
            return restApiKey != null && !restApiKey.isBlank();
        }
    }
}
