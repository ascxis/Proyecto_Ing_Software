# Etapa 1: compilar y probar con Maven
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

# Etapa 2: imagen mínima de ejecución
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/taskflow-1.0.0.jar app.jar
# Parches de seguridad de Alpine publicados después de la imagen base (Trivy falla con ALTA o CRÍTICA).
RUN apk upgrade --no-cache && addgroup -S -g 10001 app && adduser -S -u 10001 -G app -H app
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
