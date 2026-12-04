
/* =========================================
   NEXUS — Canvas Visualization Engine
   ========================================= */

import {
  formatNumber,
  formatDate,
  escapeHTML
} from "./utils.js";

import {
  aggregateByDate,
  analyzeCategories
} from "./analytics.js";


// Chart color palette
const PALETTE = [
  "#38bdf8",
  "#2dd4bf",
  "#a78bfa",
  "#fbbf24",
  "#fb7185",
  "#60a5fa",
  "#34d399",
  "#f97316",
  "#818cf8",
  "#e879f9"
];


// Read current theme colors
function getThemeColors() {
  const styles = getComputedStyle(
    document.documentElement
  );

  return {
    text: styles.getPropertyValue("--text").trim(),
    muted: styles.getPropertyValue("--muted").trim(),
    accent: styles.getPropertyValue("--accent").trim(),
    border: styles.getPropertyValue("--border").trim(),
    surface: styles.getPropertyValue("--surface").trim()
  };
}


// Prepare high-resolution canvas
function prepareCanvas(canvas) {
  if (!canvas) return null;

  const bounds = canvas.getBoundingClientRect();

  const width = bounds.width;
  const height = bounds.height;

  if (width <= 0 || height <= 0) {
    return null;
  }

  const ratio = Math.min(
    window.devicePixelRatio || 1,
    2
  );

  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);

  const context = canvas.getContext("2d");

  if (!context) return null;

  context.setTransform(
    ratio, 0, 0, ratio, 0, 0
  );

  context.clearRect(0, 0, width, height);

  return {
    context,
    width,
    height,
    colors: getThemeColors()
  };
}


// Empty chart placeholder
function drawEmptyChart(
  context,
  width,
  height,
  colors
) {
  context.fillStyle = colors.muted;
  context.font = "13px Segoe UI, Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";

  context.fillText(
    "No data available",
    width / 2,
    height / 2
  );
}


// Calculate chart scale
function calculateScale(values) {
  let min = values.reduce(
    (result, value) => Math.min(result, value),
    0
  );

  let max = values.reduce(
    (result, value) => Math.max(result, value),
    0
  );

  if (min === max) {
    max = min + 1;
  }

  const range = max - min;
  const roughStep = range / 4;

  const magnitude = Math.pow(
    10,
    Math.floor(Math.log10(roughStep))
  );

  const normalized = roughStep / magnitude;

  let step;

  if (normalized <= 1) {
    step = magnitude;
  } else if (normalized <= 2) {
    step = 2 * magnitude;
  } else if (normalized <= 5) {
    step = 5 * magnitude;
  } else {
    step = 10 * magnitude;
  }

  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;

  return {
    min,
    max,
    step
  };
}


// Compact number formatting
function compactNumber(value) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2
  }).format(value);
}


