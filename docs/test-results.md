# API Test Results

Run date: 2026-12-17

Command, run from `server/`:

```text
npm test
```

Actual result:

```text
RUN  v5.1.2

Test Files  1 passed (1)
Tests       22 passed (22)
Duration    4.84s
```

The suite uses a temporary JSON file selected through `MOVIES_FILE_PATH`. It covers:

- CRUD, generated IDs and dates, partial updates, missing records, watched-date transitions, and 25 simultaneous create requests.
- Required and optional field validation, invalid status/rating/genre/year/date/URL values, and consistent `400`, `404`, and storage `500` responses.
- Case-insensitive title search, combined filters, and invalid query parameters.
- Statistics against hand-counted sample movies, including status counts, favorite count, rated-only average, genre distribution, the rolling 12-month list, watch time, and missing durations.
- Empty-file statistics and preservation of malformed JSON.

The test run completed with no failed tests.
