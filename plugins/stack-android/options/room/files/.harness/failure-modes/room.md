# Room failure modes

- **Wiped data:** `fallbackToDestructiveMigration` deletes the user's data when a migration is missing. Never in a release build.
- **Schema changed without a migration:** an entity changed but the version, migration or exported schema didn't. Users who update crash on launch.
- **Room 2 code:** imports from `androidx.room`, or migrations that use `SupportSQLiteDatabase`.
- **Partial write:** several related writes run without a transaction, so a failure leaves half of them.
- **Entity in the UI:** a screen or ViewModel uses a Room entity instead of an app model.
