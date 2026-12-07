import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onIdTokenChanged, signInWithPopup, signOut } from 'firebase/auth'

let observingSession = false

export const useSessionAuth = () => {
  const config = useRuntimeConfig()
  const accessToken = useState<string | null>('access-token', () => null)
  const sessionReady = useState<boolean>('session-ready', () => false)
  const refreshPromise = useState<Promise<string | null> | null>('session-refresh-promise', () => null)

  const getFirebaseAuth = () => {
    const app = getApps().length ? getApp() : initializeApp(config.public.firebase)
    const auth = getAuth(app)
    if (!observingSession) {
      observingSession = true
      onIdTokenChanged(auth, async (user) => {
        if (!user) {
          accessToken.value = null
          sessionReady.value = true
          localStorage.removeItem('user')
          return
        }
        try {
          const token = await user.getIdToken()
          if (auth.currentUser === user) accessToken.value = token
        } catch {
          if (auth.currentUser === user) accessToken.value = null
        } finally {
          sessionReady.value = true
        }
      })
    }
    return auth
  }

  const getAccessToken = () => accessToken.value

  const initializeWebSession = async (force = false) => {
    if (!import.meta.client) return null
    if (refreshPromise.value) return refreshPromise.value
    refreshPromise.value = (async () => {
      const auth = getFirebaseAuth()
      await auth.authStateReady()
      const user = auth.currentUser
      const token = user ? await user.getIdToken(force) : null
      accessToken.value = auth.currentUser === user ? token : null
      sessionReady.value = true
      return accessToken.value
    })()
    try {
      return await refreshPromise.value
    } finally {
      refreshPromise.value = null
    }
  }

  const authFetch = async <T>(url: string, options: any = {}, allowRetry = true): Promise<T> => {
    const token = await initializeWebSession()
    try {
      return await $fetch<T>(url, {
        ...options,
        headers: { ...(options.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include'
      })
    } catch (error: any) {
      const status = error?.statusCode || error?.status || error?.response?.status
      if (status === 401) {
        if (allowRetry && token) {
          try {
            const refreshed = await initializeWebSession(true)
            if (refreshed) {
              return await $fetch<T>(url, {
                ...options,
                headers: { ...(options.headers || {}), Authorization: `Bearer ${refreshed}` },
                credentials: 'include'
              })
            }
          } catch (retryError: any) {
            const retryStatus = retryError?.statusCode || retryError?.status || retryError?.response?.status
            if (retryStatus !== 401) throw retryError
          }
        }
        if (import.meta.client) {
          await signOut(getFirebaseAuth())
          localStorage.removeItem('user')
          await navigateTo('/login')
        }
        accessToken.value = null
        sessionReady.value = true
      }
      throw error
    }
  }

  const signInWithGoogle = async () => {
    const auth = getFirebaseAuth()
    const result = await signInWithPopup(auth, new GoogleAuthProvider())
    try {
      const token = await result.user.getIdToken()
      const response: any = await $fetch(`${config.public.apiBase}/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include'
      })
      if (!response?.success || !response.user) throw new Error('Unable to load your profile')
      accessToken.value = token
      localStorage.setItem('user', JSON.stringify(response.user))
      sessionReady.value = true
      return response.user
    } catch (error) {
      await signOut(auth)
      throw error
    }
  }

  const logoutWebSession = async () => {
    if (import.meta.client) {
      await signOut(getFirebaseAuth())
      localStorage.removeItem('user')
    }
    accessToken.value = null
    sessionReady.value = true
  }

  return { authFetch, getAccessToken, initializeWebSession, logoutWebSession, sessionReady, signInWithGoogle }
}
