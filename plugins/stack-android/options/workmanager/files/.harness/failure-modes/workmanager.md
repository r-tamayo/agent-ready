# WorkManager failure modes

- **Not safe to repeat:** a retried worker sends, charges or inserts the same thing twice.
- **Duplicate jobs:** work is enqueued without a unique name, so each app start adds another copy.
- **Endless retry:** `Result.retry()` is returned for an error that will never go away.
- **Too much input:** large data is passed as worker input, which is limited to about 10 KB. Pass an id instead.
