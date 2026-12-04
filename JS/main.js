
/* =========================================
   NEXUS — Application Controller
   ========================================= */

import {
  $,
  $$,
  formatNumber,
  formatDate,
  getCurrentDate,
  debounce,
  escapeHTML,
  downloadFile,
  notify,
  emptyTable
} from "./utils.js";

import {
  saveTheme,
  getTheme,
  saveDataset,
  getDataset,
  saveThreshold,
  getThreshold
} from "./storage.js";

import {
  loadSampleData,
  loadWeatherData,
  importFile,
  recordsToCSV
} from "./api.js";

import {
  calculateStatistics,
  detectAnomalies,
  analyzeCategories,
  filterByPeriod,
  filterRecords,
  sortRecords,
  paginate,
  generateReport
} from "./analytics.js";

import {
  renderCharts,
  observeCharts
} from "./charts.js";


// =========================================
// Application state
// =========================================

const state = {
  records: [],
  datasetName: "No dataset",
  datasetType: "generic",
  updatedAt: null,
  currentView: "overview",
  theme: getTheme(),
  threshold: getThreshold(),
  period: "all",
  page: 1,
  pageSize: 10,
  loading: false,

  filters: {
    search: "",
    category: "all",
    status: "all",
    sort: "date-desc"
  }
};


// =========================================
// Dataset context
// =========================================

const WEATHER_DATASET =
  "Open-Meteo — Daily Maximum Temperature (°C)";

function isWeatherData() {
  return state.datasetType === "weather";
}

function identifyDataset(name) {
  const normalized = String(name || "");

  return (
    normalized.startsWith("Open-Meteo") ||
    normalized.startsWith("nexus-weather-")
  )
    ? "weather"
    : "generic";
}

function formatValue(value, decimals = 2) {
  const formatted = formatNumber(
    value,
    decimals
  );

  return isWeatherData()
    ? `${formatted} °C`
    : formatted;
}

function analyzeRecords(records) {
  return detectAnomalies(
    records,
    state.threshold,
    isWeatherData()
  );
}

function persistDataset() {
  const saved = saveDataset(
    state.records,
    state.datasetName
  );

  if (!saved) {
    notify(
      "Local storage is unavailable.",
      "error"
    );
  }

  return saved;
}


// =========================================
// Dynamic interface labels
// =========================================

function updateInterfaceLabels() {
  const weather = isWeatherData();

  const labels = [
    {
      original: "Total value",
      weather: "Highest temperature"
    },
    {
      original: "Combined record values",
      weather: "Highest daily maximum recorded"
    },
    {
      original: "Average value",
      weather: "Mean maximum temperature"
    },
    {
      original: "Mean value per record",
      weather: "Mean of recorded daily maxima"
    },
    {
      original: "Data activity",
      weather: "Temperature activity"
    },
    {
      original: "Value distribution over time",
      weather: "Daily maximum temperatures averaged across cities"
    },
    {
      original: "Statistical deviations detected",
      weather: "Statistical deviations within each city"
    },
    {
      original: "Category distribution",
      weather: "Records by city"
    }
  ];

  const elements = $$(
    "#view-overview h2, " +
    "#view-overview h3, " +
    "#view-overview h4, " +
    "#view-overview p, " +
    "#view-overview span, " +
    "#view-overview small, " +
    "#view-overview label"
  );

  elements.forEach((element) => {
    if (element.children.length) return;

    const original =
      element.dataset.originalLabel ||
      element.textContent.trim();

    const match = labels.find(
      (item) =>
        item.original.toLowerCase() ===
        original.toLowerCase()
    );

    if (!match) return;

    element.dataset.originalLabel =
      original;

    element.textContent = weather
      ? match.weather
      : original;
  });

  const apiButton = $("#load-api");

  if (apiButton) {
    const walker = document.createTreeWalker(
      apiButton,
      NodeFilter.SHOW_TEXT
    );

    let node;
    let updated = false;

    while ((node = walker.nextNode())) {
      if (
        node.textContent.trim() ===
        "Load live API data"
      ) {
        node.textContent =
          "Load weather data";

        updated = true;
        break;
      }
    }

    if (
      !updated &&
      !apiButton.children.length
    ) {
      apiButton.textContent =
        "Load weather data";
    }

    apiButton.title =
      "Load historical weather data from Open-Meteo";
  }

  [
    "#recent-records",
    "#all-records",
    "#anomaly-records"
  ].forEach((selector) => {
    const body = $(selector);

    const table = body?.closest("table");

    if (!table) return;

    table.querySelectorAll("th")
      .forEach((header) => {
        const original =
          header.dataset.originalLabel ||
          header.textContent.trim();

        if (
          original.toLowerCase() === "value"
        ) {
          header.dataset.originalLabel =
            original;

          header.textContent = weather
            ? "Temperature (°C)"
            : original;
        }

        if (
          original.toLowerCase() === "category"
        ) {
          header.dataset.originalLabel =
            original;

          header.textContent = weather
            ? "City"
            : original;
        }
      });
  });

  const categorySelect =
    $("#category-filter");

  if (categorySelect?.options.length) {
    categorySelect.options[0].textContent =
      weather
        ? "All cities"
        : "All categories";
  }
}


