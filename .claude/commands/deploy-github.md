---
description: Security-scan, then push to a GitHub repo, write the README, deploy to GitHub Pages with Actions, and fill in the About section
argument-hint: <owner/repo or GitHub URL>
allowed-tools: Bash(git status:*), Bash(git log:*), Bash(git diff:*), Bash(git ls-files:*), Bash(git grep:*), Bash(git remote -v), Bash(gh auth status), Bash(gh repo view:*), Bash(gh run list:*), Read, Grep, Glob
---

# Deploy this website to GitHub

GitHub repo from the user: `$ARGUMENTS`

If that is empty, ask for the repo (`owner/name` or a GitHub URL) and stop until you have it. Do not assume the current `origin` is the one wanted.

Do the steps in order. The security scan comes first because anything pushed is public and stays in history. If a step fails, stop, show the error and say what is needed. Do not report a step as done unless you checked it.

`CLAUDE.md` still applies. This command publishes the app and does not change how it works.

## 0. Preflight

- `gh auth status`. If not logged in, ask the user to run `gh auth login`. The token needs the `repo` and `workflow` scopes.
- Turn `$ARGUMENTS` into `OWNER/REPO`.
- `gh repo view OWNER/REPO --json visibility,isEmpty,defaultBranchRef,description,homepageUrl,repositoryTopics` to see whether it exists and what is already set.
- `git remote -v`. If `origin` points to a different repo, tell the user both and ask before changing it.
- `git status`. List untracked and modified files and ask which ones belong in the commit. Stage them by name, never with `git add -A`.

## 1. Security scan before pushing

Scan the files to be committed **and** the full history (`git log -p --all`).

- **Secrets:** API keys and tokens (`AKIA`, `ghp_`, `gho_`, `github_pat_`, `sk-`, `AIza`, `xox`), private key blocks, passwords, connection strings with credentials.
- **Files that should not be public:** `.env*`, `*.pem`, `*.key`, `*.log`, `.claude/settings.local.json`, `.playwright-mcp/`, `node_modules/`, `.DS_Store`, `Thumbs.db`. Add any missing entries to `.gitignore`. A `.gitignore` entry does not remove a file that is already tracked, so check `git ls-files` too.
- **Personal data:** real email addresses, phone numbers, internal hostnames or private IPs. Include commit author and committer emails (`git log --all --format='%ae %ce'`).
- **FormSubmit address:** `FORMSUBMIT_ENDPOINT` in `index.html` should be the `YOUR_EMAIL@example.com` placeholder. A real address would be readable by anyone; suggest FormSubmit's random-string alias instead.
- **Network calls:** the only runtime destination allowed is FormSubmit. Report any other `fetch`, external script, stylesheet, font, image or tracker.
- **Branding:** no real bank logo or image file, and the page still says it is a demo using fictitious data.

Show the result as a table: Check | PASS / WARN / FAIL | Details, with `file:line` for each finding. Mask secret values. **On any FAIL or WARN, stop and ask before pushing.** A secret found in history needs to be rotated; do not rewrite history without approval.

## 2. Create or update the README

Keep what is accurate in the existing `README.md`. Write it from what the code actually does:

- Title, one-line description, and a "Live demo" link (filled in at step 4)
- A note that this is a training demo, not an official system of any bank, with fictitious data
- Features
- How to run: double-click `index.html`, or `python -m http.server 8765 --bind 127.0.0.1`
- Email notifications: set `FORMSUBMIT_ENDPOINT`, activate the address once, serve over http (not `file://`)
- A refresh resets the board, by design
- Tech stack and how deployment works

## 3. CI/CD with GitHub Actions

Check `.github/workflows/` first. If `pages.yml` already deploys to Pages, keep it and only fix real problems. Otherwise create it with:

- Triggers: push to `main`, plus `workflow_dispatch`
- Permissions: `contents: read`, `pages: write`, `id-token: write`
- Concurrency group `pages`, `cancel-in-progress: false`
- A step that copies **only the website files** into `_site/`. Never upload the repo root: `CLAUDE.md` and `.claude/` would be served publicly.
- `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`

## 4. Push and create the GitHub Pages site

- If the repo does not exist, ask public or private (Pages on a free plan needs public), then `gh repo create OWNER/REPO --public --source . --remote origin`.
- If the remote has commits that are not local, stop and ask. Never force-push.
- Turn Pages on with Actions as the source, **before** pushing so the first run does not fail:
  `gh api -X POST repos/OWNER/REPO/pages -f build_type=workflow`
  If it is already on (HTTP 409), use `-X PUT` with the same field. On a brand-new empty repo where this fails, push first, run it, then `gh workflow run pages.yml`.
- Put the live URL in the README (`https://OWNER.github.io/REPO/`, owner in lowercase), commit, `git push -u origin main`.
- Find the run for this commit with `gh run list --commit <sha>` and wait with `gh run watch <id> --exit-status`. On failure, show `gh run view <id> --log-failed`.
- Get the real URL from `gh api repos/OWNER/REPO/pages --jq .html_url`. If it differs from the README, fix it and push.

## 5. About section and tags

```
gh repo edit OWNER/REPO \
  --description "<one sentence: what it is and what it is built with>" \
  --homepage "<Pages URL from step 4>" \
  --add-topic kanban,kanban-board,project-management,task-management,pmo,javascript,vanilla-js,html,css,drag-and-drop,formsubmit,static-site,github-pages,github-actions,accessibility,demo
```

Drop any tag the code no longer supports and add ones it now does (GitHub allows 20; lowercase with hyphens). Do not use a bank's name as a tag. Read it back with `gh repo view OWNER/REPO --json description,homepageUrl,repositoryTopics`.

## 6. Scan the live website

The deploy can publish something the repo scan did not predict, so check what is actually served.

- Fetch the live URL and expect HTTP 200. Allow a minute or two after the first deploy.
- Repeat the secret, personal data and network call checks from step 1 on the downloaded page.
- Request `CLAUDE.md`, `README.md`, `.claude/commands/deploy-github.md`, `.git/config`, `.env` and `.github/workflows/pages.yml` under the live URL. Each should return 404.
- Save downloads to a temporary folder outside the repo.

If something sensitive is live, say so first and clearly, and propose the fix.

## 7. Screenshot the live site

- With the Playwright MCP tools, set the viewport to 1440x900, open the live URL and take a full-page screenshot. Do not add a task, so no email is sent.
- Save it as `docs/screenshot.png` and open it to check that the page rendered completely.
- Show it in `README.md` below the "Live demo" link, with descriptive alt text.
- If the user names a document with an answer box for the screenshot, paste it into that box. Check first that the document is closed in Word, keep a backup outside the repo, and do not commit the document.
- Commit `README.md` and `docs/screenshot.png`, then push.

## Report

Give the repo URL, the live URL, the workflow run result, the description and tags set, both scan results and the screenshot path. Name anything skipped, failed or left out of the commit.
