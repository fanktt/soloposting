import { startAuth, cancelAuth, logout } from '@/services/authService';
import type { AuthMessage } from '@/types/auth';

export default defineBackground(() => {
  browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

  browser.runtime.onMessage.addListener(
    (message: AuthMessage, _sender, sendResponse) => {
      if (message.type === 'auth:start') {
        startAuth(message.instanceUrl)
          .then(sendResponse)
          .catch(() => sendResponse({ success: false, error: 'Unexpected error. Please try again.' }));
        return true; // keep message channel open for async response
      }

      if (message.type === 'auth:cancel') {
        cancelAuth();
        sendResponse({ cancelled: true });
        return false;
      }

      if (message.type === 'auth:logout') {
        logout()
          .then(() => sendResponse({ success: true }))
          .catch(() => sendResponse({ success: true }));
        return true;
      }

      return false; // unknown message type
    }
  );
});
