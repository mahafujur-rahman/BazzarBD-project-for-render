import axios from 'axios'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api, refreshAuthSession, setAccessToken } from '../api.js'

const originalAdapter = api.defaults.adapter

beforeEach(() => {
  setAccessToken('expired-token')
})

afterEach(() => {
  api.defaults.adapter = originalAdapter
  setAccessToken(null)
  vi.restoreAllMocks()
})

function unauthorized(config) {
  const response = {
    data: { success: false, message: 'Unauthorized', code: 'UNAUTHORIZED' },
    status: 401,
    statusText: 'Unauthorized',
    headers: {},
    config,
  }
  return Promise.reject(
    new axios.AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, null, response),
  )
}

describe('central API authentication interceptor', () => {
  test('shares concurrent startup session refreshes', async () => {
    let refreshCalls = 0
    api.defaults.adapter = async (config) => {
      refreshCalls += 1
      return {
        data: {
          success: true,
          data: { accessToken: 'fresh-token', user: { id: 'user-1' } },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    const [first, second] = await Promise.all([
      refreshAuthSession(),
      refreshAuthSession(),
    ])

    expect(refreshCalls).toBe(1)
    expect(first).toEqual({ accessToken: 'fresh-token', user: { id: 'user-1' } })
    expect(second).toBe(first)
  })

  test('shares one refresh request and retries failed requests once', async () => {
    let refreshCalls = 0
    let protectedCalls = 0
    const authorizationHeaders = []

    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1
        return {
          data: { success: true, data: { accessToken: 'fresh-token' } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }

      if (config.url === '/auth/me') {
        protectedCalls += 1
        authorizationHeaders.push(config.headers.Authorization)
        if (config.headers.Authorization !== 'Bearer fresh-token') {
          return unauthorized(config)
        }
      }

      return {
        data: { success: true, data: { id: 'user-1' } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    const [first, second] = await Promise.all([
      api.get('/auth/me'),
      api.get('/auth/me'),
    ])

    expect(refreshCalls).toBe(1)
    expect(protectedCalls).toBe(4)
    expect(authorizationHeaders).toContain('Bearer expired-token')
    expect(authorizationHeaders.filter((value) => value === 'Bearer fresh-token'))
      .toHaveLength(2)
    expect(first.data.data.id).toBe('user-1')
    expect(second.data.data.id).toBe('user-1')
    expect(api.defaults.withCredentials).toBe(true)
  })

  test('does not retry login failures through refresh', async () => {
    let refreshCalls = 0
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') refreshCalls += 1
      return unauthorized(config)
    }

    await expect(api.post('/auth/login', {})).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(refreshCalls).toBe(0)
  })
})
