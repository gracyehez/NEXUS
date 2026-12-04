
/* =========================================
   NEXUS — Statistical Analysis Engine
   ========================================= */

import { groupBy, percentage } from "./utils.js";


// Extract valid numeric values
export function getValues(records) {
  return records
    .map((record) => record.value)
    .filter(Number.isFinite);
}


// Calculate sum
export function sum(values) {
  return values.reduce(
    (total, value) => total + value,
    0
  );
}


// Arithmetic mean
export function mean(values) {
  if (!values.length) return 0;

  return sum(values) / values.length;
}


// Median
export function median(values) {
  if (!values.length) return 0;

  const sorted = [...values].sort(
    (a, b) => a - b
  );

  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}


// Population variance
export function variance(values) {
  if (!values.length) return 0;

  const average = mean(values);

  return values.reduce(
    (total, value) =>
      total + Math.pow(value - average, 2),
    0
  ) / values.length;
}


// Standard deviation
export function standardDeviation(values) {
  return Math.sqrt(variance(values));
}


// Minimum value
export function minimum(values) {
  if (!values.length) return 0;

  return values.reduce(
    (min, value) => Math.min(min, value),
    Infinity
  );
}


// Maximum value
export function maximum(values) {
  if (!values.length) return 0;

  return values.reduce(
    (max, value) => Math.max(max, value),
    -Infinity
  );
}


// Calculate Z-score
export function zScore(value, average, deviation) {
  if (!deviation) return 0;

  return (value - average) / deviation;
}


// Statistical anomaly detection

// Statistical anomaly detection
export function detectAnomalies(
  records,
  threshold = 2,
  groupByCategory = false
) {
  const numericThreshold = Number(threshold);

  const limit = Number.isFinite(numericThreshold)
    ? Math.min(Math.max(numericThreshold, 1), 5)
    : 2;

  const groups = groupByCategory
    ? groupBy(records, "category")
    : { global: records };

  const statistics = new Map();

  Object.entries(groups).forEach(
    ([category, items]) => {
      const values = getValues(items);

      statistics.set(category, {
        average: mean(values),
        deviation: standardDeviation(values),
        count: values.length
      });
    }
  );

  return records.map((record) => {
    const key = groupByCategory
      ? record.category
      : "global";

    const stats = statistics.get(key);

    const score = stats.count >= 3
      ? zScore(
          record.value,
          stats.average,
          stats.deviation
        )
      : 0;

    return {
      ...record,

      zScore: score,

      status:
        Math.abs(score) >= limit
          ? "anomaly"
          : "normal",

      analysisScope: groupByCategory
        ? "category"
        : "global"
    };
  });
}


// Main dataset statistics
export function calculateStatistics(records) {
  const values = getValues(records);

  const anomalies = records.filter(
    (record) => record.status === "anomaly"
  );

  return {
    count: records.length,
    total: sum(values),
    average: mean(values),
    median: median(values),
    variance: variance(values),
    deviation: standardDeviation(values),
    minimum: minimum(values),
    maximum: maximum(values),
    anomalyCount: anomalies.length,
    anomalyRate: percentage(
      anomalies.length,
      records.length
    )
  };
}


// Category analysis
export function analyzeCategories(records) {
  const groups = groupBy(records, "category");

  return Object.entries(groups)
    .map(([category, items]) => {
      const values = getValues(items);

      return {
        category,
        count: items.length,
        total: sum(values),
        average: mean(values),
        minimum: minimum(values),
        maximum: maximum(values),
        percentage: percentage(
          items.length,
          records.length
        ),
        anomalies: items.filter(
          (item) => item.status === "anomaly"
        ).length
      };
    })
    .sort((a, b) => b.count - a.count);
}


// Aggregate records by date
export function aggregateByDate(records) {
  const normalized = records.map((record) => ({
    ...record,
    day: String(record.date).slice(0, 10)
  }));

  const groups = groupBy(normalized, "day");

  return Object.entries(groups)
    .map(([date, items]) => ({
      date,
      count: items.length,
      value: sum(getValues(items)),
      average: mean(getValues(items))
    }))
    .sort((a, b) =>
      a.date.localeCompare(b.date)
    );
}


// Filter records by period
export function filterByPeriod(
  records,
  period = "all"
) {
  if (period === "all" || !records.length) {
    return [...records];
  }

  const days = Number(period);

  if (!Number.isInteger(days) || days < 1) {
    return [...records];
  }

  const latestTimestamp = records.reduce(
    (latest, record) => {
      const timestamp = new Date(
        record.date
      ).getTime();

      return Number.isFinite(timestamp)
        ? Math.max(latest, timestamp)
        : latest;
    },
    -Infinity
  );

  if (!Number.isFinite(latestTimestamp)) {
    return [];
  }

  const cutoff = new Date(latestTimestamp);

  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(
    cutoff.getUTCDate() - (days - 1)
  );

  return records.filter((record) => {
    const timestamp = new Date(
      record.date
    ).getTime();

    return timestamp >= cutoff.getTime();
  });
}


// Search and filter records
export function filterRecords(
  records,
  filters = {}
) {
  const {
    search = "",
    category = "all",
    status = "all"
  } = filters;

  const query = search.trim().toLowerCase();

  return records.filter((record) => {
    const matchesSearch =
      !query ||
      String(record.id)
        .toLowerCase()
        .includes(query) ||
      String(record.category)
        .toLowerCase()
        .includes(query);

    const matchesCategory =
      category === "all" ||
      record.category === category;

    const matchesStatus =
      status === "all" ||
      record.status === status;

    return (
      matchesSearch &&
      matchesCategory &&
      matchesStatus
    );
  });
}


// Sort records without mutating original data
export function sortRecords(
  records,
  order = "date-desc"
) {
  const sorted = [...records];

  switch (order) {
    case "date-asc":
      return sorted.sort(
        (a, b) =>
          new Date(a.date) - new Date(b.date)
      );

    case "value-desc":
      return sorted.sort(
        (a, b) => b.value - a.value
      );

    case "value-asc":
      return sorted.sort(
        (a, b) => a.value - b.value
      );

    case "date-desc":
    default:
      return sorted.sort(
        (a, b) =>
          new Date(b.date) - new Date(a.date)
      );
  }
}


// Pagination
export function paginate(
  records,
  page = 1,
  pageSize = 10
) {
  const size = Math.max(
    1,
    Math.floor(Number(pageSize) || 10)
  );

  const totalPages = Math.max(
    1,
    Math.ceil(records.length / size)
  );

  const currentPage = Math.min(
    Math.max(
      Math.floor(Number(page) || 1),
      1
    ),
    totalPages
  );

  const start = (currentPage - 1) * size;

  return {
    records: records.slice(
      start,
      start + size
    ),
    currentPage,
    totalPages,
    totalRecords: records.length,
    hasPrevious: currentPage > 1,
    hasNext: currentPage < totalPages
  };
}


// Generate analytical report
export function generateReport(records) {
  const statistics = calculateStatistics(records);

  const categories = analyzeCategories(records);

  const anomalies = records
    .filter(
      (record) => record.status === "anomaly"
    )
    .sort(
      (a, b) =>
        Math.abs(b.zScore) -
        Math.abs(a.zScore)
    );

  return {
    generatedAt: new Date().toISOString(),
    statistics,
    categories,
    anomalies,
    activity: aggregateByDate(records)
  };
}