// =========================================
// Navigation
// =========================================

function navigateTo(view) {
  const target = $(`#view-${view}`);

  if (!target) return;

  state.currentView = view;

  $$(".dashboard-view").forEach((section) => {
    section.hidden = section !== target;
  });

  $$(".nav-item").forEach((button) => {
    const active =
      button.dataset.view === view;

    button.classList.toggle(
      "active",
      active
    );

    button.setAttribute(
      "aria-pressed",
      String(active)
    );
  });

  const titles = {
    overview: "Overview",
    analytics: "Analytics",
    records: "Records",
    anomalies: "Anomalies",
    reports: "Reports"
  };

  $("#current-view").textContent =
    titles[view] || "Dashboard";

  closeMenu();

  if (view === "overview") {
    requestAnimationFrame(updateCharts);
  }

  window.scrollTo({
    top: 0,
    behavior: "instant"
  });
}


// =========================================
// Mobile navigation
// =========================================

function closeMenu() {
  $("#sidebar").classList.remove("open");

  $("#menu-toggle").setAttribute(
    "aria-expanded",
    "false"
  );
}

function toggleMenu() {
  const open = $("#sidebar")
    .classList.toggle("open");

  $("#menu-toggle").setAttribute(
    "aria-expanded",
    String(open)
  );
}


// =========================================
// Theme management
// =========================================

function applyTheme(theme) {
  state.theme =
    theme === "light"
      ? "light"
      : "dark";

  document.documentElement.dataset.theme =
    state.theme;

  $("#theme-toggle").setAttribute(
    "aria-pressed",
    String(state.theme === "light")
  );

  $("#theme-toggle").setAttribute(
    "aria-label",
    state.theme === "dark"
      ? "Switch to light theme"
      : "Switch to dark theme"
  );

  saveTheme(state.theme);

  requestAnimationFrame(updateCharts);
}

function toggleTheme() {
  applyTheme(
    state.theme === "dark"
      ? "light"
      : "dark"
  );
}


// =========================================
// Loading state
// =========================================

function setLoading(loading) {
  state.loading = loading;

  [
    "#load-sample",
    "#load-api",
    "#import-data",
    "#refresh-data",
    "#run-detection"
  ].forEach((selector) => {
    const element = $(selector);

    if (element) {
      element.disabled = loading;
    }
  });

  $("#system-status").textContent =
    loading
      ? "Processing..."
      : "System online";
}


// =========================================
// Dataset management
// =========================================

function setDataset(
  records,
  name,
  persist = true,
  updatedAt = null
) {
  state.datasetName =
    String(name || "Imported dataset");

  state.datasetType =
    identifyDataset(state.datasetName);

  state.records =
    analyzeRecords(records);

  state.updatedAt =
    updatedAt ||
    new Date().toISOString();

  state.page = 1;
  state.period = "all";

  state.filters = {
    search: "",
    category: "all",
    status: "all",
    sort: "date-desc"
  };

  $("#search-records").value = "";
  $("#category-filter").value = "all";
  $("#status-filter").value = "all";
  $("#sort-records").value = "date-desc";
  $("#period-filter").value = "all";

  if (persist) {
    persistDataset();
  }

  renderAll();
}


// =========================================
// Load demonstration data
// =========================================

