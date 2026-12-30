// The browser's copy of what `rfq edit` does: the checks that depend on the quantity, the price and the draft.
// tests/test_web.py runs this file with node and compares it with the Python original, which is the one that counts.
const RULES = {
  hu: {
    quantity: "Hiányzik a mennyiség.",
    unit: "A mértékegység nem egyezik, a termék egysége: {unit}.",
    pack: "Csak {pack} {unit}-os csomagban van. A következő mennyiség: {up}.",
    stock: "Készleten {stock} {unit}, a többi {lead_days} munkanap.",
    accepted: "Ember fogadta el az eltérést.",
    override: "Ember választotta, eltér a kéréstől.",
    together: "A tételek együtt több mint a készlet ({stock} {unit}).",
  },
  en: {
    quantity: "The quantity is missing.",
    unit: "The unit differs, the product is sold by: {unit}.",
    pack: "Sold only in packs of {pack} {unit}. The next quantity is {up}.",
    stock: "{stock} {unit} in stock, the rest in {lead_days} working days.",
    accepted: "A person accepted the difference.",
    override: "Chosen by a person, differs from the request.",
    together: "Together the lines are more than the stock ({stock} {unit}).",
  },
};
const DRAFT = {
  hu: {
    hello: ["Tisztelt Ügyfelünk!", "Köszönjük a megkeresését."],
    offer: "Ezeket tudjuk ajánlani:", net: "nettó",
    total: "Összesen nettó {sum}, az áfa ezen felül értendő.", discount: " Az ár {n}% kedvezményt tartalmaz.",
    ask: "Ezekhez egy-egy pontosítást kérünk:", held: "Ezekre külön válaszolunk:",
    bye: "Üdvözlettel:\nMinta Villamossági Nagyker (kitalált cég)", quote: ["„", "”"], instead: ", a kért termék helyett", currency: "Ft",
    several: "Több termék is illik rá. Kérdés: ", tell: "Kérjük, írja meg: ", asked: { db: "db-ot", m: "m-t" },
    pack: ". {asked} {asked_unit} kértek, de csak {pack} {unit}-os csomagban van.", stock: ". {asked} {asked_unit} kértek, de készleten csak {stock} {unit} van.",
  },
  en: {
    hello: ["Dear Customer,", "Thank you for your enquiry."],
    offer: "We can offer these:", net: "net",
    total: "Net total {sum}, VAT is added to this.", discount: " The price includes a {n}% discount.",
    ask: "Please clarify these for us:", held: "We will reply about these separately:",
    bye: "Kind regards,\nMinta Villamossági Nagyker (invented company)", quote: ["“", "”"], instead: ", in place of the requested product", currency: "HUF",
    several: "Several products fit. Question: ", tell: "Please tell us: ", asked: { db: "pcs", m: "m" },
    pack: ". You asked for {asked} {asked_unit}, but it is sold only in packs of {pack} {unit}.", stock: ". You asked for {asked} {asked_unit}, but only {stock} {unit} are in stock.",
  },
};

const LEVELS = ["ok", "ask", "person"];
const BY_QUANTITY = ["quantity", "pack", "stock"];
const CHOICE_DIFFERS = ["known_sku", "mismatch", "place_outdoor", "place_wet"];

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
const count = (quantity, lang) => (lang === "hu" ? String(quantity).replace(".", ",") : String(quantity));
const money = (amount, lang) => `${String(amount).replace(/\B(?=(\d{3})+$)/g, "\u00a0")}\u00a0${DRAFT[lang].currency}`;

// Whole numbers all the way, so a half is really a half and rounds up as in Python.
const netPrice = (listPrice, quantity, discount) =>
  Math.round((listPrice * Math.round(quantity * 1000) * (100 - discount)) / 100000);

function quantityProblem(product, quantity, lang) {
  const say = (status, rule, key) => ({ status, rule, text: fill(RULES[lang][key], { ...product, up: Math.ceil(quantity / product?.pack) * product?.pack }) });
  if (!(quantity > 0)) return say("ask", "quantity", "quantity");
  if (!product) return null;
  if (product.kind === "db" && quantity % 1) return say("ask", "quantity", "unit");
  if (product.pack > 1 && quantity % product.pack) return say("person", "pack", "pack");
  if (quantity > product.stock) return say("person", "stock", "stock");
  return null;
}

const reasons = (line) => line.findings.filter((f) => !f.remark);
const hasRule = (line, ...rules) => line.findings.some((f) => rules.includes(f.rule));
const byPerson = (line) => hasRule(line, "override", "accepted");

