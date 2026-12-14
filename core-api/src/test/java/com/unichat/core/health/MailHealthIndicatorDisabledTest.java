package com.unichat.core.health;

import java.io.IOException;
import java.io.UncheckedIOException;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.boot.health.contributor.HealthContributor;
import org.springframework.boot.mail.autoconfigure.MailHealthContributorAutoConfiguration;
import org.springframework.boot.mail.autoconfigure.MailSenderAutoConfiguration;
import org.springframework.boot.mail.health.MailHealthIndicator;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import static org.assertj.core.api.Assertions.assertThat;

/** Verifies Core API disables Spring Boot's SMTP health indicator while keeping mail sending enabled. */
class MailHealthIndicatorDisabledTest {

    private static ApplicationContextRunner runnerWithApplicationYaml() {
        return new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(
                MailSenderAutoConfiguration.class,
                MailHealthContributorAutoConfiguration.class
            ))
            .withPropertyValues("MAIL_USERNAME=test@example.com", "MAIL_PASSWORD=test-secret")
            .withInitializer(MailHealthIndicatorDisabledTest::loadApplicationYaml);
    }

    private static void loadApplicationYaml(ConfigurableApplicationContext context) {
        try {
            var sources = new YamlPropertySourceLoader()
                .load("application-yml", new ClassPathResource("application.yml"));
            for (PropertySource<?> source : sources) {
                context.getEnvironment().getPropertySources().addLast(source);
            }
        } catch (IOException ex) {
            throw new UncheckedIOException("Failed to load application.yml for test context", ex);
        }
    }

    @Test
    void shouldDisableMailHealthIndicatorUsingApplicationConfig() {
        // Arrange and Act
        runnerWithApplicationYaml().run(context -> {
            // Assert
            assertThat(context).hasSingleBean(JavaMailSenderImpl.class);
            assertThat(context).doesNotHaveBean(MailHealthIndicator.class);
            assertThat(context).doesNotHaveBean("mailHealthContributor");
            assertThat(context).doesNotHaveBean(HealthContributor.class);
        });
    }

    @Test
    void shouldRegisterMailHealthIndicatorWhenExplicitlyEnabled() {
        // Arrange and Act
        runnerWithApplicationYaml()
            .withPropertyValues("management.health.mail.enabled=true")
            .run(context -> {
                // Assert
                assertThat(context).hasSingleBean(JavaMailSenderImpl.class);
                assertThat(context).hasSingleBean(MailHealthIndicator.class);
                assertThat(context).hasBean("mailHealthContributor");
                assertThat(context).hasSingleBean(HealthContributor.class);
            });
    }
}

