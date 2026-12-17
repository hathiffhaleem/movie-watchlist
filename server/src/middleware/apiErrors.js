export class ApiError extends Error {
  constructor(statusCode, message, { code = 'REQUEST_ERROR', details, cause } = {}) {
    super(message, { cause })
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export function notFoundHandler(_request, _response, next) {
  next(new ApiError(404, 'The requested resource was not found.', { code: 'NOT_FOUND' }))
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) return next(error)

  const isInvalidJson = error.type === 'entity.parse.failed'
  const isCorruptedStorage = error.code === 'MOVIES_FILE_CORRUPTED'
  const isApiError = error instanceof ApiError
  const statusCode = isInvalidJson ? 400 : isCorruptedStorage ? 500 : isApiError ? error.statusCode : 500
  const errorBody = {
    code: isInvalidJson
      ? 'INVALID_JSON'
      : isCorruptedStorage
        ? 'STORAGE_CORRUPTED'
        : isApiError
          ? error.code
          : 'INTERNAL_SERVER_ERROR',
    message: isInvalidJson
      ? 'Request body must contain valid JSON.'
      : isCorruptedStorage
        ? 'Movie storage is corrupted and was not changed.'
        : isApiError
          ? error.message
          : 'An unexpected server error occurred.',
  }

  if (isApiError && error.details?.length) errorBody.details = error.details

  response.status(statusCode).json({ error: errorBody })
}
