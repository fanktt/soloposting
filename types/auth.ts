export interface Account {
  id: string
  username: string
  displayName: string
  avatarUrl: string
}

export interface StoredAuth {
  instanceUrl: string // normalized: no scheme, no trailing slash
  clientId: string
  clientSecret: string
  accessToken: string
  scopes: string
  account: Account
}

// Messages from side panel → background
export interface AuthStartMessage {
  type: 'auth:start'
  instanceUrl: string
  includeMedia?: boolean
}

export interface AuthCancelMessage {
  type: 'auth:cancel'
}

export interface AuthLogoutMessage {
  type: 'auth:logout'
}

export type AuthMessage = AuthStartMessage | AuthCancelMessage | AuthLogoutMessage

// Responses from background → side panel
export type AuthStartResponse
  = | { success: true, account: Account }
    | { success: false, error: string }
    | { cancelled: true }

export interface AuthLogoutResponse {
  success: true
}