function recheck(line, quantity, sku, products, discount, lang) {
  const product = sku ? products[sku] : null;
  const out = { ...line, quantity, edited: true, net: null };
  const gone = ["readings", ...BY_QUANTITY, ...(quantity === line.quantity ? [] : ["counted"])];
  let kept = line.findings.filter((f) => !gone.includes(f.rule));
  if (sku !== line.sku) out.asked = null;
  if (product) {
    Object.assign(out, { sku, what: product.name, unit: product.unit });
    const rule = sku === line.sku ? "accepted" : "override";
    kept = kept.filter((f) => f.remark && (f.rule === "counted" || sku === line.sku));
    if (reasons(line).some((f) => CHOICE_DIFFERS.includes(f.rule))) kept.unshift({ rule, text: RULES[lang][rule] });
  }
  // Only a quantity given by a person settles that the two readings differ, not a product alone.
  const unsettled = line.findings.filter((f) => f.rule === "readings");
  const problem = quantityProblem(product, quantity, lang);
  out.findings = [...kept, ...unsettled, ...(problem ? [{ rule: problem.rule, text: problem.text }] : [])];
  out.status = unsettled.length ? "person" : problem?.status ?? "ok";
  if (!product && LEVELS.indexOf(line.status) > LEVELS.indexOf(out.status)) out.status = line.status;
  if (product && out.status === "ok") out.net = netPrice(product.price, quantity, discount);
  return out;
}

// changes: { line: { quantity, sku } }, always counted from the recorded lines.
function edit(lines, changes, products, discount, lang) {
  const out = lines.map((line, i) => {
    const change = changes[i];
    if (!change) return { ...line };
    const fixed = line.status === "ok" || ["readings", ...BY_QUANTITY].includes(reasons(line)[0].rule);
    const quantity = "quantity" in change ? change.quantity : line.quantity;
    const left = "quantity" in change ? { ...line, findings: line.findings.filter((f) => f.rule !== "readings") } : line;
    // Where the readings differ, or the amount is missing or in another unit, nobody can say what was asked for.
    const asked = hasRule(line, "readings", "quantity") ? null : line.quantity;
    return recheck({ ...left, asked }, quantity, change.sku ?? (fixed ? line.sku : null), products, discount, lang);
  });
  checkTogether(out, products, lang);
  return out;
}

function checkTogether(lines, products, lang) {
  const sums = {};
  for (const line of lines) if (line.status === "ok") (sums[line.sku] ??= []).push(line);
  for (const [sku, same] of Object.entries(sums)) {
    if (same.length < 2 || same.reduce((sum, line) => sum + line.quantity, 0) <= products[sku].stock) continue;
    for (const line of same) {
      line.status = "person";
      line.net = null;
      line.findings = [...line.findings, { rule: "stock", text: fill(RULES[lang].together, products[sku]) }];
    }
  }
}

// Why the quantity is not what the customer asked for: the reply must not leave it out.
function changed(line, product, lang) {
  if (line.asked == null || line.asked === line.quantity) return "";
  const rule = quantityProblem(product, line.asked, lang)?.rule;
  if (rule !== "pack" && rule !== "stock") return "";
  return fill(DRAFT[lang][rule], { ...product, asked: count(line.asked, lang), asked_unit: DRAFT[lang].asked[product.kind] });
}

function draft(lines, products, discount, lang) {
  const say = DRAFT[lang];
  const own = (line) => say.quote[0] + line.words + say.quote[1];
  const parts = [...say.hello];
  const by = (status) => lines.filter((line) => line.status === status);
  const offered = by("ok");
  if (offered.length) {
    const rows = offered.map((x) => `- ${products[x.sku].name} (${x.sku}): ${count(x.quantity, lang)} ${products[x.sku].unit}, ${say.net} ${money(x.net, lang)}${hasRule(x, "override") ? say.instead : ""}${changed(x, products[x.sku], lang)}`);
    const sum = money(offered.reduce((all, x) => all + x.net, 0), lang);
    parts.push([say.offer, ...rows].join("\n"));
    parts.push(fill(say.total, { sum }) + (discount ? fill(say.discount, { n: discount }) : ""));
  }
  if (by("ask").length) parts.push([say.ask, ...by("ask").map((x) => `- ${own(x)}: ${reasons(x).map((f) => f.text.replace(say.several, say.tell)).join(" ")}`)].join("\n"));
  if (by("person").length) parts.push([say.held, ...by("person").map((x) => `- ${own(x)}`)].join("\n"));
  return [...parts, say.bye].join("\n\n");
}

if (typeof module !== "undefined") module.exports = { netPrice, edit, draft };
