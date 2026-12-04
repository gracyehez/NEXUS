
/* =========================================
   NEXUS — Local Storage Management
   ========================================= */

const PREFIX = "nexus_";


// Save data
export function saveStorage(key, value) {
  try {
    localStorage.setItem(
      PREFIX + key,
      JSON.stringify(value)
    );

    return true;

  } catch (error) {
    console.error("Storage save error:", error);

    return false;
  }
}


// Retrieve data
export function getStorage(key, fallback = null) {
  try {
    const value = localStorage.getItem(
      PREFIX + key
    );

    return value === null
      ? fallback
      : JSON.parse(value);

  } catch (error) {
    console.error("Storage read error:", error);

    return fallback;
  }
}


// Remove a specific item
export function removeStorage(key) {
  try {
    localStorage.removeItem(PREFIX + key);

    return true;

  } catch (error) {
    console.error("Storage removal error:", error);

    return false;
  }
}


// Clear only NEXUS data
export function clearStorage() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => {
        localStorage.removeItem(key);
      });

    return true;

  } catch (error) {
    console.error("Storage clear error:", error);

    return false;
  }
}


// Theme preferences
export function saveTheme(theme) {
  return saveStorage("theme", theme);
}


export function getTheme() {
  const theme = getStorage("theme", "dark");

  return theme === "light" ? "light" : "dark";
}


// Dataset persistence
export function saveDataset(records, name) {
  return saveStorage("dataset", {
    records,
    name,
    updatedAt: new Date().toISOString()
  });
}


export function getDataset() {
  return getStorage("dataset", null);
}


export function clearDataset() {
  return removeStorage("dataset");
}


// Detection preferences
export function saveThreshold(value) {
  return saveStorage("threshold", value);
}


export function getThreshold() {
  const value = Number(
    getStorage("threshold", 2)
  );

  return Number.isFinite(value)
    ? Math.min(Math.max(value, 1), 5)
    : 2;
}

