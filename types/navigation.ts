export type ViewName = 'welcome' | 'connect' | 'authorizing' | 'settings' | 'post' | 'draft'

export type NavigatePayload
  = ViewName
    | { view: ViewName, instanceUrl: string }
    | { view: ViewName, error: string }
