// Shows the recorded runs and lets the visitor decide. Nothing is sent anywhere.
{
  const { t, cases } = JSON.parse(document.getElementById("data").textContent);
  const lang = t.lang;
  const tabs = document.getElementById("tabs");
  const panel = document.getElementById("case");
  const live = document.getElementById("live");
  const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const number = (n, digits) => n.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits ?? 3, useGrouping: false });
  // The visitor's fields hold what was typed; "2,5" and "2.5" are the same, and anything else counts as missing.
  const typed = (text) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : null);
  const canChoose = (line) => ["ambiguous", ...CHOICE_DIFFERS].includes(reasons(line)[0]?.rule);

  const NOTE_MIN = 8;

  let current, lines, changes, editing, decision, note;

  function highlighted({ letter: { body }, marks }) {
    let at = 0;
    let html = "";
    for (const [start, end, status, line] of marks) {
      html += `${safe(body.slice(at, start))}<mark class="${status}" data-line="${line ?? ""}">${safe(body.slice(start, end))}</mark>`;
      at = end;
    }
    return html + safe(body.slice(at));
  }

  function lineText(line) {
    const parts = [line.quantity > 0 ? `${count(line.quantity, lang)} ${line.unit}` : ""];
    if (line.sku) parts.push(`${t.sku}: ${line.sku}`);
    else if (line.status === "ask" && line.options.length) parts.push(fill(t.fit, { n: line.options.length }));
    else if (line.options.length) parts.push(`${line.options.length > 1 ? t.nearest_many : t.nearest}: ${line.options.join(", ")}`);
    if (line.net !== null) parts.push(`${t.net} ${money(line.net, lang)}`);
    return parts.filter(Boolean).join(", ");
  }

  const lineKind = (line) => (line.status === "ok" && byPerson(line) ? "yours" : line.status);
  // Not "matches the request" on a line the visitor has changed.
  const lineLabel = (line) => (line.edited && lineKind(line) === "ok" ? t.decided : t[lineKind(line)]);
  const lineResult = (line) =>
    `${lineLabel(line)}<small>${safe(line.findings.map((f) => f.text).join(" ") || (line.edited ? t.edited_sub : t.ok_sub))}</small>`;

  function fields(i) {
    const recorded = current.lines[i];
    const chosen = changes[i]?.sku;
    const options = canChoose(recorded) ? [recorded.sku, ...recorded.options].filter(Boolean) : [];
    const list = options.map((sku) => `<option value="${sku}"${chosen === sku ? " selected" : ""}>${safe(current.products[sku].name)}</option>`);
    const name = (field) => `aria-label="${safe(`${field}: ${recorded.what}`)}"`;
    const product = options.length ? `<label>${t.product}<select id="product-${i}" ${name(t.product)}><option value="">${t.choose}</option>${list.join("")}</select></label>` : "";
    const quantity = lines[i].quantity === null ? "" : count(lines[i].quantity, lang);
    return `<div class="fields"><label>${t.quantity}<input id="quantity-${i}" type="text" inputmode="decimal" autocomplete="off" value="${quantity}" ${name(t.quantity)}></label>${product}</div>`;
  }

  function rows() {
    const items = lines.map(
      (line, i) =>
        `<li data-line="${i}"><div><b>${safe(line.what)}</b><p>${safe(lineText(line))}</p></div><div class="result ${lineKind(line)}">${lineResult(line)}</div>${editing ? fields(i) : ""}</li>`,
    );
    const flags = current.flags.map(
      ({ rule, text }) => `<li><div><b>${t[`flag_${rule}`]}</b><p>${safe(fill(t[`flag_${rule}_t`], { text }))}</p></div><div class="result person">${t[`flag_${rule}_s`]}</div></li>`,
    );
    const missed = current.missed ? `<li><div><b>${t.flag_missed}</b><p>${t.flag_missed_t}</p></div><div class="result person">${t.flag_missed_s}</div></li>` : "";
    return [...items, ...flags, missed].join("");
  }

  function points() {
    const open = lines.filter((line) => lineKind(line) !== "ok").map((line) => [reasons(line)[0].rule, line.what]);
    return [...open, ...current.flags.map(({ rule }) => [rule, ""])].map(
      ([rule, what]) => `<li>${fill(t[`q_${rule}`], { what: what ? `<small>${safe(what)}</small>` : "" })}</li>`,
    );
  }

  function decidePanel() {
    if (decision) {
      const total = lines.reduce((sum, line) => sum + (line.net ?? 0), 0);
      const changed = Object.keys(changes).length;
      const entries = [[t.log_at, new Date(decision.at).toLocaleString(lang === "hu" ? "hu-HU" : "en-GB", { dateStyle: "medium", timeStyle: "short" })], [t.log_what, t[decision.kind]], [t.log_who, t.log_you]];
      if (current.run) entries.push([t.log_model, current.run.model]);
      // Lines that stopped have no price yet, so the sum is only of the ones offered.
      const whole = lines.every((line) => line.net !== null);
      if (total && decision.kind !== "rejected") entries.push([whole ? t.log_total : t.log_total_part, money(total, lang)]);
      if (changed) entries.push([t.log_changes, changed]);
      if (note) entries.push([t.log_note, note]);
      return `<h2 id="decide" tabindex="-1">${t.log}</h2><dl class="log">${entries.map(([k, v]) => `<dt>${k}</dt><dd>${safe(v)}</dd>`).join("")}</dl><button type="button" data-do="again">${t.again}</button><p class="small">${t.decide_foot}</p>`;
    }
    const list = points();
    const buttons = current.failed
      ? `<button type="button" class="main" data-do="manual">${t.take_over}</button>`
      : `<button type="button" class="main" data-do="approved">${t.approve}</button><button type="button" data-do="edit">${editing ? t.edit_done : t.edit}</button>`;
    return `<h2 id="decide">${t.decide}</h2><p class="sub">${list.length ? fill(t.points, { n: list.length }) : t.no_points}</p>${list.length ? `<ol>${list.join("")}</ol>` : ""}
      <label>${t.note_label}<textarea id="note" aria-describedby="error">${safe(note)}</textarea></label><p id="error" class="error" role="alert" hidden></p>
      ${buttons}<button type="button" data-do="rejected">${t.reject}</button><p class="small">${t.decide_foot}</p>`;
  }

  function steps() {
    const { took, failed } = current;
    const time = (name) => (!(name in took) ? (failed ? (name === "read" ? t.stopped : t.not_run) : t.not_yet) : took[name] < 0.1 ? t.instant : fill(t.seconds, { n: number(took[name], 1) }));
    const state = [time("read"), time("pair"), time("review"), time("check"), decision ? t.done : t.waits, decision ? t.done : t.waits];
    return state.map((text, i) => `<li><span class="${["ai", "ai", "ai", "", "you", ""][i]}">${t[`s${i + 1}_by`]}</span><b>${t[`s${i + 1}`]}</b>${t[`s${i + 1}_t`]}<em>${text}</em></li>`).join("");
  }

  function runText() {
    if (!current.run) return t.run_simulated;
    const { usd } = current.run;
    return fill(usd === null ? t.run_no_cost : t.run, { ...current.run, usd: usd === null ? "" : number(usd, 2) });
  }

  const draftText = () => (current.failed ? t.draft_none : draft(lines, current.products, current.discount, lang));

  // After a change only these parts are drawn again, so the field in use keeps its focus.
  function refresh() {
    lines = edit(current.lines, changes, current.products, current.discount, lang);
    lines.forEach((line, i) => {
      const row = panel.querySelector(`li[data-line="${i}"]`);
      row.querySelector("b").textContent = line.what;
      row.querySelector("p").textContent = lineText(line);
      row.querySelector(".result").className = `result ${lineKind(line)}`;
      row.querySelector(".result").innerHTML = lineResult(line);
      panel.querySelector(`mark[data-line="${i}"]`).className = lineKind(line);
    });
    panel.querySelector(".decide").innerHTML = decidePanel();
    panel.querySelector(".draft .paper").textContent = draftText();
  }

  function render() {
    const { letter, failed } = current;
    const translation = current.translation && `<div class="translation"><b>${t.translation}</b>${safe(current.translation)}</div>`;
    panel.innerHTML = `<p class="intro">${safe(current.intro)}</p>
      <div class="columns">
        <section><h2>${t.letter}</h2><p class="sub">${failed ? t.letter_sub_failed : t.letter_sub}</p>
          <div class="paper"><header>${t.from}: ${safe(letter.sender.replace(/ <.*/, ""))}\n${t.subject}: ${safe(letter.subject)}</header><div lang="hu">${highlighted(current)}</div>${translation}</div></section>
        <section class="middle"><h2>${failed ? t.lines_failed : t.lines}</h2><p class="sub">${failed ? t.lines_sub_failed : t.lines_sub}</p><ul class="rows">${rows()}</ul>
          ${editing ? `<button type="button" class="plain" data-do="edit">${t.edit_done}</button>` : ""}
          <div class="draft"><h2>${t.draft}</h2><p class="sub">${failed ? t.draft_sub_failed : t.draft_sub}</p><div class="paper">${safe(draftText())}</div></div></section>
        <section class="decide" aria-labelledby="decide">${decidePanel()}</section>
      </div>
      <ol class="steps">${steps()}</ol><p class="run">${runText()}</p>`;
    for (const [i, line] of lines.entries()) panel.querySelector(`mark[data-line="${i}"]`).className = lineKind(line);
  }

  function reset() {
    changes = {};
    lines = edit(current.lines, changes, current.products, current.discount, lang);
    editing = false;
    decision = null;
    note = "";
    render();
  }

  function open(id) {
    current = cases.find((c) => c.id === id) ?? cases[0];
    for (const tab of tabs.children) {
      const on = tab.dataset.id === current.id;
      tab.setAttribute("aria-selected", on);
      tab.tabIndex = on ? 0 : -1;
      if (on) panel.setAttribute("aria-labelledby", tab.id);
    }
    document.getElementById("other").href = `${t.other_href}#${current.id}`;
    reset();
  }

  function choose(id) {
    history.replaceState(null, "", `#${id}`);
    open(id);
  }

  tabs.innerHTML = cases.map((c) => `<button type="button" role="tab" id="tab-${c.id}" aria-controls="case" data-id="${c.id}">${safe(c.title)}</button>`).join("");
  tabs.addEventListener("click", ({ target }) => target.dataset.id && choose(target.dataset.id));
  tabs.addEventListener("keydown", (event) => {
    const all = [...tabs.children];
    const at = all.indexOf(document.activeElement);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const tab = all[(to + all.length) % all.length];
    tab.focus();
    choose(tab.dataset.id);
  });

  panel.addEventListener("input", ({ target }) => {
    if (target.id === "note") {
      note = target.value;
      document.getElementById("error").hidden = true;
      return;
    }
    const i = Number(target.id.split("-")[1]);
    const recorded = current.lines[i];
    const quantity = typed(document.getElementById(`quantity-${i}`).value);
    const sku = document.getElementById(`product-${i}`)?.value;
    delete changes[i];
    if (sku) changes[i] = { quantity, sku };
    else if (quantity !== recorded.quantity) changes[i] = { quantity };
    refresh();
    live.textContent = `${t.rechecked}: ${lineLabel(lines[i])}. ${lines[i].findings.map((f) => f.text).join(" ")}`;
  });

  panel.addEventListener("click", ({ target }) => {
    const action = target.dataset.do;
    if (!action) return;
    if (action === "again") {
      reset();
      document.querySelector('[data-do="approved"], [data-do="manual"]').focus();
      return;
    }
    if (action === "edit") {
      editing = !editing;
      render();
      (editing ? document.getElementById("quantity-0") : panel.querySelector('[data-do="edit"]')).focus();
      return;
    }
    // A letter or two is not a reason, so a stopped line needs a few words.
    if (action === "approved" && note.trim().length < NOTE_MIN && lines.some((line) => line.status === "person" || byPerson(line))) {
      const error = document.getElementById("error");
      error.textContent = t.note_needed;
      error.hidden = false;
      document.getElementById("note").focus();
      return;
    }
    decision = { kind: action === "approved" && Object.keys(changes).length ? "edited" : action, at: Date.now() };
    editing = false;
    render();
    document.getElementById("decide").focus();
  });

  // Pointing at a line shows which part of the letter it came from.
  for (const [type, on] of [["pointerover", true], ["pointerout", false]]) {
    panel.addEventListener(type, ({ target }) => {
      const row = target.closest(".rows li[data-line]");
      if (row) panel.querySelector(`mark[data-line="${row.dataset.line}"]`).classList.toggle("on", on);
    });
  }

  addEventListener("hashchange", () => cases.some((c) => c.id === location.hash.slice(1)) && open(location.hash.slice(1)));
  open(location.hash.slice(1));
}
