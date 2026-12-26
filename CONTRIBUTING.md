# Contributing

One branch and one pull request into `main` per session of [docs/plan.md](docs/plan.md).

## Commit messages

[Conventional commits](https://www.conventionalcommits.org): `type(scope): summary`, for example
`feat(render): port venue map` or `fix(router): keep the selection on reload`.

Types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `style`, `build`, `ci`, `chore`, `revert`.
The header is at most 100 characters. Wrap the body at 72; commitlint rejects lines over 100. CI
checks every commit of a pull request, and a `commit-msg` hook in `.githooks/` checks each new one
(`npm install` turns it on). To check a branch: `npx commitlint --from main`.
