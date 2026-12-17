# Movie Watchlist API

A single-user movie watchlist with a React client and an Express JSON API. The server owns movie data and stores it in `server/data/movies.json`.

## Run locally

Use Node.js 22.12 or newer. Open two terminals from the project root.

In the first terminal:

```powershell
cd server
npm install
npm run dev
```

In the second terminal:

```powershell
cd client
npm install
npm run dev
```

Open the client URL printed by Vite (normally `http://localhost:5173`). The API listens on port 3000 by default; set `PORT` to change it. Set `MOVIES_FILE_PATH` to use a different JSON file, such as a temporary file during tests.

Run the API tests from `server/` with `npm test`.

## API

All endpoints return JSON except a successful delete, which returns `204 No Content`.

| Method and route | Purpose |
| --- | --- |
| `GET /api/health` | Health check |
| `GET /api/movies` | List movies; supports filters below |
| `GET /api/movies/:id` | Get one movie |
| `POST /api/movies` | Create a movie; the server assigns `id` and `addedDate` |
| `PUT /api/movies/:id` | Update only the fields sent |
| `DELETE /api/movies/:id` | Delete a movie |
| `GET /api/statistics` | Return calculated collection statistics |

List filters can be combined: `search` (case-insensitive title substring), `genre`, `year`, `status`, `minRating` (1–10), and `favorite` (`true` or `false`). Unsupported or invalid filters return a `400` response.

Movie create requests require `title`, `releaseYear`, `genre`, and `status`. `isFavorite` defaults to `false`. `duration`, `rating`, `director`, `description`, `posterUrl`, `review`, and `watchedDate` are optional. A watched movie gets today's date when it first becomes `WATCHED` and no date is supplied. Its date is cleared when its status changes away from `WATCHED`.

Errors use one response shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Movie data is invalid.",
    "details": [{ "field": "rating", "message": "must be an integer from 1 to 10, or null" }]
  }
}
```

## Statistics

`GET /api/statistics` returns `totalMovies`, `byStatus`, `favoriteCount`, `averageRating`, `genreDistribution`, `watchedPerMonth`, `totalWatchTimeMinutes`, and `watchedMoviesMissingDuration`.

- `averageRating` uses only movies with a rating and is `null` when none are rated.
- `genreDistribution` includes genres present in the collection.
- `watchedPerMonth` includes the current month and previous 11 months, including months with zero watched movies.
- `totalWatchTimeMinutes` sums durations for `WATCHED` movies only. Movies with no positive duration are counted in `watchedMoviesMissingDuration`.

## Storage and validation

The backend serializes each read-modify-write operation, writes to a unique temporary file, then renames it into place. If the JSON is malformed, the API reports a storage error and leaves the file unchanged. The request validator also checks data even when a request comes from the app's own form, because API requests can be sent independently of the frontend.

The proposal PDF was not present during Day 1. The genre list in `server/src/validators/movieValidator.js` is therefore provisional and should be checked against the proposal when it is provided.
