import { randomUUID } from 'node:crypto'
import { ApiError } from '../middleware/apiErrors.js'
import { readMovies, updateMovies } from '../storage/moviesStore.js'
import { filterMovies, parseMovieFilters } from '../services/movieService.js'
import { validateMovieChanges, validateNewMovie } from '../validators/movieValidator.js'

function todayDate() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function findMovie(movies, id) {
  const movie = movies.find((item) => item.id === id)
  if (!movie) throw new ApiError(404, `Movie "${id}" was not found.`, { code: 'MOVIE_NOT_FOUND' })
  return movie
}

export async function listMovies(request, response) {
  const filters = parseMovieFilters(request.query)
  const movies = await readMovies()
  response.json(filterMovies(movies, filters))
}

export async function getMovie(request, response) {
  const movies = await readMovies()
  response.json(findMovie(movies, request.params.id))
}

export async function createMovie(request, response) {
  const movieData = validateNewMovie(request.body)
  const watchedDate = movieData.status === 'WATCHED'
    ? movieData.watchedDate ?? todayDate()
    : null
  const movie = {
    ...movieData,
    id: randomUUID(),
    addedDate: new Date().toISOString(),
    watchedDate,
  }

  await updateMovies((movies) => [...movies, movie])
  response.status(201).json(movie)
}

export async function updateMovie(request, response) {
  const changes = validateMovieChanges(request.body)
  let updatedMovie

  await updateMovies((movies) => {
    const existingMovie = findMovie(movies, request.params.id)
    const nextMovie = { ...existingMovie, ...changes }
    const becameWatched = Object.hasOwn(changes, 'status')
      && changes.status === 'WATCHED'
      && existingMovie.status !== 'WATCHED'

    if (nextMovie.status !== 'WATCHED') {
      nextMovie.watchedDate = null
    } else if (becameWatched && !Object.hasOwn(changes, 'watchedDate')) {
      nextMovie.watchedDate = todayDate()
    }

    updatedMovie = nextMovie
    return movies.map((movie) => movie.id === request.params.id ? nextMovie : movie)
  })

  response.json(updatedMovie)
}

export async function deleteMovie(request, response) {
  await updateMovies((movies) => {
    findMovie(movies, request.params.id)
    return movies.filter((movie) => movie.id !== request.params.id)
  })
  response.status(204).end()
}
