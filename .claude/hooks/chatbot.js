"use strict";

/*
 * Cute text-based RAG chatbot for the Kanban demo (bottom right of the page).
 * This is page code loaded by index.html, not a Claude Code hook.
 *
 * RAG here means: retrieve the best passages from a small help-desk knowledge
 * base plus the live board, then answer from those passages only and name the
 * source. There is no language model and no network call.
 *
 * Fires "chatbot:open" and "chatbot:close" on document for other hooks.
 * Uses state, isOverdue() and formatDate() from index.html.
 */
(() => {
  const GREETING = "Hi I am your IT assistant, how can i help you ?";

  /* ========== Knowledge base (fictitious demo content) ========== */
  const KNOWLEDGE = [
    ["Password reset", "To reset your password, open the self-service password page on your intranet, verify with MFA, then choose a new password of at least 12 characters. If your account is locked, contact the IT service desk.", "forgot password locked account login sign in"],
    ["Multi-factor authentication", "MFA asks for a second proof when you sign in, such as an authenticator app prompt. If you change phones, ask the IT service desk to re-enrol your device. Never approve a prompt you did not start.", "mfa 2fa otp authenticator token phone"],
    ["VPN and remote access", "Connect to the corporate VPN before opening internal systems from home. If it fails, check your internet connection, restart the VPN client and confirm your MFA prompt.", "vpn remote home wifi network connect"],
    ["Phishing and suspicious email", "Do not click links or open attachments in a suspicious email. Report it with your mail client's report button or forward it to the security team. If you already entered a password, change it at once and tell IT.", "phishing scam spam link security incident malware virus"],
    ["Software and hardware requests", "Raise a request with the IT service desk, giving the business reason and your manager's approval. Do not install unapproved software.", "install software laptop monitor request licence equipment"],
    ["Adding a task", "On the Board tab, fill in the Add Task form: title, project, category, assignee and due date are required, and the due date cannot be in the past. Then press Add Task.", "add create new task card form"],
    ["Moving a task", "Drag a card to another column, or press Move on the card and choose the column. The columns are Backlog, In Progress, Blocked and Done.", "move drag drop change status column card"],
    ["Deleting a task", "Press the × button on a card, then Yes to confirm. A deleted card cannot be brought back.", "delete remove card task"],
    ["Filtering tasks", "Use the filters above the board to narrow cards by project, assignee or priority. Press Clear filters to see everything again.", "filter search find narrow"],
    ["Timeline and Status tabs", "The Timeline tab shows each task's due date by project. The Status tab shows the status mix, open tasks by priority and project health.", "timeline gantt status chart report health progress"],
    ["Saving data", "This is a demo: nothing is saved. Refreshing the page resets the board to the sample tasks.", "save saved refresh reload lost data"],
    ["Email notification", "Adding a task also sends an email through FormSubmit. The page must be served over http, and the address needs a one-time activation. If sending fails, the card stays on the board.", "email mail notification formsubmit send failed"],
    ["IT meeting", "The IT meeting is on Wednesday, 30 December 2026 at 10:00 am in Room 888. Attendance is mandatory.", "meeting when where room reminder attendance"]
  ];

  /* ========== Retrieval (BM25) ========== */
  const STOPWORDS = new Set("a an and are as at be been but by can could do does for from had has have hello help hey hi how i if in is it its me my need not of on or our please so tell thank thanks that the their them there these they this to was we what when where which who why will with would you your about task tasks".split(" "));

  const words = (text) => String(text).toLowerCase().match(/[a-z0-9]+/g) || [];
  const stem = (word) => (word.length > 4 ? word.replace(/(ing|ed|es|s)$/, "") : word.replace(/s$/, ""));
  const terms = (text) => words(text).filter((w) => !STOPWORDS.has(w)).map(stem);

  // The board changes, so task documents are rebuilt for every question.
  function documents() {
    const help = KNOWLEDGE.map(([title, text, keywords]) => ({
      source: `Help article: ${title}`, text, terms: terms(`${title} ${title} ${text} ${keywords}`)
    }));
    const tasks = state.tasks.map((task) => ({
      source: `Board: ${task.id}`,
      text: describe(task),
      terms: terms(`${task.title} ${task.title} ${task.description} ${task.project} ${task.category} ${task.assignee}`)
    }));
    return help.concat(tasks);
  }

  function retrieve(question) {
    const query = [...new Set(terms(question))];
    const docs = documents();
    const average = docs.reduce((sum, d) => sum + d.terms.length, 0) / docs.length;
    const found = new Map(query.map((t) => [t, docs.filter((d) => d.terms.includes(t)).length]));
    return docs
      .map((doc) => ({
        ...doc,
        score: query.reduce((sum, term) => {
          const tf = doc.terms.filter((t) => t === term).length;
          if (!tf) return sum;
          const idf = Math.log(1 + (docs.length - found.get(term) + 0.5) / (found.get(term) + 0.5));
          return sum + idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * doc.terms.length / average));
        }, 0)
      }))
      .filter((doc) => doc.score > 1)
      .sort((a, b) => b.score - a.score);
  }

  /* ========== Board questions ("what is overdue?") ========== */
  function describe(task) {
    const late = isOverdue(task) ? ", OVERDUE" : "";
    return `${task.id} “${task.title}”: ${task.status}${late}, ${task.priority} priority, ${task.assignee}, due ${formatDate(task.dueDate)}.`;
  }

  function askBoard(question) {
    const q = ` ${words(question).join(" ")} `;
    const has = (phrase) => q.includes(` ${words(phrase).join(" ")} `);

    const number = question.match(/\b(?:UOB-ITPM-)?(\d{4})\b/i);
    const byId = number && state.tasks.find((t) => t.id.endsWith(`-${number[1]}`));
    if (byId) return { text: `${describe(byId)} ${byId.description}`, source: `Board: ${byId.id}` };

    // "How do I move a card to Done?" is a help question, not a board query.
    if (/\bhow (do|can|to|should)\b|\bmean/i.test(question)) return null;

    const asksForList = /\b(tasks?|cards?|list|show|which|what|any|how many|who)\b/i.test(question);
    const tests = [];
    const labels = [];
    const add = (label, test) => { labels.push(label); tests.push(test); };

    const person = [...new Set(state.tasks.map((t) => t.assignee))]
      .find((name) => words(name).length && (has(name) || has(words(name)[0])));
    if (person) add(`assigned to ${person}`, (t) => t.assignee === person);

    const project = [...new Set(state.tasks.map((t) => t.project))].find(has);
    if (project) add(`in ${project}`, (t) => t.project === project);

    if (asksForList) {
      if (has("overdue") || has("late")) add("overdue", isOverdue);
      const status = [["Blocked", ["blocked", "stuck"]], ["In Progress", ["in progress", "ongoing"]], ["Done", ["done", "completed", "finished"]], ["Backlog", ["backlog"]]]
        .find(([, phrases]) => phrases.some(has));
      if (status) add(`in ${status[0]}`, (t) => t.status === status[0]);
      const priority = ["Critical", "High", "Medium", "Low"].find(has);
      if (priority) add(`${priority} priority`, (t) => t.priority === priority);
      if (!tests.length && /\bhow many\b.*\b(tasks?|cards?)\b|\b(all|list|show)\b.*\b(tasks|cards)\b/i.test(question)) add("on the board", () => true);
    }
    if (!tests.length) return null;

    const matches = state.tasks.filter((t) => tests.every((test) => test(t)));
    const heading = `${matches.length} ${matches.length === 1 ? "task" : "tasks"} ${labels.join(", ")}.`;
    return { text: [heading, ...matches.map(describe)].join("\n"), source: "Live board" };
  }

  function answer(question) {
    if (/^\s*(hi|hello|hey)\b[\s!.?]*$/i.test(question)) return { text: GREETING };
    if (/^\s*(thanks|thank you)\b/i.test(question)) return { text: "You are welcome! 💖" };
    const board = askBoard(question);
    if (board) return board;
    const [best] = retrieve(question);
    if (best) return { text: best.text, source: best.source };
    return { text: "Sorry, I could not find that. Try asking about passwords, VPN, phishing, the meeting, or “what is overdue?”. For anything else, contact the IT service desk." };
  }

  /* ========== Widget ========== */
  const FACE = `<svg viewBox="0 0 64 64" aria-hidden="true">
    <g stroke="#2b1b4a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M32 13V7" fill="none"/><circle cx="32" cy="6" r="3.5" fill="#ffe08a"/>
      <rect x="7" y="13" width="50" height="42" rx="18" fill="#fffdf8"/>
      <path d="M25 40q7 7 14 0" fill="none"/>
    </g>
    <circle cx="23" cy="31" r="3.5" fill="#2b1b4a"/><circle cx="41" cy="31" r="3.5" fill="#2b1b4a"/>
    <circle cx="17" cy="39" r="3" fill="#ff8fb3"/><circle cx="47" cy="39" r="3" fill="#ff8fb3"/>
  </svg>`;

  const style = document.createElement("style");
  style.textContent = `
    .chat { position: fixed; right: var(--space-4); bottom: var(--space-4); z-index: 9; display: flex; flex-direction: column; align-items: flex-end; gap: var(--space-3); }
    .chat-launcher { display: flex; flex-direction: column; align-items: center; width: 76px; height: 76px; padding: 4px; border: var(--border); border-radius: 50%; background: var(--pink); box-shadow: var(--shadow); }
    .chat-launcher svg { width: 46px; height: 46px; flex: none; }
    .chat-launcher span { font-size: 0.7rem; font-weight: 700; line-height: 1; }
    .chat-panel { display: flex; flex-direction: column; width: min(340px, calc(100vw - 2rem)); height: min(460px, calc(100vh - 8rem)); overflow: hidden; border: var(--border); border-radius: var(--radius); background: var(--paper); box-shadow: var(--shadow); }
    .chat-panel[hidden] { display: none; }
    .chat-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-bottom: var(--border); background: var(--purple); }
    .chat-head h2 { margin: 0; font-size: 1.05rem; }
    .chat-log { flex: 1; overflow-y: auto; padding: var(--space-3); }
    .chat-msg { width: fit-content; max-width: 90%; margin: 0 0 var(--space-2); padding: var(--space-2) var(--space-3); border: 2px solid var(--ink); border-radius: 14px; font-size: 0.85rem; white-space: pre-line; overflow-wrap: anywhere; }
    .chat-bot { background: var(--white); border-bottom-left-radius: 2px; }
    .chat-user { margin-left: auto; background: var(--blue); border-bottom-right-radius: 2px; }
    .chat-msg small { display: block; margin-top: var(--space-1); color: var(--muted); }
    .chat-form { display: flex; gap: var(--space-2); padding: var(--space-2); border-top: var(--border); }
    .chat-form input { flex: 1; min-width: 0; }
    .toasts { bottom: 7rem; }
    .chat-is-open .toasts { right: auto; left: var(--space-4); }
    footer { padding-bottom: 7rem; }
    @media (prefers-reduced-motion: no-preference) {
      .chat-launcher { animation: bob 1.5s ease-in-out 3; transition: transform 0.2s; }
      .chat-launcher:hover { transform: rotate(-8deg) scale(1.08); }
      .chat-panel { animation: rise 0.3s ease-out; }
    }`;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.className = "chat";
  root.innerHTML = `
    <section class="chat-panel" id="chat-panel" aria-labelledby="chat-title" hidden>
      <div class="chat-head">
        <h2 id="chat-title">IT Assistant</h2>
        <button type="button" class="btn-small" id="chat-close" aria-label="Close chat">×</button>
      </div>
      <div class="chat-log" id="chat-log" role="log" aria-label="Chat messages" tabindex="0"></div>
      <form class="chat-form" id="chat-form">
        <label for="chat-input" class="visually-hidden">Your question</label>
        <input id="chat-input" type="text" maxlength="200" autocomplete="off" placeholder="Ask me something…">
        <button type="submit" class="btn-small">Send</button>
      </form>
    </section>
    <button type="button" class="chat-launcher" id="chat-launcher" aria-label="Ask IT assistant" aria-expanded="false" aria-controls="chat-panel">${FACE}<span>Ask IT</span></button>`;
  document.body.appendChild(root);

  const panel = root.querySelector("#chat-panel");
  const launcher = root.querySelector("#chat-launcher");
  const log = root.querySelector("#chat-log");
  const input = root.querySelector("#chat-input");

  // textContent only: questions and task fields are user-supplied.
  function say(who, text, source) {
    const message = document.createElement("p");
    message.className = `chat-msg chat-${who}`;
    message.textContent = text;
    if (source) {
      const note = document.createElement("small");
      note.textContent = `Source: ${source}`;
      message.appendChild(note);
    }
    log.appendChild(message);
    log.scrollTop = who === "user" ? log.scrollHeight : message.offsetTop - log.offsetTop;
  }

  function setOpen(open) {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("chat-is-open", open);
    if (open) {
      if (!log.children.length) say("bot", GREETING);
      input.focus();
    } else {
      launcher.focus();
    }
    document.dispatchEvent(new CustomEvent(open ? "chatbot:open" : "chatbot:close", { detail: { greeting: GREETING } }));
  }

  launcher.addEventListener("click", () => setOpen(panel.hidden));
  root.querySelector("#chat-close").addEventListener("click", () => setOpen(false));
  panel.addEventListener("keydown", (event) => { if (event.key === "Escape") setOpen(false); });
  root.querySelector("#chat-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    input.value = "";
    say("user", question);
    const reply = answer(question);
    say("bot", reply.text, reply.source);
  });
})();
