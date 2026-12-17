import { ApiError } from '../middleware/apiErrors.js'

export const MOVIE_STATUSES = ['PLANNED', 'WATCHING', 'WATCHED']

// This is the provisional fixed genre list until the proposal supplies its exact values.
export const MOVIE_GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Biography',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Music',
  'Mystery',
  'Romance',
  'Science Fiction',
  'Sport',
  'Thriller',
  'War',
  'Western',
]

const clientFields = new Set(['id', 'addedDate'])
const writableFields = new Set([
  'title',
  'releaseYear',
  'genre',
  'duration',
  'director',
  'description',
  'posterUrl',
  'status',
  'rating',
  'review',
  'isFavorite',
  'watchedDate',
])

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

function validatePayload(payload, { partial }) {
  if (!isObject(payload)) {
    throw new ApiError(400, 'Movie data must be a JSON object.', {
      code: 'VALIDATION_ERROR',
      details: [{ field: 'body', message: 'must be a JSON object' }],
    })
  }

  const errors = []
  const result = {}
  const fields = Object.keys(payload)
  const addError = (field, message) => errors.push({ field, message })

  for (const field of fields) {
    if (clientFields.has(field)) {
      addError(field, 'is set by the server and cannot be provided')
    } else if (!writableFields.has(field)) {
      addError(field, 'is not a supported movie field')
    }
  }

  const requiredFields = partial ? [] : ['title', 'releaseYear', 'genre', 'status']
  for (const field of requiredFields) {
    if (!Object.hasOwn(payload, field)) addError(field, 'is required')
  }

  if (partial && fields.length === 0) addError('body', 'must contain at least one field to update')

  if (Object.hasOwn(payload, 'title')) {
    if (typeof payload.title !== 'string' || payload.title.trim() === '') {
      addError('title', 'must not be blank')
    } else {
      result.title = payload.title.trim()
    }
  }

  if (Object.hasOwn(payload, 'releaseYear')) {
    const latestYear = new Date().getFullYear() + 10
    if (!Number.isInteger(payload.releaseYear) || payload.releaseYear < 1888 || payload.releaseYear > latestYear) {
      addError('releaseYear', `must be an integer from 1888 to ${latestYear}`)
    } else {
      result.releaseYear = payload.releaseYear
    }
  }

  if (Object.hasOwn(payload, 'genre')) {
    if (typeof payload.genre !== 'string' || !MOVIE_GENRES.includes(payload.genre)) {
      addError('genre', `must be one of: ${MOVIE_GENRES.join(', ')}`)
    } else {
      result.genre = payload.genre
    }
  }

  if (Object.hasOwn(payload, 'duration')) {
    if (payload.duration !== null && (!Number.isInteger(payload.duration) || payload.duration <= 0)) {
      addError('duration', 'must be a positive integer or null')
    } else {
      result.duration = payload.duration
    }
  }

  for (const field of ['director', 'description', 'review']) {
    if (!Object.hasOwn(payload, field)) continue
    if (payload[field] !== null && typeof payload[field] !== 'string') {
      addError(field, 'must be text or null')
    } else {
      result[field] = payload[field]
    }
  }

  if (Object.hasOwn(payload, 'posterUrl')) {
    if (payload.posterUrl === null) {
      result.posterUrl = null
    } else if (typeof payload.posterUrl !== 'string') {
      addError('posterUrl', 'must be an http or https URL, or null')
    } else {
      try {
        const url = new URL(payload.posterUrl)
        if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
          throw new Error('invalid scheme or hostname')
        }
        result.posterUrl = payload.posterUrl
      } catch {
        addError('posterUrl', 'must be a valid http or https URL, or null')
      }
    }
  }

  if (Object.hasOwn(payload, 'status')) {
    if (!MOVIE_STATUSES.includes(payload.status)) {
      addError('status', `must be one of: ${MOVIE_STATUSES.join(', ')}`)
    } else {
      result.status = payload.status
    }
  }

  if (Object.hasOwn(payload, 'rating')) {
    if (payload.rating !== null && (!Number.isInteger(payload.rating) || payload.rating < 1 || payload.rating > 10)) {
      addError('rating', 'must be an integer from 1 to 10, or null')
    } else {
      result.rating = payload.rating
    }
  }

  if (Object.hasOwn(payload, 'isFavorite')) {
    if (typeof payload.isFavorite !== 'boolean') {
      addError('isFavorite', 'must be a boolean')
    } else {
      result.isFavorite = payload.isFavorite
    }
  } else if (!partial) {
    result.isFavorite = false
  }

  if (Object.hasOwn(payload, 'watchedDate')) {
    if (payload.watchedDate === null || payload.watchedDate === '') {
      result.watchedDate = null
    } else if (!isCalendarDate(payload.watchedDate)) {
      addError('watchedDate', 'must be a real date in YYYY-MM-DD format, or null')
    } else {
      result.watchedDate = payload.watchedDate
    }
  }

  if (errors.length) {
    throw new ApiError(400, 'Movie data is invalid.', {
      code: 'VALIDATION_ERROR',
      details: errors,
    })
  }

  return result
}

export function validateNewMovie(payload) {
  return validatePayload(payload, { partial: false })
}

export function validateMovieChanges(payload) {
  return validatePayload(payload, { partial: true })
}
