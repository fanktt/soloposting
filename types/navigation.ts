export type ViewName = 'welcome' | 'authorizing' | 'settings' | 'post' | 'draft'

export type NavigatePayload
  = ViewName
    | { view: ViewName, instanceUrl: string }
    | { view: ViewName, error: string }
