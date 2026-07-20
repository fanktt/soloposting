export type ViewName = 'welcome' | 'authorizing' | 'settings' | 'post'

export type NavigatePayload
  = ViewName
    | { view: ViewName, instanceUrl: string, includeMedia?: boolean }
    | { view: ViewName, error: string }
