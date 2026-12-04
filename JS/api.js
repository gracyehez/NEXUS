
/* =========================================
   NEXUS — Data Import and API Management
   ========================================= */

import { generateId } from "./utils.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_RECORDS = 50000;


// Fetch JSON from an API
export async function fetchJSON(
  url,
  options = {}
) {
  const {
    timeout = 10000,
    ...requestOptions
  } = options;

  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, timeout);

  try {
    const response = await fetch(url, {
      ...requestOptions,
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(
        `HTTP error: ${response.status}`
      );
    }

    return await response.json();

  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Request timed out.");
    }

    throw error;

  } finally {
    clearTimeout(timer);
  }
}


// Load local sample dataset
export async function loadSampleData() {
  const url = new URL(
    "../data/sample.json",
    import.meta.url
  );

  const data = await fetchJSON(url);

  return normalizeDataset(data);
}


// Normalize field names
function normalizeKeys(record) {
  return Object.fromEntries(
    Object.entries(record).map(
      ([key, value]) => [
        key.trim().toLowerCase(),
        value
      ]
    )
  );
}


// Find a field using alternative names
function findField(record, aliases) {
  for (const alias of aliases) {
    if (Object.hasOwn(record, alias)) {
      return record[alias];
    }
  }

  return undefined;
}


// Validate numeric values
function normalizeValue(value) {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }

  if (String(value).trim() === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : null;
}


// Validate and normalize dates
function normalizeDate(value) {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  const input = value.trim();

  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(input)) {
    return null;
  }

  const calendarDate = input.slice(0, 10);

  const calendarCheck = new Date(
    `${calendarDate}T00:00:00Z`
  );

  if (
    Number.isNaN(calendarCheck.getTime()) ||
    calendarCheck.toISOString().slice(0, 10)
      !== calendarDate
  ) {
    return null;
  }

  const date = new Date(input);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}


// Normalize a single record
export function normalizeRecord(
  rawRecord,
  index = 0
) {
  if (
    !rawRecord ||
    typeof rawRecord !== "object" ||
    Array.isArray(rawRecord)
  ) {
    throw new Error(
      `Invalid record at position ${index + 1}.`
    );
  }

  const record = normalizeKeys(rawRecord);

  const rawId = findField(record, [
    "id",
    "record_id",
    "identifier"
  ]);

  const rawDate = findField(record, [
    "date",
    "timestamp",
    "created_at",
    "createdat"
  ]);

  const rawCategory = findField(record, [
    "category",
    "type",
    "group",
    "department"
  ]);

  const rawValue = findField(record, [
    "value",
    "amount",
    "total",
    "score",
    "price"
  ]);

  const date = normalizeDate(rawDate);
  const value = normalizeValue(rawValue);

  if (!date) {
    throw new Error(
      `Invalid date at record ${index + 1}.`
    );
  }

  if (value === null) {
    throw new Error(
      `Invalid numeric value at record ${index + 1}.`
    );
  }

  return {
    id: String(rawId ?? "").trim()
      || generateId(),

    date,

    category:
      String(rawCategory ?? "").trim()
      || "Uncategorized",

    value,

    status: "normal",
    zScore: 0
  };
}


// Extract records from different JSON structures
function extractRecords(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (data && typeof data === "object") {
    const possibleKeys = [
      "records",
      "data",
      "items",
      "results"
    ];

    for (const key of possibleKeys) {
      if (Array.isArray(data[key])) {
        return data[key];
      }
    }
  }

  throw new Error(
    "The dataset must contain an array of records."
  );
}


// Validate and normalize an entire dataset
export function normalizeDataset(data) {
  const records = extractRecords(data);

  if (!records.length) {
    throw new Error("The dataset is empty.");
  }

  if (records.length > MAX_RECORDS) {
    throw new Error(
      `Maximum supported records: ${MAX_RECORDS}.`
    );
  }

  const normalized = records.map(
    (record, index) =>
      normalizeRecord(record, index)
  );

  const ids = new Set();

  for (const record of normalized) {
    if (ids.has(record.id)) {
      throw new Error(
        `Duplicate record ID: ${record.id}.`
      );
    }

    ids.add(record.id);
  }

  return normalized;
}


// Detect CSV delimiter
function detectDelimiter(text) {
  const counts = {
    ",": 0,
    ";": 0,
    "\t": 0
  };

  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const character = text[i];

    if (character === '"') {
      if (
        insideQuotes &&
        text[i + 1] === '"'
      ) {
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }

      continue;
    }

    if (!insideQuotes) {
      if (
        character === "\n" ||
        character === "\r"
      ) {
        break;
      }

      if (Object.hasOwn(counts, character)) {
        counts[character]++;
      }
    }
  }

  return Object.keys(counts).sort(
    (a, b) => counts[b] - counts[a]
  )[0];
}


