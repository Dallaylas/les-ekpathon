# Contributing

Fast hackathon workflow. Keep `main` working at all times.

## 1. Branch from an up-to-date `main`

```bash
git checkout main
git pull origin main
git checkout -b feat/<short-name>   # new feature
git checkout -b fix/<short-name>    # bug fix
```

## 2. Commit small and often

Write clear messages that say what changed, e.g. `feat: add login form` or `fix: handle empty search results`.

## 3. Rebase before pushing

```bash
git pull --rebase origin main
git push -u origin <your-branch>
```

## 4. Open a pull request and merge within a few hours

- Fill in the PR template (what changed, how to test, screenshots if UI).
- Keep PRs under about **200 lines** when possible. Split bigger work.
- Get one approval, then merge. Don't let PRs sit.

## 5. Never commit secrets

- No API keys, passwords, or tokens in code or commits.
- Real values go in `.env` (git-ignored). Only `.env.example` with placeholders is committed.
- If a secret is committed by accident, tell the team right away and rotate it.
