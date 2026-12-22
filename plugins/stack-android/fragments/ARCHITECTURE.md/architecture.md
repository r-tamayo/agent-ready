## Layers

Data flows up as state, and events flow down as function calls:

    screen (Compose)  →  ViewModel  →  repository  →  data source (database, network, DataStore)

- **UI:** composables and their ViewModel. A ViewModel talks to repositories, never to a data source.
- **Data:** a repository is the only way to reach its data. It exposes `Flow` for reading and `suspend` functions for actions, and returns app models, not database or network types.
- **Domain:** use cases, added only when several ViewModels need the same logic.

Dependencies point one way, left to right. The data layer never knows about the UI.
