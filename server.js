const express = require("express");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");
const fs = require("fs");
const path = require("path");
const swaggerUi = require("swagger-ui-express");
const YAML = require("yaml");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data", "stations.json");
const OPENAPI_FILE = path.join(__dirname, "openapi.yaml");

app.use(cors());
app.use(express.json());

const openApiDocument = YAML.parse(fs.readFileSync(OPENAPI_FILE, "utf8"));
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument, {
  customSiteTitle: "Easy EV Course API Docs",
}));
app.get("/openapi.yaml", (_req, res) => {
  res.type("text/yaml").send(fs.readFileSync(OPENAPI_FILE, "utf8"));
});
app.get("/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});

function loadStations() {
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function saveStations(stations) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(stations, null, 2));
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function validateStationBody(body, { partial = false } = {}) {
  const required = [
    "name",
    "address",
    "latitude",
    "longitude",
    "pricePerKwh",
    "chargerType",
  ];
  const errors = [];

  for (const key of required) {
    if (!partial && (body[key] === undefined || body[key] === null || body[key] === "")) {
      errors.push(`${key} is required`);
    }
  }

  if (body.latitude !== undefined && typeof body.latitude !== "number") {
    errors.push("latitude must be a number");
  }
  if (body.longitude !== undefined && typeof body.longitude !== "number") {
    errors.push("longitude must be a number");
  }
  if (body.pricePerKwh !== undefined && typeof body.pricePerKwh !== "number") {
    errors.push("pricePerKwh must be a number");
  }
  if (body.powerKw !== undefined && typeof body.powerKw !== "number") {
    errors.push("powerKw must be a number");
  }
  if (body.available !== undefined && typeof body.available !== "boolean") {
    errors.push("available must be a boolean");
  }

  return errors;
}

app.get("/", (_req, res) => {
  res.json({
    name: "Easy EV Course API",
    version: "1.0.0",
    docs: "/docs",
    openapi: "/openapi.yaml",
    endpoints: {
      "GET /stations": "List stations. Optional query: latitude, longitude, distance (km)",
      "GET /stations/:id": "Get one station",
      "POST /stations": "Create station",
      "PUT /stations/:id": "Replace station",
      "PATCH /stations/:id": "Update station fields",
      "DELETE /stations/:id": "Delete station",
    },
  });
});

// GET /stations?latitude=&longitude=&distance=
app.get("/stations", (req, res) => {
  let stations = loadStations();
  const { latitude, longitude, distance } = req.query;

  if (latitude !== undefined || longitude !== undefined || distance !== undefined) {
    const lat = Number(latitude);
    const lng = Number(longitude);
    const dist = Number(distance);

    if ([lat, lng, dist].some((n) => Number.isNaN(n))) {
      return res.status(400).json({
        error: "Bad Request",
        message: "latitude, longitude, and distance must be valid numbers",
      });
    }

    stations = stations
      .map((s) => ({
        ...s,
        distanceKm: Number(haversineKm(lat, lng, s.latitude, s.longitude).toFixed(2)),
      }))
      .filter((s) => s.distanceKm <= dist)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  res.json(stations);
});

// GET /stations/:id
app.get("/stations/:id", (req, res) => {
  const stations = loadStations();
  const station = stations.find((s) => s.id === req.params.id);

  if (!station) {
    return res.status(404).json({
      error: "Not Found",
      message: `Station with id "${req.params.id}" not found`,
    });
  }

  res.json(station);
});

// POST /stations
app.post("/stations", (req, res) => {
  const errors = validateStationBody(req.body);
  if (errors.length) {
    return res.status(400).json({ error: "Bad Request", message: errors.join("; ") });
  }

  const stations = loadStations();
  const station = {
    id: uuidv4(),
    name: req.body.name,
    address: req.body.address,
    latitude: req.body.latitude,
    longitude: req.body.longitude,
    pricePerKwh: req.body.pricePerKwh,
    chargerType: req.body.chargerType,
    powerKw: req.body.powerKw ?? -1,
    available: req.body.available ?? true,
  };

  stations.push(station);
  saveStations(stations);
  res.status(201).json(station);
});

// PUT /stations/:id  (full replace)
app.put("/stations/:id", (req, res) => {
  const errors = validateStationBody(req.body);
  if (errors.length) {
    return res.status(400).json({ error: "Bad Request", message: errors.join("; ") });
  }

  const stations = loadStations();
  const index = stations.findIndex((s) => s.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({
      error: "Not Found",
      message: `Station with id "${req.params.id}" not found`,
    });
  }

  const station = {
    id: req.params.id,
    name: req.body.name,
    address: req.body.address,
    latitude: req.body.latitude,
    longitude: req.body.longitude,
    pricePerKwh: req.body.pricePerKwh,
    chargerType: req.body.chargerType,
    powerKw: req.body.powerKw ?? -1,
    available: req.body.available ?? true,
  };

  stations[index] = station;
  saveStations(stations);
  res.json(station);
});

// PATCH /stations/:id  (partial update)
app.patch("/stations/:id", (req, res) => {
  const errors = validateStationBody(req.body, { partial: true });
  if (errors.length) {
    return res.status(400).json({ error: "Bad Request", message: errors.join("; ") });
  }

  const stations = loadStations();
  const index = stations.findIndex((s) => s.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({
      error: "Not Found",
      message: `Station with id "${req.params.id}" not found`,
    });
  }

  stations[index] = { ...stations[index], ...req.body, id: req.params.id };
  saveStations(stations);
  res.json(stations[index]);
});

// DELETE /stations/:id
app.delete("/stations/:id", (req, res) => {
  const stations = loadStations();
  const index = stations.findIndex((s) => s.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({
      error: "Not Found",
      message: `Station with id "${req.params.id}" not found`,
    });
  }

  const [removed] = stations.splice(index, 1);
  saveStations(stations);
  res.json({ message: "Deleted", station: removed });
});

// Catch-all for unknown routes (helps teach 404)
app.use((_req, res) => {
  res.status(404).json({
    error: "Not Found",
    message: "Unknown endpoint. Open GET / for the list of routes.",
  });
});

app.listen(PORT, () => {
  console.log(`Easy EV Course API running on http://localhost:${PORT}`);
});