async function loadSample(silent = false) {
  if (state.loading) return;

  setLoading(true);

  try {
    const records =
      await loadSampleData();

    setDataset(
      records,
      "NEXUS Sample Dataset"
    );

    if (!silent) {
      notify(
        `${records.length} sample records loaded.`
      );
    }

  } catch (error) {
    notify(error.message, "error");

    console.error(
      "Sample loading failed:",
      error
    );

  } finally {
    setLoading(false);
  }
}


// =========================================
// Load external API data
// =========================================

async function loadAPIData() {
  if (state.loading) return;

  setLoading(true);

  try {
    const dataset =
      await loadWeatherData();

    setDataset(
      dataset.records,
      dataset.name || WEATHER_DATASET
    );

    notify(
      `${dataset.records.length} historical weather records loaded.`
    );

  } catch (error) {
    notify(
      `API connection failed: ${error.message}`,
      "error"
    );

    console.error(
      "External API error:",
      error
    );

  } finally {
    setLoading(false);
  }
}


// =========================================
// Import local files
// =========================================

async function handleFileImport(event) {
  const file = event.target.files[0];

  if (!file || state.loading) return;

  setLoading(true);

  try {
    const dataset = await importFile(file);

    let datasetName = dataset.name;

    if (
      file.name.toLowerCase().endsWith(".json")
    ) {
      const metadata = JSON.parse(
        await file.text()
      );

      if (
        metadata?.application === "NEXUS" &&
        metadata?.datasetType === "weather"
      ) {
        datasetName =
          `nexus-weather-imported — ${file.name}`;
      }
    }

    setDataset(
      dataset.records,
      datasetName
    );

    notify(
      `${dataset.records.length} records imported.`
    );

  } catch (error) {
    notify(error.message, "error");

    console.error(
      "Import failed:",
      error
    );

  } finally {
    event.target.value = "";
    setLoading(false);
  }
}


// =========================================
// Refresh current dataset
// =========================================

async function refreshData() {
  if (state.loading) return;

  if (
    state.datasetName.startsWith("Open-Meteo")
  ) {
    await loadAPIData();
    return;
  }

  if (
    state.datasetName === "NEXUS Sample Dataset" ||
    !state.records.length
  ) {
    await loadSample();
    return;
  }

  state.records =
    analyzeRecords(state.records);

  state.updatedAt =
    new Date().toISOString();

  persistDataset();

  renderAll();

  notify(
    "Dataset recalculated successfully."
  );
}


// =========================================
// Dataset information
// =========================================

function renderDatasetInfo() {
  $("#dataset-name").textContent =
    state.datasetName;

  $("#last-update").textContent =
    state.updatedAt
      ? new Intl.DateTimeFormat("en-US", {
          dateStyle: "medium",
          timeStyle: "short"
        }).format(
          new Date(state.updatedAt)
        )
      : "Not available";
}


// =========================================
// KPI indicators
// =========================================

function renderKPIs() {
  const stats =
    calculateStatistics(state.records);

  $("#total-records").textContent =
    formatNumber(stats.count);

  $("#total-value").textContent =
    formatValue(
      isWeatherData()
        ? stats.maximum
        : stats.total
    );

  $("#average-value").textContent =
    formatValue(stats.average);

  $("#anomaly-count").textContent =
    formatNumber(stats.anomalyCount);
}


// =========================================
// Chart rendering
// =========================================

function updateCharts() {
  if (
    state.currentView !== "overview"
  ) {
    return;
  }

  const activityRecords =
    filterByPeriod(
      state.records,
      state.period
    );

  renderCharts(
    state.records,
    activityRecords,
    isWeatherData()
  );
}


// =========================================
// Record table template
// =========================================

function recordRow(record) {
  const anomaly =
    record.status === "anomaly";

  return `
    <tr>
      <td>
        ${escapeHTML(record.id)}
      </td>

      <td>
        ${escapeHTML(
          formatDate(record.date)
        )}
      </td>

      <td>
        ${escapeHTML(record.category)}
      </td>

      <td>
        ${formatValue(record.value)}
      </td>

      <td>
        <span class="status-badge ${
          anomaly
            ? "anomaly"
            : "normal"
        }">
          ${
            anomaly
              ? "Anomaly"
              : "Normal"
          }
        </span>
      </td>
    </tr>
  `;
}


