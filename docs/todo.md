# Soloposting 功能狀態追蹤

> 對照 `docs/superpowers/` 內的 plan/spec 與目前實作整理。以後直接看這份，不用重讀 plan。

---

## 已完成

### OAuth 登入與 onboarding
- [x] Mastodon OAuth 註冊、授權、換 token、取得帳號資訊
- [x] 背景 service worker 處理 `auth:start` / `auth:cancel` / `auth:logout`
- [x] Welcome / Authorizing / Settings / Post view 路由
- [x] Token 加密儲存（`services/cryptoService.ts`）— 規劃外強化
- [x] Logout 時嘗試撤銷 server token

**與原始規劃的差異：**
- Welcome 與 Connect 已合併為單一 `WelcomeView.vue`（無獨立 `ConnectView.vue`）
- 登入後預設進入 **Post**，不是 Settings
- Authorizing 錯誤時導回 `welcome`，不是 `connect`
- 增加 `isValidInstanceUrl()` 網域驗證
- OAuth scopes 為 `read:accounts write:statuses`

---

### 貼文功能（Posting Status）
- [x] `postingService.ts`：`postStatus()`
- [x] 語言、能見度、引用政策選項
- [x] 字數計算與限制
- [x] `App.vue` 已補上 `@navigate` 綁定
- [x] **quote policy bug 已修復**：`allow_quote` → `quote_approval_policy`、`none` → `nobody`（已進 main，v1.1.2）
- [x] Visibility lock：一鍵切換 followers-only，並還原先前能見度（v1.2.0）
- [x] Visibility 快捷鍵：`Ctrl/⌘+Shift+L`（v1.2.0）
- [x] Options toggle 簡化為圖示（不再顯示 `Public · Anyone · en` hint）（v1.2.0）

**與原始規劃的差異：**
- UI 是 select dropdown + options toggle，不是 chip 循環切換
- ~~Recent posts 列表~~ 已移除
- ~~草稿自動儲存~~ 已移除
- Clear 確認、成功計時器仍保留

---

### PostView 重構
- [x] `composables/useTimer.ts` + 測試
- [x] `PostView.vue` 改用 composables，`onMounted` 拆為命名函式
- ~~`composables/useFocusMode.ts`~~ — v1.2.0 已整包移除（見下方「已刪除功能」）

---

### Design System Tokens
- [x] `--text-*` 與 `--space-*` token
- [x] 全站 view 與 `HighlightedTextarea.vue` 完成遷移
- [x] light / dark / **system** theme（`:root.light`；system 跟隨 OS）（v1.2.0 補 system）

**注意：** 仍有少數 spec 允許的 literal px（avatar 40px、spinner 40px、icon 64px、error-icon 36px）。

---

### HighlightedTextarea（contenteditable + CSS Custom Highlight）
- [x] `services/highlightService.ts` + 測試
- [x] `components/HighlightedTextarea.vue`
- [x] 整合進 `PostView.vue`
- [x] Hashtag 規則對齊 Mastodon/Twitter：純數字 tag（如 `#588`）不高亮（v1.2.0）

**強化項目（超出原始規劃）：**
- 處理 Enter 後分裂的多 text node（`buildTextNodeMap()`）
- IME composition 保護與 pending model 機制
- `appendBlock()` 供右鍵分享插入標題+URL（含選取文字的 markdown quote）
- 未額外攔截 Enter/Paste，依賴 `contenteditable="plaintext-only"`

---

### Firefox Highlight Wrapping
- [x] focus/blur 狀態切換 highlight 名稱
- [x] focus 時 URL 僅顏色，blur 時才加 underline，降低 Firefox reflow

---

## 規劃外但已實作

| 功能 | 檔案 | 備註 |
|---|---|---|
| 主題切換 system/light/dark | `services/themeService.ts`、`SettingsView.vue` | v1.2.0 補 system |
| Token 加密儲存 | `services/cryptoService.ts` | 已完成 |
| Visibility lock + 快捷鍵 | `PostView.vue`、`editorContentService.ts` | v1.2.0 |
| 螢幕閱讀器 view 播報 | `App.vue` | 已完成 |
| 選取文字右鍵分享為 markdown quote | `services/pendingInsertService.ts`、`entrypoints/background.ts`、`PostView.vue` | v1.3.0；context menu `contexts: ['page', 'selection']`、新增 `buildShareSnippet`、PostView 兩處插入路徑都帶 quote |

### 已刪除功能

| 功能 | 刪除的檔案 | 備註 |
|---|---|---|
| Recent posts 列表 | `postingService.ts` 中的 `fetchRecentStatuses()`、`MastodonStatus` | v1.1.2 移除 |
| 草稿系統 DraftView | `services/draftService.ts`、`entrypoints/sidepanel/views/DraftView.vue` | v1.1.2 移除 |
| 當前編輯自動儲存 | `PostView.vue` 中的 `draft` storage key | v1.1.2 移除 |
| Focus Mode | `composables/useFocusMode.ts`、`services/focusModeService.ts`、相關測試與 Settings UI | v1.2.0 移除（先前 UI 已隱藏） |
| Slash commands 提案 | `openspec/changes/slash-commands/` | v1.2.0 砍掉；visibility lock 已覆蓋主要痛點 |

---

## 已擱置 / 不打算做

### Beta Feature Flags
- ~~`services/betaFeatures.ts`（build-time flag 註冊表）~~
- ~~`env.d.ts`（`__BETA__` TypeScript 宣告）~~
- ~~`wxt.config.ts` 注入 `__BETA__`~~
- ~~`SettingsView.vue` 用 `isBeta('drafts')` / `isBeta('focusMode')` 閘道~~
- ~~`PostView.vue` 用 `isBeta()` 閘道 Save 按鈕、Drafts 入口、Focus Mode 儲存讀取~~
- ~~`App.vue` 用條件 `defineAsyncComponent` 載入 `DraftView`~~

**決定：** 因為不打算做太多功能，beta flag 效益太低，暫時不實作。Drafts 功能已在 v1.1.2 直接刪除。

### Slash commands
- ~~`openspec/changes/slash-commands/`~~

**決定：** v1.2.0 的 visibility lock + `Ctrl/⌘+Shift+L` 已解決「快速切 followers」痛點；不再做第二套 slash UI。

### Unified drafts + scheduled posts
- `openspec/changes/unified-drafts-scheduled-posts/` 仍在，但 Drafts 已於 v1.1.2 刪除

**決定：** 沒有明確「晚點發」需求前，不把 drafts/schedule 加回來。保持 compose-only 產品形狀。

---

## 已知問題 / 技術債

1. **Beta flags 已擱置** — 因功能不多，不打算做 build-time flag。
2. **UI 與 plan 不一致** — chip 循環選項被改成 dropdown，若日後要回歸 spec 需重設計。
3. **contenteditable 的跨瀏覽器換行** — Firefox 與 Chrome 行高/斷行仍有細微差異，目前接受範圍內。

---

## 考慮中

- **Content Warning（CW / spoiler_text）** — 可能下一輪功能；尚未定案。

---

## 建議後續順序（v1.2.0）

1. 確認 `release/1.2.0`：visibility lock、system theme、hashtag 規則、砍 focus mode / slash 提案
2. 跑 `pnpm test`、`pnpm lint`、`pnpm compile` 驗證
3. 手動測試貼文 + lock 快捷鍵 + 主題切換
4. merge / 發佈
5. CW：想清楚再提案；暫不實作
