# 0017. Laravel stack: scaffold and recommended preset

- **Status:** Accepted (2026-12-21)
- **Applies:** the model in 0009 to the `stack-laravel` module (PHP + Laravel + MariaDB)

## Scaffold

`laravel new <name> -n --database=mariadb --pest --boost --git` plus the frontend flag (`--livewire`, `--react`, `--vue`, `--svelte`, or none) and `--npm` when a frontend is chosen. Requires PHP ≥ 8.3, Composer and the Laravel installer; the module checks all three, and a reachable MariaDB, before scaffolding.

Checked with Laravel installer 5.33.0, PHP 8.6.1 and Laravel 13 on 2026-12-21. Laravel 13 was released 2026-03-17, with security fixes until 2028-03-17. The installer accepts a dedicated `mariadb` driver.

## Fixed tier (never asked)

- **Database:** MariaDB. Tests run against a real MariaDB test database (`<name>_test`), never SQLite, because SQLite ignores strict mode, column order and parts of JSON behaviour.
- **Tests:** Pest 4.
- **Format:** Pint, run by the format-on-edit hook on `.php` files.
- **Static analysis:** Larastan, starting at level 5; raising it is a normal feature.
- **AI tooling:** Laravel Boost (guidelines, MCP server, skills). Boost writes only inside its `<laravel-boost-guidelines>` block in AGENTS.md and CLAUDE.md, so it coexists with the harness's sections.
- **Checks:** fast = Pint check, Larastan, unit tests; full = fast plus feature tests.

Always asked, even in Recommended: app name.

## Choices

| Capability | Recommended | Step-by-step alternatives |
|---|---|---|
| Frontend | Livewire (pages stay in PHP and Blade) | React · Vue · Svelte · none (API only) |
| Local database | The developer's installed MariaDB, with app and test databases | Sail (Docker) |

## Boundaries

- Deny reading `.env`; deny `php artisan migrate:fresh` and `php artisan db:wipe` (they drop every table).
- High-risk paths: `database/migrations/**`, `config/auth.php`, `routes/**`, `app/Policies/**`, `composer.json`.
- Low-risk paths: `tests/**`, `lang/**`, `*.md`.

## Why

- **One project with all three:** PHP is the language, Laravel the framework written in it, MariaDB the database Laravel stores data in. They are layers of one app, the most common Laravel setup.
- **Livewire:** keeps work in PHP and Blade, with no separate JavaScript framework.
- **Real MariaDB in tests:** Laravel's own team advises running migrations and queries against the engine used in production.
- **Boost:** official, made by Laravel; it plays the role the Android CLI skills play in 0012.

## Open points (settled while building the module)

- Whether `php artisan boost:install` runs fully without questions when called through `laravel new --boost -n`.
- Which Boost-generated files to commit; the Boost docs suggest gitignoring the regenerated ones.

## Sources

- [Laravel 13 release notes](https://laravel.com/docs/13.x/releases) · [Installation](https://laravel.com/docs/13.x/installation) · [Database](https://laravel.com/docs/13.x/database) · [Starter kits](https://laravel.com/docs/13.x/starter-kits)
- [Laravel Boost](https://laravel.com/docs/13.x/boost) · [Sail](https://laravel.com/docs/13.x/sail)
- [Larastan](https://packagist.org/packages/larastan/larastan) · [Pest 4](https://laravel-news.com/pest-4)
- [Test on your production engine (Laravel blog)](https://laravel.com/blog/migrating-pinkary-from-laravel-forge-to-laravel-cloud)
