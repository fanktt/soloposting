import type { AuthMessage } from '@/types/auth'
import { cancelAuth, logout, startAuth } from '@/services/authService'
import { queuePendingInsert } from '@/services/pendingInsertService'

function createShareContextMenu() {
  browser.contextMenus.create({
    id: 'insert-page-link',
    title: 'Share with Solo Posting',
    contexts: ['page', 'selection'],
  })
}

export default defineBackground(() => {
  // Chrome: open side panel on extension icon click
  browser.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true })

  // Firefox MV2 does not persist menus created by persistent background pages.
  if (import.meta.env.FIREFOX && import.meta.env.MANIFEST_VERSION === 2)
    createShareContextMenu()

  browser.runtime.onInstalled.addListener(() => {
    if (!(import.meta.env.FIREFOX && import.meta.env.MANIFEST_VERSION === 2))
      createShareContextMenu()

    // Drafts feature removed in v1.1.2 — clear its leftover storage keys
    browser.storage.local.remove(['draft', 'drafts', 'draftsEnabled', 'loadDraftText'])
    // Drop legacy focus-mode preference and old charLimit cache if present
    browser.storage.local.remove(['focusModeEnabled', 'charLimit'])
  })

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== 'insert-page-link')
      return
    const title = tab?.title ?? ''
    const url = info.pageUrl ?? tab?.url ?? ''
    const quote = info.selectionText ?? ''
    queuePendingInsert({ title, url, quote })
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