// =========================================
// Recent records
// =========================================

function renderRecentRecords() {
  const records = sortRecords(
    state.records,
    "date-desc"
  ).slice(0, 5);

  $("#recent-records").innerHTML =
    records.length
      ? records.map(recordRow).join("")
      : emptyTable(5);
}


// =========================================
// Advanced statistics
// =========================================

function renderAnalytics() {
  const stats =
    calculateStatistics(state.records);

  const weather = isWeatherData();

  $("#stat-median").textContent =
    formatValue(stats.median);

  $("#stat-deviation").textContent =
    formatValue(stats.deviation);

  $("#stat-minimum").textContent =
    formatValue(stats.minimum);

  $("#stat-maximum").textContent =
    formatValue(stats.maximum);

  const categories =
    analyzeCategories(state.records);

  const container =
    $("#category-analysis");

  if (!categories.length) {
    container.innerHTML = `
      <p class="empty-state">
        No category data available.
      </p>
    `;

    return;
  }

  container.innerHTML = categories.map(
    (item) => `
      <div class="analysis-row">
        <div>
          <strong>
            ${escapeHTML(item.category)}
          </strong>

          <p>
            ${formatNumber(item.count)} records
            · ${formatNumber(item.percentage, 1)}%
          </p>
        </div>

        <div>
          <span>
            ${weather ? "Maximum" : "Total"}
          </span>

          <strong>
            ${formatValue(
              weather
                ? item.maximum
                : item.total
            )}
          </strong>
        </div>

        <div>
          <span>
            ${weather ? "Mean maximum" : "Average"}
          </span>

          <strong>
            ${formatValue(item.average)}
          </strong>
        </div>

        <div>
          <span>Anomalies</span>

          <strong>
            ${formatNumber(item.anomalies)}
          </strong>
        </div>
      </div>
    `
  ).join("");
}


// =========================================
// Category filter
// =========================================

function renderCategoryFilter() {
  const categories = [
    ...new Set(
      state.records.map(
        (record) => record.category
      )
    )
  ].sort(
    (a, b) => a.localeCompare(b)
  );

  const select =
    $("#category-filter");

  select.replaceChildren();

  select.add(
    new Option(
      isWeatherData()
        ? "All cities"
        : "All categories",
      "all"
    )
  );

  categories.forEach((category) => {
    select.add(
      new Option(category, category)
    );
  });

  select.value =
    state.filters.category;

  if (select.selectedIndex === -1) {
    select.value = "all";
    state.filters.category = "all";
  }
}


// =========================================
// Records, filters and pagination
// =========================================

function renderRecords() {
  const filtered = filterRecords(
    state.records,
    state.filters
  );

  const sorted = sortRecords(
    filtered,
    state.filters.sort
  );

  const result = paginate(
    sorted,
    state.page,
    state.pageSize
  );

  state.page =
    result.currentPage;

  $("#all-records").innerHTML =
    result.records.length
      ? result.records.map(recordRow).join("")
      : emptyTable(
          5,
          "No matching records found."
        );

  $("#page-info").textContent =
    `Page ${result.currentPage} of ${
      result.totalPages
    } · ${result.totalRecords} records`;

  $("#previous-page").disabled =
    !result.hasPrevious;

  $("#next-page").disabled =
    !result.hasNext;
}


// =========================================
// Anomaly detection
// =========================================

function renderAnomalies() {
  const anomalies = state.records
    .filter(
      (record) =>
        record.status === "anomaly"
    )
    .sort(
      (a, b) =>
        Math.abs(b.zScore) -
        Math.abs(a.zScore)
    );

  $("#anomaly-records").innerHTML =
    anomalies.length
      ? anomalies.map((record) => `
          <tr>
            <td>
              ${escapeHTML(record.id)}
            </td>

            <td>
              ${escapeHTML(record.category)}
            </td>

            <td>
              ${formatValue(record.value)}
            </td>

            <td>
              <span class="status-badge anomaly">
                ${formatNumber(record.zScore, 2)}
              </span>
            </td>
          </tr>
        `).join("")
      : emptyTable(
          4,
          "No anomalies detected."
        );
}