// Draw activity line chart
export function drawActivityChart(
  canvas,
  records,
  useAverage = false
) {
  const prepared = prepareCanvas(canvas);

  if (!prepared) return;

  const {
    context: ctx,
    width,
    height,
    colors
  } = prepared;

  const data = aggregateByDate(records).map(
    (item) => ({
      ...item,
      value: useAverage
        ? item.average
        : item.value
    })
  );

  if (!data.length) {
    drawEmptyChart(
      ctx, width, height, colors
    );

    canvas.setAttribute(
      "aria-label",
      "Data activity chart: no data available."
    );

    return;
  }

  const values = data.map(
    (item) => item.value
  );

  const scale = calculateScale(values);

  const padding = {
    top: 20,
    right: 20,
    bottom: 36,
    left: 58
  };

  const chartWidth = Math.max(
    1,
    width - padding.left - padding.right
  );

  const chartHeight = Math.max(
    1,
    height - padding.top - padding.bottom
  );

  const bottom = padding.top + chartHeight;

  const getX = (index) =>
    data.length === 1
      ? padding.left + chartWidth / 2
      : padding.left +
        (index / (data.length - 1)) * chartWidth;

  const getY = (value) =>
    bottom -
    (
      (value - scale.min) /
      (scale.max - scale.min)
    ) * chartHeight;


  // Horizontal grid lines
  ctx.font = "11px Segoe UI, Arial";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 1;

  const ticks = Math.round(
    (scale.max - scale.min) / scale.step
  );

  for (let i = 0; i <= ticks; i++) {
    const value = scale.min + i * scale.step;
    const y = getY(value);

    ctx.beginPath();
    ctx.strokeStyle = colors.border;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    ctx.fillStyle = colors.muted;

    const axisLabel = useAverage
      ? `${compactNumber(value)} °C`
      : compactNumber(value);

    ctx.fillText(
      axisLabel,
      padding.left - 10,
      y
    );
  }


  // Chart area gradient
  const gradient = ctx.createLinearGradient(
    0,
    padding.top,
    0,
    bottom
  );

  gradient.addColorStop(
    0,
    "rgba(56, 189, 248, 0.25)"
  );

  gradient.addColorStop(
    1,
    "rgba(56, 189, 248, 0.01)"
  );

  ctx.beginPath();

  ctx.moveTo(getX(0), bottom);

  data.forEach((item, index) => {
    ctx.lineTo(
      getX(index),
      getY(item.value)
    );
  });

  ctx.lineTo(
    getX(data.length - 1),
    bottom
  );

  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();


  // Main activity line
  ctx.beginPath();
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  data.forEach((item, index) => {
    const x = getX(index);
    const y = getY(item.value);

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.stroke();


  // Data points
  if (data.length <= 60) {
    data.forEach((item, index) => {
      ctx.beginPath();

      ctx.arc(
        getX(index),
        getY(item.value),
        3.5,
        0,
        Math.PI * 2
      );

      ctx.fillStyle = colors.accent;
      ctx.fill();

      ctx.strokeStyle = colors.surface;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  }


  // Date labels
  ctx.fillStyle = colors.muted;
  ctx.font = "10px Segoe UI, Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  const labelCount = Math.max(
    2,
    Math.floor(chartWidth / 90)
  );

  const interval = Math.max(
    1,
    Math.ceil(data.length / labelCount)
  );

  data.forEach((item, index) => {
    if (index % interval !== 0) return;

    const label = new Intl.DateTimeFormat(
      "en-US",
      {
        month: "short",
        day: "numeric",
        timeZone: "UTC"
      }
    ).format(new Date(item.date));

    ctx.fillText(
      label,
      getX(index),
      bottom + 12
    );
  });


  // Accessible chart description
  const total = values.reduce(
    (result, value) => result + value,
    0
  );

  const average = total / values.length;

  const startDate = formatDate(data[0].date);

  const endDate = formatDate(
    data[data.length - 1].date
  );

  const description = useAverage
    ? `Daily maximum temperatures averaged across available cities, from ${startDate} to ${endDate}. Mean of daily averages: ${formatNumber(average, 2)} °C.`
    : `Activity chart from ${startDate} to ${endDate}. Total value: ${formatNumber(total, 2)}.`;

  canvas.setAttribute(
    "aria-label",
    description
  );
}


// Draw category doughnut chart
export function drawDistributionChart(
  canvas,
  records,
  legendElement
) {
  const prepared = prepareCanvas(canvas);

  if (!prepared) return;

  const {
    context: ctx,
    width,
    height,
    colors
  } = prepared;

  const categories = analyzeCategories(records);

  if (!categories.length) {
    drawEmptyChart(
      ctx, width, height, colors
    );

    if (legendElement) {
      legendElement.innerHTML = "";
    }

    canvas.setAttribute(
      "aria-label",
      "Distribution chart: no data available."
    );

    return;
  }


  // Group smaller categories into Other
  const visibleCategories = categories.slice(0, 9);

  if (categories.length > 9) {
    const remaining = categories.slice(9);

    const otherCount = remaining.reduce(
      (total, item) => total + item.count,
      0
    );

    visibleCategories.push({
      category: "Other categories",
      count: otherCount,
      percentage:
        (otherCount / records.length) * 100
    });
  }

  const centerX = width / 2;
  const centerY = height / 2;

  const radius = Math.min(
    width,
    height
  ) * 0.35;

  const thickness = radius * 0.30;

  let startAngle = -Math.PI / 2;


  // Draw category segments
  visibleCategories.forEach((item, index) => {
    const angle =
      (item.count / records.length) *
      Math.PI * 2;

    const endAngle = startAngle + angle;

    const gap = Math.min(
      0.035,
      angle * 0.12
    );

    ctx.beginPath();

    ctx.arc(
      centerX,
      centerY,
      radius,
      startAngle + gap,
      endAngle - gap
    );

    ctx.strokeStyle =
      PALETTE[index % PALETTE.length];

    ctx.lineWidth = thickness;
    ctx.lineCap = "butt";

    ctx.stroke();

    startAngle = endAngle;
  });


  // Center label
  ctx.fillStyle = colors.text;

  ctx.font = `700 ${
    Math.min(28, radius * 0.42)
  }px Segoe UI, Arial`;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillText(
    formatNumber(records.length),
    centerX,
    centerY - 8
  );

  ctx.fillStyle = colors.muted;
  ctx.font = "11px Segoe UI, Arial";

  ctx.fillText(
    "Total records",
    centerX,
    centerY + 18
  );


  // Generate dynamic legend
  if (legendElement) {
    legendElement.innerHTML =
      visibleCategories.map((item, index) => `
        <span class="legend-item">
          <span
            class="legend-color"
            style="background:${
              PALETTE[index % PALETTE.length]
            }"
            aria-hidden="true">
          </span>

          <span>
            ${escapeHTML(item.category)}
            (${formatNumber(item.percentage, 1)}%)
          </span>
        </span>
      `).join("");
  }


  // Accessible chart description
  const description = visibleCategories.map(
    (item) =>
      `${item.category}: ${item.count} records`
  ).join(", ");

  canvas.setAttribute(
    "aria-label",
    `Category distribution. ${description}.`
  );
}


// Render dashboard charts
export function renderCharts(
  records,
  activityRecords = records,
  useAverage = false
) {
  const activityCanvas =
    document.getElementById("activity-chart");

  const distributionCanvas =
    document.getElementById("distribution-chart");

  const legend =
    document.getElementById("chart-legend");

  drawActivityChart(
    activityCanvas,
    activityRecords,
    useAverage
  );

  drawDistributionChart(
    distributionCanvas,
    records,
    legend
  );
}


// Responsive chart observer
export function observeCharts(callback) {
  const containers = document.querySelectorAll(
    ".chart-container"
  );

  let frameId;

  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frameId);

    frameId = requestAnimationFrame(() => {
      callback();
    });
  });

  containers.forEach((container) => {
    observer.observe(container);
  });

  return () => {
    cancelAnimationFrame(frameId);
    observer.disconnect();
  };
}
