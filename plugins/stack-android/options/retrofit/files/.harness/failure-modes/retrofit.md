# Retrofit failure modes

- **Unhandled error status:** a `suspend` function that returns the body throws `HttpException` on an error status, and nothing catches it.
- **Ignored error status:** a function that returns `Response<T>` is used without checking `isSuccessful`.
- **A client per request:** each `OkHttpClient` has its own threads and connections. Reuse the shared one.
- **Secrets in logs:** the logging interceptor prints headers or bodies with tokens or personal data in release builds.
