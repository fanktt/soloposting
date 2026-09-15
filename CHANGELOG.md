# Changelog

所有值得記錄的變更都會記錄在此檔。

格式依循 [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)，版本遵循 [Semantic Versioning](https://semver.org/spec/v2.0.0.html)。

## [Unreleased]

## [1.3.1] - 2026-09-15

### Fixed
- **Alt text validation** — 發文時若圖片缺少替代文字，會重新顯示編輯器並以紅色外框提示必填

## [1.3.0] - 2026-08-06

### Added
- **媒體上傳** — 支援貼文附加圖片（JPEG / PNG / GIF / WebP / HEIC / HEIF / AVIF），MIME 與尺寸限制自 instance API 取得
- **替代文字編輯器** — 附件條（attachment strip）內可逐張編輯 alt text；貼上圖片時自動展開，與選項面板互斥
- **媒體上傳設定** — 由 Settings 開關控制；需 `write:media` OAuth scope，未授權時引導重新授權
- **選取文字以引言分享** — 網頁中選取文字，經 context menu 分享時以 markdown 引言附加進編輯器
- **「View post」連結** — 發文成功 toast 顯示指向該則嘟文的連結

### Changed
- 成功 toast 顯示時間由 2s 延長至 4s（方便點擊 View post）
- 長 instance 標籤以省略號截斷，避免溢出版面
- 媒體上傳開關縮小為 32×18
- `postStatus` 改為回傳建立的嘟文 URL

### Fixed
- 發文失敗的錯誤訊息現在會在使用者重新輸入時清除，不必等下一次送出
- Settings 新增返回按鈕（先前只能捲動到底部「Start Solo」返回）

## [1.2.0]

### Added
- **Visibility lock** — 快速切換 Followers-only / 原本可見度，附 `Ctrl/⌘+Shift+L` 快捷鍵
- **System 主題選項** — 主題可選 System / Light / Dark

### Changed
- 移除 Focus mode 與 slash commands UI

### Fixed
- 強化貼文選項與 hashtag 邊界處理

## [1.1.2]

### Changed
- 移除 Drafts 與 Recent posts 功能
- 限縮 `postStatus` 重試條件 — 僅在伺服器拒絕 quote-policy 欄位時重試，避免重複發文

### Fixed
- 修正 Mastodon 引用嘟文權限參數名稱與數值
- URL 高亮底線還原為編輯與顯示皆顯示

## [1.1.1]

### Fixed
- 無障礙修正：螢幕閱讀器畫面切換宣告、ARIA 屬性、focus 樣式

## [1.1.0]

### Added
- 自訂 contenteditable 編輯器，使用 CSS Custom Highlight API 高亮 URL 與 hashtag
- 改善 Firefox 的輸入與高亮相容性

## [1.0.0] - 首次發布

### Added
- Mastodon OAuth 登入（加密儲存 credentials、logout 時撤銷 token）
- 側邊欄（side panel）撰寫與發佈嘟文，含字數限制、語言、可見度、引用權限選項
- Settings：帳號顯示、深色/淺色主題、登出
- Context menu 分享網頁標題與網址
- Drafts 草稿、Focus mode
- Chrome 與 Firefox 支援、設計系統 token