// Parse CSV using a character-based parser
export function parseCSV(content) {
  const text = content.replace(/^\uFEFF/, "");

  const delimiter = detectDelimiter(text);

  const rows = [];

  let row = [];
  let field = "";
  let insideQuotes = false;
  let quoteClosed = false;

  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    const nextCharacter = text[i + 1];

    if (character === '"') {
      if (insideQuotes && nextCharacter === '"') {
        field += '"';
        i++;
      } else if (insideQuotes) {
        insideQuotes = false;
        quoteClosed = true;
      } else if (field === "" && !quoteClosed) {
        insideQuotes = true;
      } else {
        throw new Error("Invalid CSV quotation.");
      }

      continue;
    }

    if (insideQuotes) {
      field += character;
      continue;
    }

    if (character === delimiter) {
      row.push(field.trim());
      field = "";
      quoteClosed = false;
      continue;
    }

    if (
      character === "\n" ||
      character === "\r"
    ) {
      row.push(field.trim());

      if (row.some((value) => value !== "")) {
        rows.push(row);
      }

      row = [];
      field = "";
      quoteClosed = false;

      if (
        character === "\r" &&
        nextCharacter === "\n"
      ) {
        i++;
      }

      continue;
    }

    if (quoteClosed) {
      if (character === " ") continue;

      throw new Error(
        "Unexpected character after quoted CSV field."
      );
    }

    field += character;
  }

  if (insideQuotes) {
    throw new Error(
      "Invalid CSV: unclosed quotation marks."
    );
  }

  if (field !== "" || row.length || quoteClosed) {
    row.push(field.trim());

    if (row.some((value) => value !== "")) {
      rows.push(row);
    }
  }

  if (rows.length < 2) {
    throw new Error(
      "CSV must contain headers and data."
    );
  }

  const headers = rows.shift().map(
    (header) => header.trim().toLowerCase()
  );

  if (headers.some((header) => !header)) {
    throw new Error(
      "CSV contains empty column headers."
    );
  }

  if (new Set(headers).size !== headers.length) {
    throw new Error(
      "CSV contains duplicate column headers."
    );
  }

  return rows.map((values, index) => {
    if (values.length !== headers.length) {
      throw new Error(
        `Invalid number of columns at row ${index + 2}.`
      );
    }

    return Object.fromEntries(
      headers.map((header, column) => [
        header,
        values[column]
      ])
    );
  });
}


// Import a local CSV or JSON file
export async function importFile(file) {
  if (!file) {
    throw new Error("No file selected.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      "File exceeds the 10 MB size limit."
    );
  }

  const extension = file.name
    .split(".")
    .pop()
    .toLowerCase();

  if (!["csv", "json"].includes(extension)) {
    throw new Error(
      "Only CSV and JSON files are supported."
    );
  }

  const content = await file.text();

  let data;

  if (extension === "json") {
    try {
      data = JSON.parse(
        content.replace(/^\uFEFF/, "")
      );
    } catch {
      throw new Error("Invalid JSON file.");
    }
  } else {
    data = parseCSV(content);
  }

  return {
    name: file.name,
    records: normalizeDataset(data)
  };
}


// Import records from an external API
export async function importFromAPI(url) {
  const parsedURL = new URL(url);

  if (
    parsedURL.protocol !== "https:" &&
    !(
      parsedURL.protocol === "http:" &&
      ["localhost", "127.0.0.1"]
        .includes(parsedURL.hostname)
    )
  ) {
    throw new Error(
      "External API connections require HTTPS."
    );
  }

  const data = await fetchJSON(
    parsedURL.href
  );

  return {
    name: parsedURL.hostname,
    records: normalizeDataset(data)
  };
}


// Escape CSV values and prevent formula injection
function escapeCSV(value) {
  let text = String(value ?? "");

  if (
    typeof value === "string" &&
    /^[\s\uFEFF]*[=+\-@]/.test(text)
  ) {
    text = "'" + text;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}


// Convert records to CSV
export function recordsToCSV(records) {
  const headers = [
    "id",
    "date",
    "category",
    "value",
    "status",
    "zScore"
  ];

  const rows = records.map((record) =>
    headers.map((header) =>
      escapeCSV(record[header])
    ).join(",")
  );

  return [
    headers.join(","),
    ...rows
  ].join("\r\n");
}


// Convert records to formatted JSON
export function recordsToJSON(records) {
  return JSON.stringify(records, null, 2);
}


// =========================================
// Open-Meteo API integration
// =========================================

export async function loadWeatherData() {
  const cities = [
    {
      name: "São Paulo",
      latitude: -23.55,
      longitude: -46.63
    },
    {
      name: "London",
      latitude: 51.51,
      longitude: -0.13
    },
    {
      name: "Tokyo",
      latitude: 35.68,
      longitude: 139.69
    },
    {
      name: "New York",
      latitude: 40.71,
      longitude: -74.01
    },
    {
      name: "Singapore",
      latitude: 1.35,
      longitude: 103.82
    }
  ];

  const endDate = new Date();

  endDate.setUTCDate(
    endDate.getUTCDate() - 7
  );

  const startDate = new Date(endDate);

  startDate.setUTCDate(
    startDate.getUTCDate() - 29
  );

  const start = startDate
    .toISOString()
    .slice(0, 10);

  const end = endDate
    .toISOString()
    .slice(0, 10);

  const requests = cities.map(async (city) => {
    const params = new URLSearchParams({
      latitude: city.latitude,
      longitude: city.longitude,
      start_date: start,
      end_date: end,
      daily: "temperature_2m_max",
      timezone: "auto"
    });

    const url =
      "https://archive-api.open-meteo.com/v1/archive?"
      + params.toString();

    const data = await fetchJSON(url, {
      timeout: 20000
    });

    if (
      !Array.isArray(data.daily?.time) ||
      !Array.isArray(
        data.daily?.temperature_2m_max
      )
    ) {
      throw new Error(
        `Invalid weather data for ${city.name}.`
      );
    }

    return data.daily.time
      .map((date, index) => ({
        id: `${city.name}-${date}`,
        date,
        category: city.name,
        value:
          data.daily.temperature_2m_max[index]
      }))
      .filter((record) =>
        Number.isFinite(record.value)
      );
  });

  const results = await Promise.all(requests);

  return {
    name: "Open-Meteo — Daily Maximum Temperature (°C)",
    records: normalizeDataset(results.flat())
  };
}

