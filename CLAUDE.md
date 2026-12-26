# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A demo/training Kanban board for a fictitious bank's internal IT PMO. The app is `index.html` (markup, one `<style>` block, one `<script>` block) plus the chatbot in `.claude/hooks/`: `chatbot.js` (widget and offline retrieval over help articles and the live board) and `voice-greeting-hook.js` (speaks on the `chatbot:open` event). These are page scripts, not Claude Code hooks.

## Commands

There is no build, lint step or test suite.

```
python -m http.server 8765 --bind 127.0.0.1    # then open http://127.0.0.1:8765/index.html
```

Verify changes in a browser. When automating, stub `https://formsubmit.co/**` (e.g. Playwright `page.route`) so no real email is sent. In scripted drag-and-drop, use a viewport tall enough that the page does not scroll mid-drag, or the drag fails and leaves later input stuck.

## Hard constraints

These are requirements from the project owner, not preferences:

- Vanilla HTML, CSS and JavaScript only: no frameworks, npm, bundler or build step. Everything stays in `index.html`, except the chatbot scripts in `.claude/hooks/`, which the Pages workflow must also copy. `index.html` must run by double-clicking.
- No external resources (CDNs, web fonts, image files). The only network call is to FormSubmit.
- No storage APIs of any kind (`localStorage`, `sessionStorage`, IndexedDB, cookies). A refresh resetting the board is intended, and the UI says so.
- No native `alert()` or `confirm()`, and no `!important`.
- No real bank logo or trademark styling, and nothing that imitates an official system. The `UOB-ITPM-` ID prefix and `[UOB IT PMO]` email subject are there because the spec asked for those exact strings.
- Accessibility: a `<label for>` on every input, `aria-label` on icon-only buttons, visible focus rings, and colour never the only signal.

## Architecture

- `state` is the single source of truth (`tasks`, `filters`, `nextId`, and `ui` for the open move menu or delete confirmation). Mutate state, then call `renderBoard()`, which rebuilds all columns through `innerHTML` and also refreshes the KPI boxes, the Timeline tab and the Status tab.
- Every user-supplied string must pass through `escapeHtml()` before it reaches `innerHTML`.
- Because a re-render destroys the focused element, board actions restore focus with `focusCardControl()`.
- Board events (click, keydown, drag and drop) are delegated from `#board`. The add-task and filter forms sit outside the re-rendered area so that typing keeps focus.
- KPI boxes, Timeline and Status cover all tasks; column badges count only the cards that pass the filters.
- Due dates are local `YYYY-MM-DD` strings and are compared as strings (`localDate()`, `isOverdue()`). `new Date("YYYY-MM-DD")` parses as UTC. Seed due dates are relative to today so some are always overdue.
- Task submission is optimistic: the card is added before `notifyNewTask()` runs, and a failure only shows a warning toast.

## FormSubmit

`FORMSUBMIT_ENDPOINT` at the top of the script is the only place for the email address. Each address needs a one-time activation through an emailed link.

FormSubmit returns many errors as HTTP 200 with `success: "false"`, so `res.ok` alone is not enough. It also rejects pages opened from `file://`: double-clicking gives a working board, but email needs the page served over http.
