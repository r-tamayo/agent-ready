# Network with Ktor

The shared client and its error handling, without calling a real server; the first feature that needs one adds its own requests.

- With modules, this is `core:network`. One function creates the `HttpClient` from an engine passed in, so tests can pass a `MockEngine`. The app uses the OkHttp engine.
- Install `HttpTimeout` and `ContentNegotiation` with JSON that ignores unknown keys. Set `expectSuccess = true`.
- One wrapper for calls turns failures into the app's own error types: no connection (`IOException`, which includes timeouts), an error status (`ResponseException`), and an unreadable answer. For the last one catch `ContentConvertException`: Ktor wraps the serializer's own exception in it. Catch only these types, so cancellation passes through.
- Add the `INTERNET` permission to the manifest.

## Done when
- [ ] `MockEngine` tests cover a good answer with an unknown field, an error status, a lost connection, an unreadable answer and cancellation
- [ ] No Ktor type appears outside the network code
