# Aplicació Movies (MVC)

## Posada en marxa

```bash
# 1. Instal·lar dependències
npm install

# 2. Arrancar MongoDB amb Docker
docker run -d -p 27017:27017 --name mongo -v mongo-data:/data/db mongo

# 3. Configurar .env
cp .env.example .env

# 4. Arrancar el servidor
node app.js
```

- Web: http://localhost:3000/movies
- API JSON: http://localhost:3000/api/movies

## Estructura del projecte

- **`app.js`**: configuració general. Carrega les variables d'entorn, configura Nunjucks i els middlewares, connecta amb MongoDB, registra les rutes (`/api/movies` i `/movies`) i gestiona els errors 404 i la resta d'errors.
- **`models/`**: definició de les dades. Conté l'esquema de Mongoose de `Movie` amb els camps i les validacions.
- **`controllers/`**: lògica de l'aplicació. Cada funció implementa una operació (llistar, consultar, crear, modificar, eliminar) accedint al model, i respon amb JSON (API) o renderitzant una vista (web).
- **`routes/`**: definició de les rutes. Només associa cada URL i mètode HTTP amb la funció del controlador corresponent; no fa consultes a MongoDB.
  - `movies-api.js`: API JSON (`/api/movies`).
  - `movies-web.js`: pàgines HTML (`/movies`).
- **`views/`**: plantilles Nunjucks que generen l'HTML. `base.njk` és l'esquelet comú, `error.njk` la pàgina d'error i `movies/` conté el llistat, el detall i el formulari. Reben les dades del controlador.
- **`public/`**: fitxers estàtics servits directament al navegador (per exemple, `css/app.css`).
