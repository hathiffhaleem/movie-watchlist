import { randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const defaultFilePath = fileURLToPath(new URL('../../data/movies.json', import.meta.url))
let operationQueue = Promise.resolve()

function getFilePath() {
  return resolve(process.env.MOVIES_FILE_PATH || defaultFilePath)
}

function enqueue(operation) {
  const result = operationQueue.then(operation, operation)

  // Keep the queue usable after a failed operation while returning that failure to its caller.
  operationQueue = result.then(() => undefined, () => undefined)
  return result
}

function corruptedFileError(filePath, cause) {
  const error = new Error(`Movie storage at "${filePath}" is corrupted and was not changed.`, {
    cause,
  })
  error.code = 'MOVIES_FILE_CORRUPTED'
  return error
}

async function writeAtomically(filePath, movies) {
  await mkdir(dirname(filePath), { recursive: true })

  const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`
  let temporaryFile

  try {
    temporaryFile = await open(temporaryPath, 'wx')
    await temporaryFile.writeFile(`${JSON.stringify(movies, null, 2)}\n`, 'utf8')
    await temporaryFile.sync()
    await temporaryFile.close()
    temporaryFile = undefined
    await rename(temporaryPath, filePath)
  } catch (error) {
    await temporaryFile?.close().catch(() => {})
    await rm(temporaryPath, { force: true }).catch(() => {})
    throw error
  }
}

async function readMoviesFromDisk(filePath) {
  let contents

  try {
    contents = await readFile(filePath, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error

    await writeAtomically(filePath, [])
    return []
  }

  let movies
  try {
    movies = JSON.parse(contents)
  } catch (error) {
    throw corruptedFileError(filePath, error)
  }

  if (!Array.isArray(movies)) {
    throw corruptedFileError(filePath, new TypeError('Expected the file to contain a JSON array.'))
  }

  return movies
}

export function readMovies() {
  return enqueue(() => readMoviesFromDisk(getFilePath()))
}

export function saveMovies(movies) {
  return enqueue(async () => {
    if (!Array.isArray(movies)) {
      throw new TypeError('Movie storage must be saved as an array.')
    }

    const filePath = getFilePath()
    // Check the current file first so a normal save can never erase malformed data.
    await readMoviesFromDisk(filePath)
    await writeAtomically(filePath, movies)
    return movies
  })
}

export function updateMovies(update) {
  if (typeof update !== 'function') {
    return Promise.reject(new TypeError('updateMovies requires an update function.'))
  }

  return enqueue(async () => {
    const filePath = getFilePath()
    const currentMovies = await readMoviesFromDisk(filePath)
    const nextMovies = await update(currentMovies)

    if (!Array.isArray(nextMovies)) {
      throw new TypeError('The movie update function must return an array.')
    }

    await writeAtomically(filePath, nextMovies)
    return nextMovies
  })
}
