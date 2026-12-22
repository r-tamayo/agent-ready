# Maestro failure modes

- **Flow depends on another:** a flow only passes after a different one ran. Each must work on a freshly reset app.
- **Fixed waits or coordinates:** taps at screen positions or sleeps, instead of finding text or an id.
- **Ids that don't exist:** a flow looks for a Compose `testTag`, but `testTagsAsResourceId` isn't set, so Maestro can't see it.
