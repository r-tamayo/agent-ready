# Package structure

Keep the single `app` module and arrange its packages as described in `ARCHITECTURE.md`: the template's screen, ViewModel and navigation key go to `feature.main`, its repository to `data`, its theme to `ui`. Tests move with their code.

Gradle can't enforce rules between packages, so add detekt's `ForbiddenImport` rule for the one that matters most: `data` never imports from `feature`.

## Done when
- [ ] The packages match `ARCHITECTURE.md`, and the unit tests still run
- [ ] An import from `feature` in `data` fails `./scripts/check.sh`
