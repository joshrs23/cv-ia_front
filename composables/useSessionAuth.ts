export const useSessionAuth = () => {
  const config = useRuntimeConfig()
  const accessToken = useState<string | null>('access-token', () => null)
  const sessionReady = useState<boolean>('session-ready', () => false)
  const refreshPromise = useState<Promise<string | null> | null>('session-refresh-promise', () => null)

  const getAccessToken = () => {
    return accessToken.value
  }

  const setAccessToken = (token: string | null) => {
    accessToken.value = token
    if (process.client) {
      window.dispatchEvent(new CustomEvent('session-changed', { detail: { hasSession: Boolean(token) } }))
    }
  }

  const clearSession = () => {
    setAccessToken(null)
    sessionReady.value = true
    if (!process.client) return
    localStorage.removeItem('user')
  }

  const refreshWebSession = async () => {
    const response: any = await $fetch(`${config.public.apiBase}/users/refresh`, {
      method: 'POST',
      credentials: 'include',
      body: { clientType: 'web' }
    })
    const nextToken = response?.accessToken || response?.token || null
    if (!nextToken) throw new Error('Refresh did not return access token')
    setAccessToken(nextToken)
    sessionReady.value = true
    return nextToken
  }

  const initializeWebSession = async (force = false) => {
    if (accessToken.value && !force) {
      sessionReady.value = true
      return accessToken.value
    }
    if (refreshPromise.value) return refreshPromise.value
    refreshPromise.value = (async () => {
      try {
        return await refreshWebSession()
      } catch {
        clearSession()
        return null
      } finally {
        sessionReady.value = true
        refreshPromise.value = null
      }
    })()
    return refreshPromise.value
  }

  const authFetch = async <T>(url: string, options: any = {}, allowRetry = true): Promise<T> => {
    let token = getAccessToken()
    if (!token) {
      token = await initializeWebSession()
    }
    const headers = {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }

    try {
      return await $fetch<T>(url, {
        ...options,
        headers,
        credentials: 'include'
      })
    } catch (err: any) {
      const statusCode = err?.statusCode || err?.status || err?.response?.status
      if (allowRetry && statusCode === 401) {
        try {
          const nextToken = await refreshWebSession()
          return await $fetch<T>(url, {
            ...options,
            headers: {
              ...(options.headers || {}),
              Authorization: `Bearer ${nextToken}`
            },
            credentials: 'include'
          })
        } catch (refreshError) {
          clearSession()
          if (process.client) await navigateTo('/login')
          throw refreshError
        }
      }
      throw err
    }
  }

  const logoutWebSession = async () => {
    const token = getAccessToken()
    try {
      await $fetch(`${config.public.apiBase}/users/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: { clientType: 'web' }
      })
    } finally {
      clearSession()
    }
  }

  return {
    authFetch,
    clearSession,
    getAccessToken,
    initializeWebSession,
    logoutWebSession,
    refreshWebSession,
    sessionReady,
    setAccessToken
  }
}
