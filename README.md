# kanban20

A single-file, retro-styled Kanban board and project dashboard for an IT PMO, built with vanilla HTML, CSS and JavaScript.

**Live demo:** https://alfredang.github.io/kanban20/

> This is a training demo, not an official system of any bank. The sample tasks and names are fictitious. Enter fictitious data only.

![The retro-styled dashboard: mascot header, six large KPI boxes, Board, Timeline and Status tabs, the add-task form and four columns of sample task cards](docs/screenshot.png)

## Features

- Four columns: Backlog, In Progress, Blocked and Done
- Add tasks with a title, description, project, category, assignee, priority, due date and status, with form validation
- Move cards by drag and drop, or with the Move button using a mouse or keyboard
- Delete cards, with an inline confirmation
- Filter by project, assignee name and priority
- Large KPI boxes for the total, each status and overdue tasks, and an overdue badge on late cards
- Timeline tab: task due dates per project against today, with a milestone list
- Status tab: status donut chart, open tasks by priority and a health card for each project
- Cute retro design with a mascot and animations, which are turned off when your system asks for reduced motion
- Optional email notification for each new task, through [FormSubmit](https://formsubmit.co)
- Keyboard-operable tabs, labelled inputs, visible focus rings and a responsive layout

## How to run

Double-click `index.html`, or serve the folder:

```
python -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/index.html.

A refresh resets the board to the sample tasks. This is by design: nothing is stored.

## Email notifications

The repository ships with a placeholder address, so the live demo does not deliver email. Adding a task there still sends its details to FormSubmit.

To receive notifications in your own copy:

1. Set the address in `FORMSUBMIT_ENDPOINT` at the top of the script in `index.html`. An address committed to a public repository or served on a public page can be read by anyone, so use the random-string alias FormSubmit gives you instead of your email address.
2. Add one task, then click the activation link FormSubmit emails to you. This is needed once per address.
3. Serve the page over http or https. FormSubmit rejects pages opened from `file://`.

If the email fails, the card is still added and a warning is shown.

## Tech stack

HTML, CSS and JavaScript in one file. No frameworks, packages or build step.

## Deployment

Every push to `main` runs [`.github/workflows/pages.yml`](.github/workflows/pages.yml), which publishes only `index.html` to GitHub Pages. The workflow can also be started by hand from the Actions tab.
