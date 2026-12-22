"use strict";

/*
 * `audit.accessible-name`, `audit.role-match` and the reader of `audit.state-announced` in a
 * `verify interaction` audit probe. What a screen reader gets is read from Chrome's accessibility
 * tree over the DevTools protocol (Accessibility.getFullAXTree, Accessibility.getPartialAXTree) and
 * joined with the DOM facts the tree does not hold: which elements carry a click listener
 * (DOMDebugger.getEventListeners), a pointer cursor, a tabindex or an ARIA state attribute.
 *
 * `prepareTree`, `readFacts`, `describe` and `finishTree` run inside the page and stay
 * self-contained; the analysis is pure Node.
 */

const MAX_ITEMS = 100;
const TAG = "data-dp-a11y";
const NAMED_ROLES = new Set(["button", "link", "checkbox", "radio", "switch", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "textbox", "searchbox", "combobox", "slider", "spinbutton", "option", "treeitem", "PopUpButton", "DisclosureTriangle"]);
const WIDGET_ROLES = new Set(["button", "link", "checkbox", "radio", "switch", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "slider", "spinbutton", "textbox", "searchbox", "combobox"]);
const GENERIC_ROLES = new Set(["generic", "none", "presentation", "GenericContainer"]);
const STATE_ROLES = Object.freeze({
  "aria-expanded": ["application", "button", "checkbox", "combobox", "gridcell", "link", "listbox", "menuitem", "menuitemcheckbox", "menuitemradio", "row", "rowheader", "columnheader", "switch", "tab", "treeitem", "DisclosureTriangle", "PopUpButton"],
  "aria-pressed": ["button", "PopUpButton"],
  "aria-checked": ["checkbox", "menuitemcheckbox", "menuitemradio", "option", "radio", "switch", "treeitem"],
  "aria-selected": ["gridcell", "option", "row", "tab", "columnheader", "rowheader", "cell"],
});
// The politeness a role implies when aria-live is absent, as Chrome reads it.
const ROLE_LIVE = new Map([["alert", "assertive"], ["log", "polite"], ["status", "polite"], ["timer", "off"], ["marquee", "off"]]);
const STATE_NAMES = ["expanded", "checked", "pressed", "selected", "busy", "disabled"];
const CLICK_EVENTS = new Set(["click", "mousedown", "mouseup", "pointerdown", "pointerup"]);
const FIX = Object.freeze({
  name: "Give the control an accessible name: visible text inside it, an aria-label, an aria-labelledby that points at text, or a <label> for a field; an icon-only control needs an aria-label that says what it does.",
  generic: "Make the element a native control (button, a[href], input) or give it the role it acts as (role=\"button\") with a keyboard handler and tabindex=\"0\"; a screen reader announces a generic element as plain text, with no hint that it can be operated.",
  focus: "Make the element reachable with the keyboard: add tabindex=\"0\" (with Enter and Space handlers) or use the native control; a role that promises a control must be focusable, unless it is disabled or managed with aria-activedescendant.",
  state: "Put the ARIA state on an element whose role supports it (aria-expanded on a button, aria-pressed on a toggle button, aria-checked on a checkbox or switch, aria-selected on a tab or option), or give the element that role; on any other role a screen reader never exposes the state.",
  noMatch: "Correct the selector so it names a region on the page, or declare a11yTree as true for the whole page.",
});

// In the page: tag every element in scope with its index, so the protocol's DOM nodes map back to it.
function prepareTree(within) {
  const roots = within ? [...document.querySelectorAll(within)] : [document.body];
  if (!roots.length) return { noScope: true };
  const els = [];
  for (const root of roots) {
    for (const el of [root, ...root.querySelectorAll("*")]) {
      if (el.hasAttribute("data-dp-a11y")) continue;
      el.setAttribute("data-dp-a11y", String(els.length));
      els.push(el);
    }
  }
  window.__dpA11y = { els };
  return { noScope: false, count: els.length };
}

