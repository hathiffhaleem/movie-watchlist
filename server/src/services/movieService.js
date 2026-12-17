import { ApiError } from '../middleware/apiErrors.js'
import { MOVIE_GENRES, MOVIE_STATUSES } from '../validators/movieValidator.js'

const allowedFilters = new Set(['search', 'genre', 'year', 'status', 'minRating', 'favorite'])

function invalidFilter(field, message) {
  return new ApiError(400, 'Movie filters are invalid.', {
    code: 'VALIDATION_ERROR',
    details: [{ field, message }],
  })
}

function getSingleQueryValue(query, field) {
  const value = query[field]
  if (Array.isArray(value) || (value !== undefined && typeof value !== 'string')) {
    throw invalidFilter(field, 'must be provided once as a string')
  }
  return value
}

export function parseMovieFilters(query) {
  for (const field of Object.keys(query)) {
    if (!allowedFilters.has(field)) throw invalidFilter(field, 'is not a supported filter')
  }

  const filters = {}
  const search = getSingleQueryValue(query, 'search')
  if (search !== undefined && search.trim()) filters.search = search.trim().toLowerCase()

  const genre = getSingleQueryValue(query, 'genre')
  if (genre !== undefined) {
    if (!MOVIE_GENRES.includes(genre)) throw invalidFilter('genre', `must be one of: ${MOVIE_GENRES.join(', ')}`)
    filters.genre = genre
  }

  const year = getSingleQueryValue(query, 'year')
  if (year !== undefined) {
    const parsedYear = Number(year)
    const latestYear = new Date().getFullYear() + 10
    if (!/^\d{4}$/.test(year) || !Number.isInteger(parsedYear) || parsedYear < 1888 || parsedYear > latestYear) {
      throw invalidFilter('year', `must be an integer from 1888 to ${latestYear}`)
    }
    filters.year = parsedYear
  }

  const status = getSingleQueryValue(query, 'status')
  if (status !== undefined) {
    if (!MOVIE_STATUSES.includes(status)) {
      throw invalidFilter('status', `must be one of: ${MOVIE_STATUSES.join(', ')}`)
    }
    filters.status = status
  }

  const minRating = getSingleQueryValue(query, 'minRating')
  if (minRating !== undefined) {
    const parsedRating = Number(minRating)
    if (!/^\d+$/.test(minRating) || !Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 10) {
      throw invalidFilter('minRating', 'must be an integer from 1 to 10')
    }
    filters.minRating = parsedRating
  }

  const favorite = getSingleQueryValue(query, 'favorite')
  if (favorite !== undefined) {
    if (!['true', 'false'].includes(favorite.toLowerCase())) {
      throw invalidFilter('favorite', 'must be true or false')
    }
    filters.favorite = favorite.toLowerCase() === 'true'
  }

  return filters
}

export function filterMovies(movies, filters) {
  return movies.filter((movie) => {
    if (filters.search && !movie.title.toLowerCase().includes(filters.search)) return false
    if (filters.genre && movie.genre !== filters.genre) return false
    if (filters.year !== undefined && movie.releaseYear !== filters.year) return false
    if (filters.status && movie.status !== filters.status) return false
    if (filters.minRating !== undefined && !(Number.isInteger(movie.rating) && movie.rating >= filters.minRating)) {
      return false
    }
    if (filters.favorite !== undefined && movie.isFavorite !== filters.favorite) return false
    return true
  })
}
