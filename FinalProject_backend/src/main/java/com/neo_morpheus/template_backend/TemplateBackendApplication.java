package com.neo_morpheus.template_backend;

import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
public class TemplateBackendApplication {

	public static void main(String[] args) {
		loadDotenv();
		SpringApplication.run(TemplateBackendApplication.class, args);
	}

	private static void loadDotenv() {
		Dotenv dotenv = Dotenv.configure()
			.ignoreIfMissing()
			.load();
		dotenv.entries().forEach(entry -> {
			if (System.getProperty(entry.getKey()) == null && System.getenv(entry.getKey()) == null) {
				System.setProperty(entry.getKey(), entry.getValue());
			}
		});
	}
}
