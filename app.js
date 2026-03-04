const STORAGE_KEY = "time_keeper_entries_v1";
const SLOT_MINUTES = 30;
const SLOT_COUNT = 48;
const WORK_START_SLOT = 16; // 08:00
const WORK_END_SLOT = 36; // 18:00

const state = {
  weekStart: startOfWeek(new Date()),
  selectedDate: formatDateKey(new Date()),
  entriesByDate: loadEntriesFromLocal(),
  selection: null,
  drag: null,
  editingEntryId: null,
  serverAvailable: false,
  showFullDay: false,
};

const weekLabel = document.getElementById("weekLabel");
const dayHeaders = document.getElementById("dayHeaders");
const timeColumn = document.getElementById("timeColumn");
const dayColumns = document.getElementById("dayColumns");
const selectedDateLabel = document.getElementById("selectedDateLabel");
const selectionLabel = document.getElementById("selectionLabel");
const storageStatus = document.getElementById("storageStatus");
const entryForm = document.getElementById("entryForm");
const projectInput = document.getElementById("projectInput");
const billableInput = document.getElementById("billableInput");
const notesInput = document.getElementById("notesInput");
const bookBtn = document.getElementById("bookBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const daySummary = document.getElementById("daySummary");
const entryList = document.getElementById("entryList");
const toggleHoursBtn = document.getElementById("toggleHours");

function loadEntriesFromLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveEntriesToLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entriesByDate));
}

async function loadEntriesFromServer() {
  try {
    const res = await fetch("/api/entries");
    if (!res.ok) throw new Error("failed");
    const data = await res.json();
    state.serverAvailable = true;
    return data && typeof data === "object" ? data : {};
  } catch {
    state.serverAvailable = false;
    return null;
  }
}

async function persistEntries() {
  saveEntriesToLocal();
  try {
    const res = await fetch("/api/entries", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.entriesByDate),
    });
    state.serverAvailable = res.ok;
  } catch {
    state.serverAvailable = false;
  }
  renderStorageStatus();
}

function renderStorageStatus() {
  storageStatus.textContent = state.serverAvailable
    ? "Persistence: server + local backup"
    : "Persistence: browser local storage (start with `node server.js` for server persistence)";
}

function renderHoursToggle() {
  toggleHoursBtn.textContent = state.showFullDay ? "Show 8am-6pm" : "Show 24h";
}

