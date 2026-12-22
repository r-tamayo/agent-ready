# Ktor failure modes

- **Error read as success:** without `expectSuccess = true` or a status check, a 404 or 500 body is parsed as if it were data.
- **A client per request:** `HttpClient` is expensive to create. Reuse the shared one.
- **No timeout:** `HttpTimeout` isn't installed, so a slow server leaves the screen loading.
- **Secrets in logs:** the `Logging` plugin prints headers or bodies with tokens or personal data in release builds.
- **Strict parsing:** a new field from the server crashes the app because `ignoreUnknownKeys` is off.
- **Wrong parsing exception:** code catches `SerializationException`, but Ktor wraps it in `ContentConvertException`, so the error escapes.
