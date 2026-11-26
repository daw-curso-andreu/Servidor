require("dotenv").config();

const path = require("node:path");
const express = require("express");
const mongoose = require("mongoose");
const nunjucks = require("nunjucks");
const cors = require("cors");

const moviesApiRouter = require("./routes/movies-api");
const moviesWebRouter = require("./routes/movies-web");

const app = express();
const uri = process.env.MONGODB_URI?.trim();
const PORT = Number(process.env.PORT || 3000);

if (!uri) {
  console.error("Falta MONGODB_URI: crea .env a partir de .env.example");
  process.exit(1);
}

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error("PORT ha de ser un enter entre 1 i 65535");
  process.exit(1);
}

// Nunjucks amb autoescape per evitar injecció de HTML a les vistes.
nunjucks.configure(path.join(__dirname, "views"), {
  autoescape: true,
  express: app,
});
app.set("view engine", "njk");

// CORS
app.use(cors({ origin: "http://localhost:8080" }));

// Cossos JSON (API) i formularis HTML
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => res.redirect("/movies"));
app.use("/api/movies", moviesApiRouter);
app.use("/movies", moviesWebRouter);

// 404: JSON per a l'API i vista d'error per a la web.
app.use((req, res) => {
  if (req.originalUrl.startsWith("/api/")) {
    return res.status(404).json({ error: "Ruta no trobada" });
  }
  return res.status(404).render("error", {
    title: "Pàgina no trobada",
    message: "La ruta que busques no existeix.",
  });
});

// Gestor final d'errors (quatre paràmetres).
app.use((error, req, res, next) => {
  let status = 500;
  let message = "Error intern del servidor";

  if (error.type === "entity.parse.failed") {
    status = 400;
    message = "El cos de la petició no és un JSON vàlid";
  } else if (error.type === "entity.too.large") {
    status = 413;
    message = "El cos de la petició és massa gran";
  } else if (error.name === "ValidationError") {
    status = 400;
    message = Object.values(error.errors)
      .map((detail) => detail.message)
      .join(". ");
  } else if (error.name === "CastError") {
    status = 400;
    message = "Dada o identificador no vàlid";
  } else {
    console.error(error);
  }

  if (req.originalUrl.startsWith("/api/")) {
    return res.status(status).json({ error: message });
  }
  return res.status(status).render("error", { title: "Error", message });
});

async function iniciar() {
  try {
    await mongoose.connect(uri);
    const server = app.listen(PORT, () => {
      console.log(`Servidor en http://localhost:${PORT}`);
    });
    server.on("error", (error) => {
      console.error("No s'ha pogut iniciar el servidor:", error.message);
      mongoose.disconnect().finally(() => process.exit(1));
    });
  } catch (error) {
    console.error("No s'ha pogut connectar a MongoDB:", error.message);
    process.exit(1);
  }
}

iniciar();
