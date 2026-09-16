package com.neo_morpheus.template_backend.utils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

@Component
public class MailUtils {

    public static final String PASSWORD_FORGOT_TEMPLATE = "templates/mail/password_forgot.html";

    private final JavaMailSender mailSender;
    private final String fromAddress;

    public MailUtils(
        JavaMailSender mailSender,
        @Value("${app.mail.from:}") String fromAddress,
        @Value("${spring.mail.username:}") String fallbackFromAddress
    ) {
        this.mailSender = mailSender;
        this.fromAddress = !fromAddress.isBlank() ? fromAddress : fallbackFromAddress;
        System.out.println("MailUtils initialized with fromAddress: " + this.fromAddress);
    }

    public void sendHtml(String to, String subject, String html) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(
                message,
                MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                StandardCharsets.UTF_8.name()
            );
            if (fromAddress != null && !fromAddress.isBlank()) {
                helper.setFrom(fromAddress);
            }
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
        } catch (MessagingException ex) {
            throw new MailSendException("Failed to send email.", ex);
        }
    }

    public void sendHtmlTemplate(String to, String subject, String templatePath) {
        String html = loadTemplate(templatePath);
        sendHtml(to, subject, html);
    }

    public void sendHtmlTemplate(String to, String subject, String templatePath, Map<String, String> variables) {
        String html = loadTemplate(templatePath);
        if (variables != null && !variables.isEmpty()) {
            for (Map.Entry<String, String> entry : variables.entrySet()) {
                html = html.replace("{{" + entry.getKey() + "}}", entry.getValue());
            }
        }
        sendHtml(to, subject, html);
    }

    public String renderPasswordForgotHtml(
        String appName,
        String code,
        int expireMinutes,
        String resetUrl,
        String supportEmail,
        int year
    ) {
        Map<String, String> variables = new LinkedHashMap<>();
        variables.put("appName", valueOrEmpty(appName));
        variables.put("code", valueOrEmpty(code));
        variables.put("expireMinutes", String.valueOf(expireMinutes));
        variables.put("resetUrl", valueOrEmpty(resetUrl));
        variables.put("supportEmail", valueOrEmpty(supportEmail));
        variables.put("year", String.valueOf(year));

        String html = loadTemplate(PASSWORD_FORGOT_TEMPLATE);
        for (Map.Entry<String, String> entry : variables.entrySet()) {
            html = html.replace("{{" + entry.getKey() + "}}", entry.getValue());
        }
        return html;
    }

    public void sendPasswordForgotEmail(
        String to,
        String subject,
        String appName,
        String code,
        int expireMinutes,
        String resetUrl,
        String supportEmail,
        int year
    ) {
        String html = renderPasswordForgotHtml(appName, code, expireMinutes, resetUrl, supportEmail, year);
        sendHtml(to, subject, html);
    }

    public String renderTemporaryPasswordHtml(
        String appName,
        String tempPassword,
        String supportEmail,
        int year
    ) {
        Map<String, String> variables = new LinkedHashMap<>();
        variables.put("appName", valueOrEmpty(appName));
        variables.put("tempPassword", valueOrEmpty(tempPassword));
        variables.put("supportEmail", valueOrEmpty(supportEmail));
        variables.put("year", String.valueOf(year));

        String html = loadTemplate("templates/mail/temporary_password.html");
        for (Map.Entry<String, String> entry : variables.entrySet()) {
            html = html.replace("{{" + entry.getKey() + "}}", entry.getValue());
        }
        return html;
    }

    public void sendTemporaryPasswordEmail(
        String to,
        String subject,
        String appName,
        String tempPassword,
        String supportEmail,
        int year
    ) {
        String html = renderTemporaryPasswordHtml(appName, tempPassword, supportEmail, year);
        sendHtml(to, subject, html);
    }

    private String loadTemplate(String templatePath) {
        Resource resource = new ClassPathResource(templatePath);
        try {
            return StreamUtils.copyToString(resource.getInputStream(), StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new IllegalArgumentException("Email template not found: " + templatePath, ex);
        }
    }

    private String valueOrEmpty(String value) {
        return value == null ? "" : value;
    }
}