// In the page: the DOM facts of every element that might behave like a control (with clicks: the
// indices the protocol reported as holding a click listener).
function readFacts(clicks) {
  const { els } = window.__dpA11y;
  const clicked = new Set(clicks);
  const NATIVE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable]:not([contenteditable="false"]), label';
  const CONTROL = `${NATIVE}, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="slider"], [role="combobox"], [role="textbox"]`;
  const ARIA = ["aria-expanded", "aria-pressed", "aria-checked", "aria-selected"];
  // Containers that take focus and name the active item with aria-activedescendant (present, even
  // empty while no item is active): the items inside them need no focus of their own.
  const managers = [...document.querySelectorAll("[aria-activedescendant]")].filter((owner) => owner.tabIndex >= 0 || owner.hasAttribute("tabindex"));
  const facts = [];
  els.forEach((el, index) => {
    if (!el.isConnected) return;
    const style = getComputedStyle(el);
    const parentStyle = el.parentElement ? getComputedStyle(el.parentElement) : null;
    const tabindex = el.hasAttribute("tabindex") ? parseInt(el.getAttribute("tabindex"), 10) : null;
    const pointer = style.cursor === "pointer" && parentStyle?.cursor !== "pointer";
    const aria = ARIA.filter((name) => el.hasAttribute(name));
    const role = el.getAttribute("role");
    const click = clicked.has(index) || el.hasAttribute("onclick");
    if (!(pointer || click || (tabindex !== null && tabindex >= 0) || aria.length || role)) return;
    const closest = el.parentElement?.closest(CONTROL) ?? null;
    const scrollable = /^(auto|scroll)$/.test(style.overflowX) && el.scrollWidth > el.clientWidth || /^(auto|scroll)$/.test(style.overflowY) && el.scrollHeight > el.clientHeight;
    facts.push({
      index, tag: el.localName, role, tabindex, pointer, click, aria, scrollable,
      native: el.matches(NATIVE), insideControl: Boolean(closest), holdsControl: Boolean(el.querySelector(CONTROL)),
      disabled: el.matches(":disabled") || el.getAttribute("aria-disabled") === "true",
      managed: managers.some((owner) => owner !== el && owner.contains(el)),
    });
  });
  return facts;
}

// In the page: finding selectors for the given indices.
function describe(indices) {
  const { els } = window.__dpA11y;
  const selectorOf = (el) => {
    if (el === document.documentElement) return "html";
    if (el === document.body) return "body";
    if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) return `#${CSS.escape(el.id)}`;
    const parent = el.parentElement;
    if (!parent) return el.localName;
    const index = [...parent.children].filter((sibling) => sibling.localName === el.localName).indexOf(el) + 1;
    return `${selectorOf(parent)} > ${el.localName}:nth-of-type(${index})`;
  };
  return indices.map((index) => ({ index, selector: selectorOf(els[index]) }));
}

// In the page: the tags and the state are removed.
function finishTree() {
  for (const el of document.querySelectorAll("[data-dp-a11y]")) el.removeAttribute("data-dp-a11y");
  delete window.__dpA11y;
}

// What an AX property list says, as plain strings: "true", "false", "mixed" or undefined when absent.
function stateValue(value) {
  if (value === true || value === 1 || value === "true") return "true";
  if (value === false || value === 0 || value === "false") return "false";
  if (value === "mixed") return "mixed";
  return value === undefined ? undefined : String(value);
}

// Pure: the role, name, focusability, states and live-region membership of one AXNode, with the
// ancestors (a map from node id to node) the live region may come from and the aria-live attribute
// of their elements (a map from node id to value): the tree reports only regions that are on, so an
// explicit off is read from the DOM.
function readAxNode(node, byId = new Map(), liveAttributes = new Map()) {
  const props = new Map((node.properties || []).map((property) => [property.name, property.value?.value]));
  const states = {};
  for (const name of STATE_NAMES) states[name] = stateValue(props.get(name));
  for (const name of ["busy", "disabled"]) if (states[name] === undefined) states[name] = "false";
  // The nearest node that sets a politeness decides, off included: its aria-live, else the tree's
  // live property, else the default of its role.
  const politeness = (own) => {
    const attribute = liveAttributes.get(own.nodeId)?.trim().toLowerCase();
    if (attribute) return attribute;
    const property = own.properties?.find((item) => item.name === "live")?.value?.value;
    return property ? String(property).toLowerCase() : ROLE_LIVE.get(own.role?.value);
  };
  let status;
  for (let at = node; status === undefined && at; at = byId.get(at.parentId)) status = politeness(at);
  const live = status !== undefined && status !== "off";
  return {
    role: node.role?.value ?? null, name: String(node.name?.value ?? ""), ignored: node.ignored === true,
    focusable: props.get("focusable") === true, states, live,
  };
}