function runDetection() {
  if (state.loading) return;

  const input =
    $("#anomaly-threshold");

  const threshold =
    Number(input.value);

  if (
    !Number.isFinite(threshold) ||
    threshold < 1 ||
    threshold > 5
  ) {
    notify(
      "Threshold must be between 1 and 5.",
      "error"
    );

    return;
  }

  state.threshold = threshold;

  saveThreshold(threshold);

  state.records =
    analyzeRecords(state.records);

  state.updatedAt =
    new Date().toISOString();

  persistDataset();

  renderAll();

  const count = state.records.filter(
    (record) =>
      record.status === "anomaly"
  ).length;

  notify(
    `Detection completed: ${count} anomalies found.`
  );
}


// =========================================
// Context-aware report generation
// =========================================

function buildReport() {
  const report =
    generateReport(state.records);

  const weather =
    isWeatherData();

  if (weather) {
    delete report.statistics.total;

    report.categories =
      report.categories.map((item) => {
        const {
          total,
          ...statistics
        } = item;

        return statistics;
      });

    report.activity =
      report.activity.map((item) => {
        const {
          value,
          ...activity
        } = item;

        return {
          ...activity,
          value: item.average
        };
      });
  }

  return {
    application: "NEXUS",

    version: "1.1.0",

    dataset: state.datasetName,

    datasetType: state.datasetType,

    measurement: weather
      ? "Daily maximum temperature"
      : "Numeric value",

    unit: weather
      ? "°C"
      : null,

    aggregation: weather
      ? "Daily mean across available cities"
      : "Daily sum",

    analysisScope: weather
      ? "Within each city"
      : "Global dataset",

    anomalyMethod: "Z-score",

    anomalyThreshold: state.threshold,

    threshold: state.threshold,

    interpretation: weather
      ? "Statistical deviations within the selected historical period, not climatological extremes."
      : "Statistical deviations within the dataset.",

    ...report,

    records: state.records
  };
}


// =========================================
// Report rendering
// =========================================

function reportRow(label, value) {
  return `
    <div class="analysis-row">
      <span>
        ${escapeHTML(String(label))}
      </span>

      <strong>
        ${escapeHTML(String(value))}
      </strong>
    </div>
  `;
}

function renderReports() {
  const report = buildReport();

  const stats = report.statistics;

  const weather = isWeatherData();

  const rows = [
    [
      "Dataset",
      state.datasetName
    ],
    [
      "Dataset type",
      weather
        ? "Historical weather"
        : "Generic numerical data"
    ],
    [
      "Total records",
      formatNumber(stats.count)
    ],
    [
      weather
        ? "Highest temperature"
        : "Total value",

      formatValue(
        weather
          ? stats.maximum
          : stats.total
      )
    ],
    [
      weather
        ? "Mean maximum temperature"
        : "Average value",

      formatValue(stats.average)
    ],
    [
      "Median",
      formatValue(stats.median)
    ],
    [
      "Minimum",
      formatValue(stats.minimum)
    ],
    [
      "Maximum",
      formatValue(stats.maximum)
    ],
    [
      "Standard deviation (overall)",
      formatValue(stats.deviation)
    ],
    [
      weather
        ? "Cities"
        : "Categories",

      report.categories.length
    ],
    [
      "Detected anomalies",
      stats.anomalyCount
    ],
    [
      "Anomaly rate",
      `${formatNumber(stats.anomalyRate, 2)}%`
    ],
    [
      "Detection method",
      "Z-score"
    ],
    [
      "Analysis scope",
      report.analysisScope
    ],
    [
      "Z-score threshold",
      formatNumber(state.threshold, 1)
    ],
    [
      "Chart aggregation",
      report.aggregation
    ]
  ];

  $("#report-summary").innerHTML =
    rows.map(
      ([label, value]) =>
        reportRow(label, value)
    ).join("") +

    (
      weather
        ? `
          <p class="empty-state">
            Historical weather analysis.
            Detected deviations are relative
            to each city's selected data period.
            They do not establish climatological
            extremes.
          </p>
        `
        : ""
    );
}


// =========================================
// Export functionality
// =========================================

