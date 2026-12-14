FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /build
COPY gradle/ gradle/
COPY gradlew build.gradle.kts settings.gradle.kts ./
COPY src/main/ src/main/
RUN sed -i 's/\r$//' gradlew && sh gradlew --no-daemon --max-workers=2 bootJar

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
COPY --from=build /build/build/libs/*.jar /app/movseg.jar
COPY render-start.sh /app/render-start.sh
RUN sed -i 's/\r$//' /app/render-start.sh
USER 10001:10001
ENTRYPOINT ["/bin/sh", "/app/render-start.sh"]
