import type { AuthMessage } from '@/types/auth'
import { cancelAuth, logout, startAuth } from '@/services/authService'

export default defineBackground(() => {
  // Chrome: open side panel on extension icon click
  browser.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true })

  // Register context menu item
  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.create({
      id: 'insert-page-link',
      title: 'Share with Solo Posting',
      contexts: ['page', 'selection'],
    })
    // Drafts feature removed in v1.1.2 — clear its leftover storage keys
    browser.storage.local.remove(['draft', 'drafts', 'draftsEnabled', 'loadDraftText'])
  })

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== 'insert-page-link')
      return
    const title = tab?.title ?? ''
    const url = info.pageUrl ?? tab?.url ?? ''
    const quote = info.selectionText ?? ''
    browser.storage.local.set({ pendingInsert: { id: crypto.randomUUID(), title, url, quote } })
    if (tab?.id != null) {
      // Chrome: open side panel; Firefox: open sidebar
      browser.sidePanel?.open?.({ tabId: tab.id }).catch(() => {});
      (browser as any).sidebarAction?.open?.().catch(() => {})
    }
  })

  browser.runtime.onMessage.addListener(
    (message: AuthMessage, _sender, sendResponse) => {
      if (message.type === 'auth:start') {
        startAuth(message.instanceUrl, { includeMedia: message.includeMedia })
          .then(sendResponse)
          .catch(() => sendResponse({ success: false, error: 'Unexpected error. Please try again.' }))
        return true // keep message channel open for async response
      }

      if (message.type === 'auth:cancel') {
        cancelAuth()
        sendResponse({ cancelled: true })
        return false
      }

      if (message.type === 'auth:logout') {
        logout()
          .then(() => sendResponse({ success: true }))
          .catch(() => sendResponse({ success: true }))
        return true
      }

      return false // unknown message type
    },
  )
})