function exportCSV() {
  if (!state.records.length) {
    notify(
      "No data to export.",
      "error"
    );

    return;
  }

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  const filename = isWeatherData()
    ? `nexus-weather-records-${date}.csv`
    : `nexus-records-${date}.csv`;

  downloadFile(
    "\uFEFF" + recordsToCSV(state.records),
    filename,
    "text/csv;charset=utf-8"
  );

  notify(
    "CSV exported successfully."
  );
}

function exportJSON() {
  if (!state.records.length) {
    notify(
      "No data to export.",
      "error"
    );

    return;
  }

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  const filename = isWeatherData()
    ? `nexus-weather-report-${date}.json`
    : `nexus-report-${date}.json`;

  const report = buildReport();

  downloadFile(
    JSON.stringify(report, null, 2),
    filename,
    "application/json"
  );

  notify(
    "JSON report exported successfully."
  );
}


// =========================================
// Render complete dashboard
// =========================================

function renderAll() {
  renderDatasetInfo();

  renderKPIs();

  renderRecentRecords();

  renderAnalytics();

  renderCategoryFilter();

  renderRecords();

  renderAnomalies();

  renderReports();

  updateInterfaceLabels();

  requestAnimationFrame(updateCharts);
}


// =========================================
// Event listeners
// =========================================

function bindEvents() {
  $$("[data-view]").forEach((button) => {
    button.addEventListener(
      "click",
      () => {
        navigateTo(button.dataset.view);
      }
    );
  });

  $("#menu-toggle").addEventListener(
    "click",
    toggleMenu
  );

  $("#theme-toggle").addEventListener(
    "click",
    toggleTheme
  );

  $("#load-sample").addEventListener(
    "click",
    () => loadSample()
  );

  $("#load-api").addEventListener(
    "click",
    loadAPIData
  );

  $("#import-data").addEventListener(
    "click",
    () => $("#file-input").click()
  );

  $("#file-input").addEventListener(
    "change",
    handleFileImport
  );

  $("#refresh-data").addEventListener(
    "click",
    refreshData
  );

  $("#period-filter").addEventListener(
    "change",
    (event) => {
      state.period =
        event.target.value;

      updateCharts();
    }
  );

  $("#search-records").addEventListener(
    "input",
    debounce((event) => {
      state.filters.search =
        event.target.value;

      state.page = 1;

      renderRecords();
    }, 200)
  );

  $("#category-filter").addEventListener(
    "change",
    (event) => {
      state.filters.category =
        event.target.value;

      state.page = 1;

      renderRecords();
    }
  );

  $("#status-filter").addEventListener(
    "change",
    (event) => {
      state.filters.status =
        event.target.value;

      state.page = 1;

      renderRecords();
    }
  );

  $("#sort-records").addEventListener(
    "change",
    (event) => {
      state.filters.sort =
        event.target.value;

      state.page = 1;

      renderRecords();
    }
  );

  $("#previous-page").addEventListener(
    "click",
    () => {
      state.page--;

      renderRecords();
    }
  );

  $("#next-page").addEventListener(
    "click",
    () => {
      state.page++;

      renderRecords();
    }
  );

  $("#run-detection").addEventListener(
    "click",
    runDetection
  );

  $("#export-csv").addEventListener(
    "click",
    exportCSV
  );

  $("#export-json").addEventListener(
    "click",
    exportJSON
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    }
  );

  observeCharts(updateCharts);

  window.addEventListener(
    "resize",
    debounce(updateCharts, 150)
  );
}


// =========================================
// Application initialization
// =========================================

async function initialize() {
  $("#current-date").textContent =
    getCurrentDate();

  $("#year").textContent =
    new Date().getFullYear();

  $("#anomaly-threshold").value =
    state.threshold;

  applyTheme(state.theme);

  bindEvents();

  navigateTo("overview");

  const storedDataset =
    getDataset();

  if (
    storedDataset &&
    Array.isArray(storedDataset.records) &&
    storedDataset.records.length
  ) {
    setDataset(
      storedDataset.records,
      storedDataset.name,
      false,
      storedDataset.updatedAt
    );

  } else {
    await loadSample(true);
  }

  console.info(
    "NEXUS Intelligence Dashboard initialized."
  );
}

initialize().catch((error) => {
  console.error(
    "NEXUS initialization failed:",
    error
  );

  notify(
    "Application initialization failed.",
    "error"
  );
});
