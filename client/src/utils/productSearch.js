function normalizeSearch(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

function levenshteinDistance(left, right) {
  const rows = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let previous = rows[0]
    rows[0] = leftIndex
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const current = rows[rightIndex]
      rows[rightIndex] = Math.min(
        rows[rightIndex] + 1,
        rows[rightIndex - 1] + 1,
        previous + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      )
      previous = current
    }
  }
  return rows[right.length]
}

export function getProductSearchSuggestions(query, products = [], limit = 6) {
  const normalizedQuery = normalizeSearch(query)
  if (!normalizedQuery) return []

  return products
    .map((product) => {
      const searchable = [
        product.name,
        product.slug,
        product.brand,
        product.category?.name,
      ]
        .filter(Boolean)
        .map(normalizeSearch)
        .join(' ')

      let score = 0
      if (searchable.includes(normalizedQuery)) {
        score = 100
      } else if (
        searchable.split(' ').some((word) => word.startsWith(normalizedQuery))
      ) {
        score = 90
      } else {
        let cursor = 0
        let isSubsequence = true
        for (const character of normalizedQuery) {
          cursor = searchable.indexOf(character, cursor)
          if (cursor === -1) {
            isSubsequence = false
            break
          }
          cursor += 1
        }
        if (isSubsequence) {
          score = 75
        } else {
          const distance = levenshteinDistance(normalizedQuery, searchable)
          const allowedDistance =
            normalizedQuery.length >= 5
              ? 2
              : normalizedQuery.length >= 3
                ? 1
                : 0
          if (distance <= allowedDistance) score = 65 - distance
        }
      }

      return { product, score }
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ product }) => product)
}