function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function timeFromSlot(slotIndex) {
  const total = slotIndex * SLOT_MINUTES;
  const h = String(Math.floor(total / 60)).padStart(2, "0");
  const m = String(total % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function formatDisplayTime(time24) {
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

function parseMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function slotFromTime(timeStr) {
  return Math.floor(parseMinutes(timeStr) / SLOT_MINUTES);
}

function toHourString(minutes) {
  return `${(minutes / 60).toFixed(2)}h`;
}

function getDurationMins(start, end) {
  return Math.max(0, parseMinutes(end) - parseMinutes(start));
}

function getEntriesForDate(dateKey) {
  return state.entriesByDate[dateKey] || [];
}

function getWeekDates() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(state.weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function getDayTotalMins(dateKey) {
  return getEntriesForDate(dateKey).reduce((sum, e) => sum + e.durationMins, 0);
}

function ensureSelectedDateInWeek() {
  const inWeek = getWeekDates().some((d) => formatDateKey(d) === state.selectedDate);
  if (!inWeek) state.selectedDate = formatDateKey(state.weekStart);
}

function getVisibleRange() {
  return state.showFullDay
    ? { startSlot: 0, endSlot: SLOT_COUNT }
    : { startSlot: WORK_START_SLOT, endSlot: WORK_END_SLOT };
}

function setSelection(dateKey, startSlot, endSlot) {
  const safeStart = Math.max(0, Math.min(startSlot, SLOT_COUNT - 1));
  const safeEnd = Math.max(0, Math.min(endSlot, SLOT_COUNT));
  state.selection = {
    dateKey,
    startSlot: Math.min(safeStart, safeEnd - 1),
    endSlot: Math.max(safeEnd, safeStart + 1),
  };
}

function clearSelection() {
  state.selection = null;
}

function resetEditMode() {
  state.editingEntryId = null;
  cancelEditBtn.hidden = true;
  bookBtn.textContent = "Book selected time";
}

function renderTimeColumn() {
  const visible = getVisibleRange();
  const slotTotal = visible.endSlot - visible.startSlot;

  timeColumn.innerHTML = "";
  timeColumn.style.gridTemplateRows = `repeat(${slotTotal}, var(--slot-h))`;

  for (let i = visible.startSlot; i < visible.endSlot; i += 1) {
    const label = document.createElement("div");
    label.className = "time-label";
    label.textContent = i % 2 === 0 ? formatDisplayTime(timeFromSlot(i)) : "";
    timeColumn.appendChild(label);
  }
}

function renderWeekLabel() {
  const end = new Date(state.weekStart);
  end.setDate(end.getDate() + 6);

  const startText = state.weekStart.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const endText = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  weekLabel.textContent = `${startText} - ${endText}`;
}

function renderDayHeaders() {
  dayHeaders.innerHTML = "";

  getWeekDates().forEach((date) => {
    const dateKey = formatDateKey(date);
    const totalMins = getDayTotalMins(dateKey);
    const btn = document.createElement("button");
    btn.className = "day-head";
    if (dateKey === state.selectedDate) btn.classList.add("selected");
    btn.innerHTML = `
      <strong>${date.toLocaleDateString(undefined, { weekday: "short" })} ${date.getDate()}</strong>
      <span>${totalMins ? toHourString(totalMins) : "0.00h"}</span>
    `;
    btn.addEventListener("click", () => {
      state.selectedDate = dateKey;
      clearSelection();
      resetEditMode();
      renderAll();
    });
    dayHeaders.appendChild(btn);
  });
}

function buildEntryBlock(entry, visible) {
  const block = document.createElement("div");
  block.className = `entry-block ${entry.billable === "non-billable" ? "non-billable" : ""}`;
  const entryStart = slotFromTime(entry.start);
  const entryEnd = Math.max(entryStart + 1, slotFromTime(entry.end));

  const displayStart = Math.max(entryStart, visible.startSlot);
  const displayEnd = Math.min(entryEnd, visible.endSlot);
  if (displayEnd <= displayStart) return null;

  const slotSpan = Math.max(1, displayEnd - displayStart);
  const topSlot = displayStart - visible.startSlot;

  block.style.top = `calc(${topSlot} * var(--slot-h) + 1px)`;
  block.style.height = `calc(${slotSpan} * var(--slot-h) - 2px)`;
  block.innerHTML = `<strong>${entry.project}</strong><br>${formatDisplayTime(entry.start)} - ${formatDisplayTime(entry.end)}`;
  return block;
}

function buildSelectionBlock(selection, visible) {
  if (selection.endSlot <= visible.startSlot || selection.startSlot >= visible.endSlot) {
    return null;
  }

  const block = document.createElement("div");
  block.className = "selection-block";
  const displayStart = Math.max(selection.startSlot, visible.startSlot);
  const displayEnd = Math.min(selection.endSlot, visible.endSlot);
  const slotSpan = Math.max(1, displayEnd - displayStart);
  const topSlot = displayStart - visible.startSlot;

  block.style.top = `calc(${topSlot} * var(--slot-h) + 1px)`;
  block.style.height = `calc(${slotSpan} * var(--slot-h) - 2px)`;
  return block;
}

function onSlotMouseDown(event) {
  const slot = event.target.closest(".slot");
  if (!slot) return;

  event.preventDefault();
  const dateKey = slot.dataset.date;
  const slotIndex = Number(slot.dataset.slot);

  state.selectedDate = dateKey;
  state.drag = { dateKey, anchor: slotIndex, current: slotIndex };
  setSelection(dateKey, slotIndex, slotIndex + 1);
  renderAll();
}

function onSlotMouseOver(event) {
  if (!state.drag) return;
  const slot = event.target.closest(".slot");
  if (!slot || slot.dataset.date !== state.drag.dateKey) return;

  const slotIndex = Number(slot.dataset.slot);
  state.drag.current = slotIndex;

  const start = Math.min(state.drag.anchor, state.drag.current);
  const end = Math.max(state.drag.anchor, state.drag.current) + 1;
  setSelection(state.drag.dateKey, start, end);
  renderAll();
}

function onMouseUp() {
  if (!state.drag) return;
  state.drag = null;
  renderDetails();
}

function renderWeekGrid() {
  const visible = getVisibleRange();
  dayColumns.innerHTML = "";

  getWeekDates().forEach((date) => {
    const dateKey = formatDateKey(date);
    const col = document.createElement("div");
    col.className = "day-column";
    if (dateKey === state.selectedDate) col.classList.add("selected");
    col.dataset.date = dateKey;

    for (let i = visible.startSlot; i < visible.endSlot; i += 1) {
      const slot = document.createElement("div");
      slot.className = "slot";
      slot.dataset.date = dateKey;
      slot.dataset.slot = String(i);
      col.appendChild(slot);
    }

    const entries = [...getEntriesForDate(dateKey)].sort((a, b) => a.start.localeCompare(b.start));
    entries.forEach((entry) => {
      const block = buildEntryBlock(entry, visible);
      if (block) col.appendChild(block);
    });

    if (state.selection && state.selection.dateKey === dateKey) {
      const block = buildSelectionBlock(state.selection, visible);
      if (block) col.appendChild(block);
    }

    dayColumns.appendChild(col);
  });
}

function renderDetails() {
  const dateObj = new Date(`${state.selectedDate}T00:00:00`);
  selectedDateLabel.textContent = dateObj.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (state.selection && state.selection.dateKey === state.selectedDate) {
    const start = timeFromSlot(state.selection.startSlot);
    const end = timeFromSlot(state.selection.endSlot);
    const duration = (state.selection.endSlot - state.selection.startSlot) * SLOT_MINUTES;
    selectionLabel.textContent = `Selected: ${formatDisplayTime(start)} - ${formatDisplayTime(end)} (${toHourString(duration)})`;
    bookBtn.disabled = false;
  } else {
    selectionLabel.textContent = "Drag on the week grid to select a time range.";
    bookBtn.disabled = true;
  }

  const entries = [...getEntriesForDate(state.selectedDate)].sort((a, b) => a.start.localeCompare(b.start));
  const totalMins = entries.reduce((sum, e) => sum + e.durationMins, 0);

  daySummary.textContent = entries.length
    ? `Total for day: ${toHourString(totalMins)}`
    : "No time logged for this day yet.";

  entryList.innerHTML = "";
  entries.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "entry-item";
    const billableClass = entry.billable === "non-billable" ? "non-billable" : "";
    const billableLabel = entry.billable === "non-billable" ? "Non-billable" : "Billable";

    li.innerHTML = `
      <div class="top">
        <span>${entry.project}</span>
        <span>${formatDisplayTime(entry.start)} - ${formatDisplayTime(entry.end)} (${toHourString(entry.durationMins)})</span>
      </div>
      <span class="tag ${billableClass}">${billableLabel}</span>
      ${entry.notes ? `<div class="meta">${entry.notes}</div>` : ""}
      <div class="actions">
        <button class="edit" data-id="${entry.id}">Edit</button>
        <button class="delete" data-id="${entry.id}">Delete</button>
      </div>
    `;

    li.querySelector(".edit").addEventListener("click", () => startEditing(entry));
    li.querySelector(".delete").addEventListener("click", async () => {
      state.entriesByDate[state.selectedDate] = getEntriesForDate(state.selectedDate).filter(
        (e) => e.id !== entry.id
      );
      if (state.editingEntryId === entry.id) {
        resetEditMode();
      }
      await persistEntries();
      renderAll();
    });

    entryList.appendChild(li);
  });
}

function renderAll() {
  ensureSelectedDateInWeek();
  renderTimeColumn();
  renderHoursToggle();
  renderWeekLabel();
  renderDayHeaders();
  renderWeekGrid();
  renderDetails();
  renderStorageStatus();
}

function startEditing(entry) {
  const selectionStart = slotFromTime(entry.start);
  const selectionEnd = slotFromTime(entry.end);
  const visible = getVisibleRange();
  if (selectionStart < visible.startSlot || selectionEnd > visible.endSlot) {
    state.showFullDay = true;
  }

  state.editingEntryId = entry.id;
  projectInput.value = entry.project;
  billableInput.value = entry.billable || "billable";
  notesInput.value = entry.notes || "";
  setSelection(state.selectedDate, selectionStart, selectionEnd);
  cancelEditBtn.hidden = false;
  bookBtn.textContent = "Save changes";
  renderAll();
}

async function onSubmit(event) {
  event.preventDefault();

  if (!state.selection || state.selection.dateKey !== state.selectedDate) return;

  const project = projectInput.value.trim();
  const notes = notesInput.value.trim();
  const billable = billableInput.value;
  if (!project) return;

  const start = timeFromSlot(state.selection.startSlot);
  const end = timeFromSlot(state.selection.endSlot);
  const durationMins = getDurationMins(start, end);
  if (durationMins <= 0) return;

  const dateKey = state.selectedDate;
  let entries = [...getEntriesForDate(dateKey)];

  if (state.editingEntryId) {
    entries = entries.map((entry) =>
      entry.id === state.editingEntryId
        ? { ...entry, project, notes, billable, start, end, durationMins }
        : entry
    );
  } else {
    entries.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      project,
      start,
      end,
      notes,
      billable,
      durationMins,
    });
  }

  state.entriesByDate[dateKey] = entries;
  await persistEntries();

  clearSelection();
  resetEditMode();
  notesInput.value = "";
  renderAll();
}

function bindEvents() {
  document.getElementById("prevWeek").addEventListener("click", () => {
    state.weekStart.setDate(state.weekStart.getDate() - 7);
    clearSelection();
    resetEditMode();
    renderAll();
  });

  document.getElementById("nextWeek").addEventListener("click", () => {
    state.weekStart.setDate(state.weekStart.getDate() + 7);
    clearSelection();
    resetEditMode();
    renderAll();
  });

  toggleHoursBtn.addEventListener("click", () => {
    state.showFullDay = !state.showFullDay;
    renderAll();
  });

  dayColumns.addEventListener("mousedown", onSlotMouseDown);
  dayColumns.addEventListener("mouseover", onSlotMouseOver);
  document.addEventListener("mouseup", onMouseUp);
  entryForm.addEventListener("submit", onSubmit);

  cancelEditBtn.addEventListener("click", () => {
    clearSelection();
    resetEditMode();
    notesInput.value = "";
    renderAll();
  });
}

async function init() {
  bindEvents();

  const serverEntries = await loadEntriesFromServer();
  if (serverEntries) {
    state.entriesByDate = serverEntries;
    saveEntriesToLocal();
  }

  renderAll();
}

init();
