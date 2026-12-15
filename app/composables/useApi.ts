import type { RouteLocationNormalized } from 'vue-router'

interface ApiOptions {
  route?: RouteLocationNormalized
  redirectOnUnauthorized?: boolean
}

/**
 * Creates a REST client configured from Nuxt runtimeConfig.
 * Set NUXT_PUBLIC_API_BASE to point the client at another API.
 */
export function useApi({ route: routeOverride, redirectOnUnauthorized = true }: ApiOptions = {}) {
  const config = useRuntimeConfig()
  const subdomain = getSubdomain(useRequestURL().hostname)
  const route = routeOverride ?? useRoute()
  const router = useRouter()
  return $fetch.create({
    baseURL: config.public.apiBase,
    credentials: 'include',
    onRequest({ request, options }) {
      const headers = new Headers(options.headers)
      headers.set('subdomain', subdomain)
      options.headers = headers

      const requestUrl = typeof request === 'string'
        ? request
        : request instanceof URL ? request.pathname : request instanceof Request ? request.url : ''
      const routeEnrolmentId = route.params.id && /^\/enrolments\/[^/]+\/(?:dashboard|courses\/.*)$/.test(route.path)
        ? String(route.params.id)
        : ''
      if (routeEnrolmentId && (requestUrl.includes('/courses/') || requestUrl.includes('/catalogue/courses/'))) headers.set('enrolment-id', routeEnrolmentId)
    },
    onResponse({ response }) {
    },
    async onResponseError({ response }) {
      if (!isUnauthorizedResponse(response.status, response._data)) return

      const session = useSessionStore()
      session.clearSession()

      if (redirectOnUnauthorized && router.currentRoute.value.path !== '/sessions/login') {
        await navigateTo('/sessions/login')
      }
    }
  })
}

function isUnauthorizedResponse(status: number, body: unknown) {
  if (status === 401) return true
  if (status < 400 || status >= 500 || !body || typeof body !== 'object') return false

  const errorBody = body as { error?: unknown; message?: unknown }
  return [errorBody.error, errorBody.message]
    .some(value => typeof value === 'string' && value.toLowerCase() === 'unauthorized')
}

function getSubdomain(hostname: string) {
  const labels = hostname.toLowerCase().split('.').filter(Boolean)

  if (labels.length > 0) return labels[0] ?? ''
 
  return ''
}

interface ApiErrorBody {
  error?: unknown
  details?: string
  message?: string
  body?: unknown
  data?: unknown
  issues?: unknown
}

/** Returns the most useful message supplied by an API failure. */
export function getApiErrorMessage(cause: unknown, fallback: string) {
  if (cause && typeof cause === 'object') {
    const fetchError = cause as {
      data?: unknown
      response?: { _data?: unknown }
    }
    const message = extractApiError(fetchError.data ?? fetchError.response?._data)

    if (message) return message

    // FetchError.message only contains the request URL and HTTP status.
    if ('response' in fetchError || 'data' in fetchError) return fallback
  }

  return cause instanceof Error && cause.message ? cause.message : fallback
}

function extractApiError(value: unknown, depth = 0): string | null {
  if (depth > 3 || value == null) return null

  if (typeof value === 'string') {
    try {
      return extractApiError(JSON.parse(value), depth + 1) ?? value
    } catch {
      return value
    }
  }

  if (typeof value !== 'object') return null

  const body = value as ApiErrorBody

  if (typeof body.details === 'string' && body.details) return body.details
  const issuesMessage = extractIssuesMessage(body.issues)
  if (issuesMessage) return issuesMessage
  if (body.error && typeof body.error === 'object') {
    const nestedErrorMessage = extractApiError(body.error, depth + 1)
    if (nestedErrorMessage) return nestedErrorMessage
  }
  const nestedMessage = extractApiError(body.body, depth + 1) ?? extractApiError(body.data, depth + 1)

  if (nestedMessage) return nestedMessage
  if (typeof body.message === 'string' && body.message) return body.message
  if (typeof body.error === 'string' && body.error) return body.error
  return null
}

function extractIssuesMessage(value: unknown) {
  if (!Array.isArray(value)) return null

  const messages = value.map((issue) => {
    if (!issue || typeof issue !== 'object') return null

    const item = issue as { path?: unknown; message?: unknown }
    const path = Array.isArray(item.path) ? item.path.filter(Boolean).join('.') : ''
    const message = typeof item.message === 'string' ? item.message : ''

    if (!message) return null
    return path ? `${path}: ${message}` : message
  }).filter((message): message is string => Boolean(message))

  return messages.length ? messages.join('; ') : null
}
