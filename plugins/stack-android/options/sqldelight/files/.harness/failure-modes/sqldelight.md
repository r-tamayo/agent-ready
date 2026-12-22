# SQLDelight failure modes

- **Schema changed without a migration:** a `.sq` table changed but there is no matching `.sqm` file. Users who update crash.
- **Transaction inside a migration:** a `.sqm` file has `BEGIN` or `END TRANSACTION`. SQLDelight already runs it in one.
- **Query on the main thread:** a query runs without moving to a background dispatcher.
- **Partial write:** several related writes run outside `transaction { }`.
