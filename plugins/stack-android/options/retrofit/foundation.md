# Network with Retrofit

The shared client and its error handling, without calling a real server; the first feature that needs one adds its own service.

- With modules, this is `core:network`. One function creates `Retrofit` from a base URL passed in, so tests can point it at MockWebServer.
- One `OkHttpClient` with a `callTimeout`, and the kotlinx.serialization converter with JSON that ignores unknown keys.
- One wrapper for calls turns failures into the app's own error types: no connection (`IOException`), an error status (`HttpException`), and an unreadable answer (`SerializationException`). Catch only these types, so cancellation passes through.
- Add the `INTERNET` permission to the manifest.

## Done when
- [ ] MockWebServer tests cover a good answer with an unknown field, an error status, a lost connection, an unreadable answer and cancellation
- [ ] No Retrofit type appears outside the network code
