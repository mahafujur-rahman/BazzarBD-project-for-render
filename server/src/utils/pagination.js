export function parsePagination(query = {}, options = {}) {
  const defaultPage = options.defaultPage || 1
  const defaultLimit = options.defaultLimit || 10
  const maxLimit = options.maxLimit || 100

  const requestedPage = Number(query.page)
  const requestedLimit = Number(query.limit)
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : defaultPage
  const limit =
    Number.isInteger(requestedLimit) &&
    requestedLimit > 0 &&
    requestedLimit <= maxLimit
      ? requestedLimit
      : defaultLimit

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  }
}

export function buildPagination({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  }
}
