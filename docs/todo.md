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
- [x] **quote policy bug 已修復**：`allow_quote` → `quote_approval_policy`、`none` → `nobody`

**與原始規劃的差異：**
- UI 是 select dropdown + options toggle，不是 chip 循環切換
- ~~Recent posts 列表~~ 已移除
- ~~草稿自動儲存~~ 已移除
- 多出 Focus Mode、Clear 確認、成功計時器等

---

### PostView 重構
- [x] `composables/useTimer.ts` + 測試
- [x] `composables/useFocusMode.ts` + 測試
- [x] `PostView.vue` 改用 composables，`onMounted` 拆為命名函式

---

### Design System Tokens
- [x] `--text-*` 與 `--space-*` token
- [x] 全站 view 與 `HighlightedTextarea.vue` 完成遷移
- [x] 額外加入 light theme（`:root.light`）

**注意：** 仍有少數 spec 允許的 literal px（avatar 40px、spinner 40px、icon 64px、error-icon 36px）。

---

### HighlightedTextarea（contenteditable + CSS Custom Highlight）
- [x] `services/highlightService.ts` + 測試
- [x] `components/HighlightedTextarea.vue`
- [x] 整合進 `PostView.vue`

**強化項目（超出原始規劃）：**
- 處理 Enter 後分裂的多 text node（`buildTextNodeMap()`）
- IME composition 保護與 pending model 機制
- `appendBlock()` 供右鍵分享插入標題+URL
- 未額外攔截 Enter/Paste，依賴 `contenteditable="plaintext-only"`

---

### Firefox Highlight Wrapping
- [x] focus/blur 狀態切換 highlight 名稱
- [x] focus 時 URL 僅顏色，blur 時才加 underline，降低 Firefox reflow

---

## 規劃外但已實作

| 功能 | 檔案 | 備註 |
|---|---|---|
| 主題切換 light/dark | `services/themeService.ts`、`SettingsView.vue` | 已完成 |
| Token 加密儲存 | `services/cryptoService.ts` | 已完成 |
| Focus Mode | `composables/useFocusMode.ts`、`PostView.vue` | 已完成，UI 暫時隱藏 |
| 螢幕閱讀器 view 播報 | `App.vue` | 已完成 |

### 已刪除功能

| 功能 | 刪除的檔案 | 備註 |
|---|---|---|
| Recent posts 列表 | `postingService.ts` 中的 `fetchRecentStatuses()`、`MastodonStatus` | v1.1.2 移除 |
| 草稿系統 DraftView | `services/draftService.ts`、`entrypoints/sidepanel/views/DraftView.vue` | v1.1.2 移除 |
| 當前編輯自動儲存 | `PostView.vue` 中的 `draft` storage key | v1.1.2 移除 |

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

---

## 已知問題 / 技術債

1. **quote policy 剛修復** — 在 `fix/quote-approval-policy` 分支，尚未 merge。
2. **Beta flags 已擱置** — 因功能不多，不打算做 build-time flag。
4. **UI 與 plan 不一致** — chip 循環選項被改成 dropdown，若日後要回歸 spec 需重設計。
5. **contenteditable 的跨瀏覽器換行** — Firefox 與 Chrome 行高/斷行仍有細微差異，目前接受範圍內。

---

## 建議後續順序（v1.1.2 發佈前）

1. **確認 `fix/quote-approval-policy` 內容**（已包含 quote policy 修復 + 移除 Drafts/Recent posts）
2. 跑 `pnpm test`、`pnpm lint`、`pnpm compile` 驗證
3. 手動測試貼文流程
4. merge 回 main 並發佈
