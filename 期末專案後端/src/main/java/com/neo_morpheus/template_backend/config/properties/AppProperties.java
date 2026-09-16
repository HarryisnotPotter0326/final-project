package com.neo_morpheus.template_backend.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public class AppProperties {
  private String env;
  private Auth auth = new Auth();

  public static class Auth {
    private boolean captchaEnabled;

    public boolean isCaptchaEnabled() { return captchaEnabled; }
    public void setCaptchaEnabled(boolean captchaEnabled) { this.captchaEnabled = captchaEnabled; }
  }

  public String getEnv() { return env; }
  public void setEnv(String env) { this.env = env; }
  public Auth getAuth() { return auth; }
  public void setAuth(Auth auth) { this.auth = auth; }
}