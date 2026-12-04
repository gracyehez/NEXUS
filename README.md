
# NEXUS — JavaScript Intelligence Dashboard

A responsive data intelligence dashboard built entirely with Vanilla JavaScript, featuring statistical analysis, anomaly detection, interactive Canvas visualizations, external API integration, and data management.

## Project Overview

NEXUS transforms raw numerical datasets into actionable statistical insights through a modular, client-side architecture.

The application was developed without frontend frameworks, external charting libraries, or runtime package dependencies.

## Core Features

- Interactive intelligence dashboard
- Dynamic KPI indicators
- Statistical analysis engine
- Z-score anomaly detection
- Category-based statistical analysis
- HTML5 Canvas data visualization
- Historical weather API integration
- CSV and JSON file import
- CSV and JSON report export
- Advanced search and filtering
- Dynamic sorting and pagination
- Responsive desktop and mobile interface
- Dark and light themes
- LocalStorage persistence
- Context-aware data visualization
- Error handling and input validation

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Semantic application structure |
| CSS3 | Responsive interface and visual design |
| JavaScript ES6+ | Application logic |
| Canvas API | Custom data visualization |
| Fetch API | External API integration |
| LocalStorage API | Client-side persistence |
| File API | Local dataset processing |
| Blob API | File export |
| ResizeObserver | Responsive chart rendering |

## Statistical Intelligence

The statistical engine implements:

- Arithmetic mean
- Median
- Population variance
- Standard deviation
- Minimum and maximum values
- Z-score calculation
- Anomaly detection
- Category aggregation
- Temporal aggregation
- Anomaly rate calculation

### Anomaly Detection

The application uses the Z-score method:

    Z = (x - mean) / standard deviation

Users can configure the detection threshold between 1 and 5.

Generic datasets use global statistical analysis, while weather datasets are analyzed independently for each city.

## External API Integration

NEXUS integrates with the Open-Meteo Historical Weather API.

The application retrieves historical daily maximum temperatures for:

- São Paulo
- London
- Tokyo
- New York
- Singapore

Weather analysis includes:

- Historical temperature records
- Maximum recorded temperature
- Mean daily maximum temperature
- City-specific anomaly detection
- Daily temperature aggregation
- Context-aware measurement units

Detected weather anomalies represent statistical deviations within the selected historical period, rather than confirmed climatological extremes.

## Application Architecture

    nexus-dashboard/
    ├── assets/
    │   └── favicon.svg
    ├── CSS/
    │   └── styles.css
    ├── JS/
    │   ├── main.js
    │   ├── analytics.js
    │   ├── api.js
    │   ├── charts.js
    │   ├── storage.js
    │   └── utils.js
    ├── data/
    │   └── sample.json
    ├── favicon.ico
    ├── index.html
    └── README.md

## Modular JavaScript Architecture

| Module | Responsibility |
|---|---|
| main.js | Application state and interface controller |
| analytics.js | Statistical calculations and anomaly detection |
| api.js | API communication and dataset processing |
| charts.js | Custom Canvas visualization engine |
| storage.js | Client-side data persistence |
| utils.js | Reusable utility functions |

## Lighthouse Audit


## Lighthouse Audit

Production environment:
https://gracyehez.github.io/NEXUS/

Final audit results — December 4, 2026:

| Category | Desktop | Mobile |
|---|---:|---:|
| Performance | 100/100 | 100/100 |
| Accessibility | 100/100 | 100/100 |
| Best Practices | 100/100 | 100/100 |
| SEO | 100/100 | 100/100 |
| Agentic Navigation | 2/2 | 2/2 |

The application achieved maximum Lighthouse scores
across all four primary audit categories on both
desktop and mobile devices.

All previously identified favicon-related console
errors were resolved before the final production audit.

## Live Demo

https://gracyehez.github.io/NEXUS/

## Accessibility

- Semantic HTML structure
- Accessible navigation controls
- ARIA attributes
- Dynamic chart descriptions
- Keyboard interaction
- Accessible status notifications
- Responsive interface
- Theme-aware visual components

## Performance Engineering

- Framework-free architecture
- Native browser APIs
- Modular JavaScript
- Efficient Canvas rendering
- Debounced event handling
- Paginated data tables
- Responsive chart rendering
- Client-side data processing

## Security and Reliability

- HTML escaping for dynamic content
- Dataset validation
- Duplicate record detection
- API timeout handling
- Error notifications
- CSV formula injection mitigation
- LocalStorage error handling

## Running Locally

Clone the repository and open the project using a local HTTP server, such as the VS Code Live Server extension.

No dependency installation or build process is required.

An internet connection is required when retrieving external weather data.

## Development Objectives

This project demonstrates practical knowledge of:

- Vanilla JavaScript
- ES6 modules
- Asynchronous programming
- REST API consumption
- Statistical algorithms
- Data visualization
- DOM manipulation
- Application state management
- Responsive web development
- Performance optimization
- Accessibility engineering

## Author

Graciela Yehezkeli

GitHub: https://github.com/gracyehez

## Project Status

Completed development — portfolio project.


