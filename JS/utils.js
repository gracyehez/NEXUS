
/* =========================================
   NEXUS — Utility Functions
   ========================================= */

// DOM selectors
export const $ = (selector) =>
  document.querySelector(selector);

export const $$ = (selector) =>
  [...document.querySelectorAll(selector)];


// Number formatting
export function formatNumber(value, decimals = 0) {
  const number = Number(value);

  if (!Number.isFinite(number)) return "0";

  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(number);
}


// Date formatting
export function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  }).format(date);
}


// Current date
export function getCurrentDate() {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date());
}


// Unique identifier
export function generateId() {
  return crypto.randomUUID();
}


// Limit numeric values
export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}


// Debounce
export function debounce(callback, delay = 300) {
  let timer;

  return (...args) => {
    clearTimeout(timer);

    timer = setTimeout(() => {
      callback(...args);
    }, delay);
  };
}


// Escape HTML to prevent injection
export function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]
  );
}


// Download generated files
export function downloadFile(
  content,
  filename,
  mimeType = "text/plain"
) {
  const blob = new Blob([content], {
    type: mimeType
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}


// Notification system
let notificationTimer;

export function notify(message, type = "success") {
  const notification = $("#notification");

  if (!notification) return;

  clearTimeout(notificationTimer);

  notification.textContent = message;
  notification.className =
    `notification show ${type}`;

  notificationTimer = setTimeout(() => {
    notification.classList.remove("show");
  }, 3500);
}


// Empty table state
export function emptyTable(
  columns,
  message = "No records available."
) {
  return `
    <tr>
      <td colspan="${columns}" class="empty-state">
        ${escapeHTML(message)}
      </td>
    </tr>
  `;
}


// Group records by property
export function groupBy(records, property) {
  return records.reduce((groups, record) => {
    const key = String(
      record[property] ?? "Unknown"
    );

    if (!Object.hasOwn(groups, key)) {
      groups[key] = [];
    }

    groups[key].push(record);

    return groups;
  }, Object.create(null));
}


// Calculate percentage
export function percentage(value, total) {
  if (!total) return 0;

  return (value / total) * 100;
}

