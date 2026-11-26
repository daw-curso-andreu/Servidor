const mongoose = require("mongoose");
const Movie = require("../models/movie");

const campsPermesos = [
  "title",
  "year",
  "director",
  "duration",
  "genre",
  "rate",
  "poster",
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Llista blanca: només passem al model els camps permesos de req.body.
function movieData(body) {
  if (!isPlainObject(body)) return null;

  const data = {};
  for (const camp of campsPermesos) {
    if (!Object.hasOwn(body, camp)) continue;
    // Els formularis HTML envien "" en els camps opcionals buits.
    if (body[camp] === "" && (camp === "rate" || camp === "poster")) continue;
    data[camp] = body[camp];
  }

  // Als formularis el gènere arriba com un text separat per comes.
  if (typeof data.genre === "string") {
    data.genre = data.genre
      .split(",")
      .map((genre) => genre.trim())
      .filter(Boolean);
  }

  return data;
}

function validationErrors(error) {
  // Només exposem a la vista els missatges d'un ValidationError de Mongoose.
  if (error.name !== "ValidationError") return null;

  return Object.fromEntries(
    Object.entries(error.errors).map(([field, detail]) => [
      field,
      detail.message,
    ]),
  );
}

async function listMovies(genre) {
  const filter = {};
  // El filtre només es construeix a partir d'un text, mai amb req.query directe.
  if (typeof genre === "string" && genre.trim() !== "") {
    const escapedGenre = genre.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.genre = new RegExp(`^${escapedGenre}$`, "i");
  }
  return Movie.find(filter).sort({ title: 1 });
}

// ---------- API JSON ----------

exports.listApi = async (req, res) => {
  const { genre } = req.query;
  if (
    genre !== undefined &&
    (typeof genre !== "string" || genre.trim() === "")
  ) {
    return res.status(400).json({ error: "genre ha de ser un text no buit" });
  }
  return res.json(await listMovies(genre));
};

exports.listByRateApi = async (req, res) => {
  return res.json(await Movie.find().sort({ rate: -1 }));
};

exports.listByYearsApi = async (req, res) => {
  const startYear = Number(req.params.startYear);
  const endYear = Number(req.params.endYear);

  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(endYear) ||
    startYear > endYear
  ) {
    return res.status(400).json({ error: "Interval d'anys no vàlid" });
  }

  const movies = await Movie.find({
    year: { $gte: startYear, $lte: endYear },
  }).sort({ year: 1 });
  return res.json(movies);
};

exports.showApi = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: "Identificador no vàlid" });
  }
  const movie = await Movie.findById(req.params.id);
  if (!movie) return res.status(404).json({ error: "Pel·lícula no trobada" });
  return res.json(movie);
};

exports.createApi = async (req, res) => {
  const data = movieData(req.body);
  if (!data) {
    return res.status(400).json({ error: "El cos ha de ser un objecte JSON" });
  }
  // Si no valida, Mongoose llança ValidationError i el gestor d'errors respon 400.
  const movie = await Movie.create(data);
  return res
    .status(201)
    .location(`/api/movies/${movie._id}`)
    .json(movie);
};

exports.updateApi = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: "Identificador no vàlid" });
  }

  const update = movieData(req.body);
  if (!update) {
    return res.status(400).json({ error: "El cos ha de ser un objecte JSON" });
  }
  if (Object.keys(update).length === 0) {
    return res.status(400).json({ error: "No hi ha camps per actualitzar" });
  }

  const movie = await Movie.findByIdAndUpdate(req.params.id, update, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!movie) return res.status(404).json({ error: "Pel·lícula no trobada" });
  return res.json(movie);
};

exports.removeApi = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: "Identificador no vàlid" });
  }
  const movie = await Movie.findByIdAndDelete(req.params.id);
  if (!movie) return res.status(404).json({ error: "Pel·lícula no trobada" });
  return res.status(204).end();
};

// ---------- Vistes HTML ----------

function notFoundWeb(res) {
  return res.status(404).render("error", {
    title: "Pel·lícula no trobada",
    message: "No existeix cap pel·lícula amb eixe identificador.",
  });
}

exports.listWeb = async (req, res) => {
  const genre = typeof req.query.genre === "string" ? req.query.genre : "";
  const movies = await listMovies(genre);
  return res.render("movies/list", { movies, genre });
};

exports.showWeb = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return notFoundWeb(res);
  const movie = await Movie.findById(req.params.id);
  if (!movie) return notFoundWeb(res);
  return res.render("movies/show", { movie });
};

exports.newWeb = (req, res) => {
  return res.render("movies/form", {
    movie: {},
    errors: {},
    action: "/movies",
  });
};

exports.createWeb = async (req, res, next) => {
  const movie = movieData(req.body);

  if (!movie) {
    return res.status(400).render("movies/form", {
      movie: {},
      errors: { form: "Les dades del formulari no són vàlides." },
      action: "/movies",
    });
  }

  try {
    const createdMovie = await Movie.create(movie);
    return res.redirect(`/movies/${createdMovie._id}`);
  } catch (error) {
    const errors = validationErrors(error);

    if (errors) {
      // La validació es resol ací: no arriba al middleware final d'errors.
      return res.status(400).render("movies/form", {
        movie,
        errors,
        action: "/movies",
      });
    }

    // Un error que no és de validació sí que es delega al gestor final.
    return next(error);
  }
};

exports.editWeb = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return notFoundWeb(res);
  const movie = await Movie.findById(req.params.id);
  if (!movie) return notFoundWeb(res);
  return res.render("movies/form", {
    movie,
    errors: {},
    action: `/movies/${movie._id}`,
  });
};

exports.updateWeb = async (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return notFoundWeb(res);

  const update = movieData(req.body);
  const action = `/movies/${req.params.id}`;

  if (!update) {
    return res.status(400).render("movies/form", {
      movie: { _id: req.params.id },
      errors: { form: "Les dades del formulari no són vàlides." },
      action,
    });
  }

  try {
    const movie = await Movie.findByIdAndUpdate(req.params.id, update, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!movie) return notFoundWeb(res);
    return res.redirect(`/movies/${movie._id}`);
  } catch (error) {
    const errors = validationErrors(error);

    if (errors) {
      return res.status(400).render("movies/form", {
        movie: { ...update, _id: req.params.id },
        errors,
        action,
      });
    }
    return next(error);
  }
};

exports.removeWeb = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return notFoundWeb(res);
  const movie = await Movie.findByIdAndDelete(req.params.id);
  if (!movie) return notFoundWeb(res);
  return res.redirect("/movies");
};
