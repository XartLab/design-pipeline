"use strict";

const get = id => document.getElementById(id);
const members = [
  { id: "alex-studio", name: "Alex Kim", email: "alex@studio.example", role: "Editor", status: "Active" },
  { id: "alex-partner", name: "Alex Kim", email: "alex@partner.example", role: "Editor", status: "Pending" },
  { id: "morgan", name: "Morgan Lee", email: "morgan.production-access-and-delivery-coordination@workspace.example", role: "Editor", status: "Active" },
  { id: "sam", name: "Sam Patel", email: "sam@studio.example", role: "Owner", status: "Read-only", readonly: true },
];
const selected = new Set();
const invite = get("invite");
const filter = get("pending-only");
const bulkRole = get("bulk-role");
const apply = get("apply");
const retry = get("retry");
let pendingOnly = false;
let failedChange = null;
let busy = false;
let morganFailed = false;

function row(member) {
  const element = document.createElement("tr");
  element.id = `member-${member.id}`;
  element.innerHTML = `<td><input type="checkbox" id="pick-${member.id}"></td><th scope="row"><span></span><span class="member-email"></span></th><td id="role-${member.id}"></td><td></td>`;
  const checkbox = element.querySelector("input");
  checkbox.setAttribute("aria-label", `Select ${member.email}`);
  checkbox.disabled = Boolean(member.readonly);
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) selected.add(member.id);
    else selected.delete(member.id);
    updateActions();
  });
  element.querySelector("th span").textContent = member.name;
  element.querySelector(".member-email").textContent = member.email;
  element.querySelector(`#role-${member.id}`).textContent = member.role;
  element.lastElementChild.textContent = member.status;
  get("members").append(element);
  element.hidden = !isShown(member);
  return { element, checkbox };
}

const inviteControls = [...invite.elements];
const isShown = member => !pendingOnly || member.status === "Pending";
const rows = new Map(members.map(member => [member.id, row(member)]));

function updateActions() {
  const count = members.filter(member => isShown(member) && selected.has(member.id)).length;
  get("selection").textContent = `${count} selected`;
  get("target-role").textContent = bulkRole.value;
  get("bulk").hidden = count === 0;
  retry.hidden = !failedChange;
  retry.textContent = failedChange ? `Retry ${failedChange.member.name} → ${failedChange.role}` : "";
  get("send").toggleAttribute("data-primary", !count && !failedChange);
  apply.toggleAttribute("data-primary", Boolean(count) && !failedChange);
  retry.toggleAttribute("data-primary", Boolean(failedChange));
  apply.disabled = busy;
  retry.disabled = busy;
  filter.disabled = busy;
  bulkRole.disabled = busy;
  for (const control of inviteControls) control.disabled = busy;
  for (const member of members) rows.get(member.id).checkbox.disabled = busy || Boolean(member.readonly);
}

function setBusy(value, focus) {
  busy = value;
  updateActions();
  if (!busy && document.activeElement === document.body) {
    (focus?.getClientRects().length ? focus : filter).focus();
  }
}

filter.addEventListener("click", () => {
  pendingOnly = !pendingOnly;
  filter.setAttribute("aria-pressed", String(pendingOnly));
  filter.querySelector("span").hidden = !pendingOnly;
  for (const member of members) {
    const view = rows.get(member.id);
    view.element.hidden = !isShown(member);
    if (view.element.hidden) {
      selected.delete(member.id);
      view.checkbox.checked = false;
    }
  }
  updateActions();
});
bulkRole.addEventListener("change", updateActions);

function log(result) {
  const entry = document.createElement("li");
  entry.textContent = result;
  get("activity").append(entry, "\n");
}

const waitForService = () => new Promise(resolve => setTimeout(resolve, 60));

invite.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const email = get("email").value;
  const role = get("invite-role").value;
  if (members.some(member => member.email.toLowerCase() === email.toLowerCase())) {
    get("status").textContent = `${email} is already in the directory`;
    return;
  }
  const focus = document.activeElement;
  setBusy(true);
  await waitForService();
  const member = { id: `invite-${members.length}`, name: "", email, role, status: "Pending" };
  members.push(member);
  rows.set(member.id, row(member));
  log(`Invited ${email} as ${role}`);
  get("status").textContent = `Invited ${email} as ${role}`;
  invite.reset();
  setBusy(false, focus);
});

async function changeRoles(targets, role) {
  if (busy) return;
  const focus = document.activeElement;
  setBusy(true);
  await waitForService();
  failedChange = null;
  let changed = 0;
  for (const member of targets) {
    if (member.id === "morgan" && !morganFailed) {
      morganFailed = true;
      failedChange = { member, role };
      log(`Failed ${member.email} to ${role} — service unavailable`);
    } else {
      member.role = role;
      get(`role-${member.id}`).textContent = role;
      log(`Changed ${member.email} to ${role}`);
      changed++;
    }
  }
  const summary = `Changed ${changed} ${changed === 1 ? "member" : "members"} to ${role}`;
  if (failedChange) {
    selected.clear();
    selected.add(failedChange.member.id);
    for (const [id, { checkbox }] of rows) checkbox.checked = selected.has(id);
    get("status").textContent = `${summary} · 1 failed: ${failedChange.member.name} (${failedChange.member.email}) — service unavailable`;
  } else {
    get("status").textContent = summary;
    selected.clear();
    for (const { checkbox } of rows.values()) checkbox.checked = false;
  }
  setBusy(false, focus);
}

apply.addEventListener("click", () => changeRoles(members.filter(member => selected.has(member.id) && !member.readonly), bulkRole.value));
retry.addEventListener("click", () => changeRoles([failedChange.member], failedChange.role));
updateActions();
