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
  return { element, checkbox };
}

const rows = new Map(members.map(member => [member.id, row(member)]));
const isShown = member => !pendingOnly || member.status === "Pending";

function updateActions() {
  const count = members.filter(member => isShown(member) && selected.has(member.id)).length;
  get("selection").textContent = `${count} selected`;
  get("target-role").textContent = bulkRole.value;
  get("bulk").hidden = count === 0;
  retry.hidden = !failedChange;
  get("send").toggleAttribute("data-primary", !count && !failedChange);
  apply.toggleAttribute("data-primary", Boolean(count) && !failedChange);
  retry.toggleAttribute("data-primary", Boolean(failedChange));
  apply.disabled = busy;
  retry.disabled = busy;
  get("send").disabled = busy;
}

filter.addEventListener("click", () => {
  pendingOnly = !pendingOnly;
  filter.setAttribute("aria-pressed", String(pendingOnly));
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

function log(operation, email, role) {
  const entry = document.createElement("li");
  entry.textContent = `${operation} ${email} as ${role}`;
  get("activity").append(entry, "\n");
}

const waitForService = () => new Promise(resolve => setTimeout(resolve, 60));

invite.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const email = get("email").value;
  const role = get("invite-role").value;
  busy = true;
  updateActions();
  await waitForService();
  log("Invite", email, role);
  get("status").textContent = `Invited ${email} as ${role}`;
  invite.reset();
  busy = false;
  updateActions();
});

async function changeRoles(targets, role) {
  if (busy) return;
  busy = true;
  updateActions();
  for (const member of targets) log("Change", member.email, role);
  await waitForService();
  failedChange = null;
  for (const member of targets) {
    if (member.id === "morgan" && !morganFailed) {
      morganFailed = true;
      failedChange = { member, role };
    } else {
      member.role = role;
      get(`role-${member.id}`).textContent = role;
    }
  }
  if (failedChange) {
    get("status").textContent = `1 failed: ${failedChange.member.name} (${failedChange.member.email}) — service unavailable`;
  } else {
    get("status").textContent = `Changed ${targets.length} ${targets.length === 1 ? "member" : "members"} to ${role}`;
    selected.clear();
    for (const { checkbox } of rows.values()) checkbox.checked = false;
  }
  busy = false;
  updateActions();
}

apply.addEventListener("click", () => changeRoles(members.filter(member => selected.has(member.id) && !member.readonly), bulkRole.value));
retry.addEventListener("click", () => changeRoles([failedChange.member], failedChange.role));
updateActions();