// The DevTools protocol reader behind `window.__dpAxRead(marker, relatives)` of the audit page: the AX
// node of the element carrying `data-dp-ax="<marker>"`, or null when it has none.
async function readMarked(session, marker, relatives) {
  const { root } = await session.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-dp-ax="${marker}"]` });
  if (!nodeId) return null;
  const { nodes } = await session.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: relatives });
  if (!nodes?.length) return null;
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const liveAttributes = new Map();
  for (let at = nodes[0]; at; at = byId.get(at.parentId)) {
    if (at.backendDOMNodeId === undefined) continue;
    const { node } = await session.send("DOM.describeNode", { backendNodeId: at.backendDOMNodeId });
    const attributes = node.attributes || [];
    for (let i = 0; i < attributes.length; i += 2) if (attributes[i] === "aria-live") liveAttributes.set(at.nodeId, attributes[i + 1]);
  }
  return readAxNode(nodes[0], byId, liveAttributes);
}

const readers = new WeakMap();

// Exposes the reader to the page once per page; `close` detaches the protocol session.
async function bindAxReader(page) {
  let holder = readers.get(page);
  if (!holder) {
    holder = { session: null };
    readers.set(page, holder);
    await page.exposeFunction("__dpAxRead", async (marker, relatives) => (holder.session ? readMarked(holder.session, marker, relatives === true) : null));
  }
  holder.session = await page.createCDPSession();
  await holder.session.send("DOM.enable");
  await holder.session.send("Accessibility.enable");
  return {
    async close() {
      const session = holder.session;
      holder.session = null;
      await session?.send("Accessibility.disable").catch(() => {});
      await session?.detach().catch(() => {});
    },
  };
}

const empty = () => ({ declared: true, checked: 0, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [], notMeasured: [] });

// Pure: both checks from the AX tree nodes, the tag index of each DOM node, the click listeners and
// the DOM facts. `axNodes` are the getFullAXTree nodes; `indexOf` maps a backend node id to its tag.
function analyzeTree({ axNodes, indexOf, facts }) {
  const nameCheck = empty();
  const roleCheck = empty();
  const record = (check, code, index, item) => {
    check.failedCount += 1;
    if (check.failed.length < MAX_ITEMS) check.failed.push({ code, index, ...item });
  };
  const factOf = new Map(facts.map((fact) => [fact.index, fact]));
  for (const node of axNodes) {
    const index = indexOf.get(node.backendDOMNodeId);
    if (index === undefined || node.ignored) continue;
    const read = readAxNode(node);
    if (NAMED_ROLES.has(read.role)) {
      nameCheck.checked += 1;
      if (!read.name.trim()) record(nameCheck, "audit.accessible-name", index, { expected: `a non-empty accessible name for the ${read.role}`, actual: `the ${read.role} has an empty accessible name`, message: `a ${read.role} a screen reader reaches has no accessible name`, fix: FIX.name });
    }
    const fact = factOf.get(index);
    if (!fact) continue;
    roleCheck.checked += 1;
    if (GENERIC_ROLES.has(read.role) && !fact.native && !fact.insideControl) {
      const how = [];
      if (fact.click && !fact.holdsControl) how.push("a click handler");
      if (fact.tabindex !== null && fact.tabindex >= 0 && !fact.scrollable) how.push(`tabindex="${fact.tabindex}"`);
      if (fact.pointer && !fact.holdsControl) how.push("cursor: pointer");
      if (how.length) record(roleCheck, "audit.role-match", index, { expected: "a role that says what the element does (button, link, checkbox...)", actual: `a <${fact.tag}> with ${how.join(" and ")} has the role ${read.role}`, message: `the ${fact.tag} behaves like a control but a screen reader gets a ${read.role} element`, fix: FIX.generic });
    }
    if (WIDGET_ROLES.has(read.role) && !fact.native && !read.focusable && !fact.disabled && !fact.managed && read.states.disabled !== "true") {
      record(roleCheck, "audit.role-match", index, { expected: `the ${read.role} can take keyboard focus`, actual: `role=${read.role} on a <${fact.tag}> that is not focusable`, message: `the element says it is a ${read.role} but the keyboard cannot reach it`, fix: FIX.focus });
    }
    for (const name of fact.aria) {
      if (STATE_ROLES[name].includes(read.role)) continue;
      record(roleCheck, "audit.role-match", index, { expected: `${name} on a role that supports it (${STATE_ROLES[name].slice(0, 4).join(", ")}...)`, actual: `${name} on a <${fact.tag}> with the role ${read.role}`, message: `${name} is set on an element whose role (${read.role}) does not expose it`, fix: FIX.state });
    }
  }
  return { "audit.accessible-name": nameCheck, "audit.role-match": roleCheck };
}

// The driver: one read of the accessibility tree and the DOM facts at rest; the page is put back.
async function recordA11yTree(page, a11y, assertLocalTarget) {
  const prepared = await page.evaluate(prepareTree, a11y.within);
  assertLocalTarget();
  if (prepared.noScope) {
    const check = empty();
    check.failedCount = 1;
    check.failed.push({ code: "audit.accessible-name", selector: a11y.within, expected: "declare.a11yTree.within to match at least one element", actual: "no element matches", message: `declare.a11yTree.within ${a11y.within} matches no element on the page`, fix: FIX.noMatch });
    const roles = { ...empty(), failedCount: 1, failed: [{ ...check.failed[0], code: "audit.role-match" }] };
    await page.evaluate(finishTree);
    return { "audit.accessible-name": check, "audit.role-match": roles };
  }
  const session = await page.createCDPSession();
  try {
    await session.send("DOM.enable");
    await session.send("Accessibility.enable");
    const { nodes: domNodes } = await session.send("DOM.getFlattenedDocument", { depth: -1, pierce: true });
    const indexOf = new Map();
    for (const node of domNodes) {
      const attributes = node.attributes || [];
      const at = attributes.indexOf(TAG);
      if (at >= 0 && at % 2 === 0) indexOf.set(node.backendNodeId, Number(attributes[at + 1]));
    }
    const { nodes: axNodes } = await session.send("Accessibility.getFullAXTree");
    const { result } = await session.send("Runtime.evaluate", { expression: "document.body" });
    const listeners = await session.send("DOMDebugger.getEventListeners", { objectId: result.objectId, depth: -1, pierce: true });
    const clicks = [...new Set(listeners.listeners.filter((listener) => CLICK_EVENTS.has(listener.type)).map((listener) => indexOf.get(listener.backendNodeId)).filter((index) => index !== undefined))];
    const facts = await page.evaluate(readFacts, clicks);
    assertLocalTarget();
    const checks = analyzeTree({ axNodes, indexOf, facts });
    const items = Object.values(checks).flatMap((check) => check.failed);
    const indices = [...new Set(items.map((item) => item.index))];
    const selectors = new Map((indices.length ? await page.evaluate(describe, indices) : []).map(({ index, selector }) => [index, selector]));
    assertLocalTarget();
    for (const item of items) {
      item.selector = selectors.get(item.index);
      delete item.index;
    }
    return checks;
  } finally {
    await page.evaluate(finishTree);
    await session.send("Accessibility.disable").catch(() => {});
    await session.detach().catch(() => {});
  }
}

module.exports = { recordA11yTree, analyzeTree, bindAxReader, readAxNode, STATE_NAMES, STATE_ROLES, NAMED_ROLES, WIDGET_ROLES };
