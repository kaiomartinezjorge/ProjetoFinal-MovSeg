package br.com.movseg;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class MovSegApplication {

    public static void main(String[] args) {
        SpringApplication.run(MovSegApplication.class, args);
    }
}
