---
status: draft
risk: high
---
# Foundation

Turns the fresh {{stack_label}} template into this project's base: the tools, structure and libraries chosen at setup. It adds no features beyond one small example per part, which the first real feature replaces.

## How to work

- One step at a time, in order. Each step ends with `./scripts/check.sh` passing and its own commit, with `foundation` as the scope.
- Look up versions when you do the step; none are written here on purpose. Use the newest **stable** version of each library that works with the others, and read its release notes for the versions it supports.
- A step may show that a newer SDK or another tool is needed. Ask before downloading it.
- Break each new check once on purpose, see it fail, and restore the code. A check that can't fail protects nothing.
- After the last step, have the whole change reviewed (`reviewer` agent), then set the status to `done` here and in `docs/specs/index.md`.

## Steps

{{steps}}

## Acceptance

{{acceptance}}
