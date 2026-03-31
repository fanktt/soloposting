# Textarea Overlay 方案 — 事後分析

## 架構

透明 `<textarea>` 疊在 highlight `<div>` 上方（CSS Grid 同格），textarea `color: transparent` + `caret-color` 顯示游標，highlight div 以 `v-html` 渲染帶有 `<span>` 高亮的文字。兩層都使用 `white-space: pre-wrap`、相同 font/padding/line-height。

## 遇到的問題

### Firefox textarea 內部 scrollbar gutter

Firefox 的 `<textarea>` 即使設了 `overflow: hidden`，仍會在內部預留 ~11px 的 scrollbar 空間。這導致：

- `textarea.offsetWidth`（element border-box）= 324px
- `textarea.clientWidth`（實際文字渲染寬度）= 313px
- highlight div 寬度 = 324px（`width: 100%`）

兩層文字換行位置不同 → 捲到下方時看到的文字完全不一致。

相關 Firefox bugs：
- [Bug 33654](https://bugzilla.mozilla.org/show_bug.cgi?id=33654) — textarea scrollbar gutter space
- [Bug 157846](https://bugzilla.mozilla.org/show_bug.cgi?id=157846) — textarea padding 位於 scrollbar 和 border 之間（而非 content 和 border 之間）
- [Bug 1488657](https://bugzilla.mozilla.org/show_bug.cgi?id=1488657) — `scrollbar-width: none` on textarea（Firefox 64 修復）
- [Bug 1830576](https://bugzilla.mozilla.org/show_bug.cgi?id=1830576) — textarea height 問題（Firefox 128 修復）

### 嘗試過的修復

| # | 方法 | 結果 |
|---|------|------|
| 1 | CSS `scrollbar-width: none` on textarea | Firefox 無效，`overflow: hidden` 下的 gutter 是獨立機制 |
| 2 | 從 `@input` 移除 `autoResize()`，改用 `watch` + `nextTick` | 修正了 timing（highlight.scrollHeight 不再讀到舊值），但沒解決寬度問題 |
| 3 | JS `textarea.style.width = highlight.offsetWidth + 'px'` | 無效，Firefox 的文字渲染寬度由 `clientWidth` 決定，和 element width 無關 |
| 4 | JS `highlight.style.paddingRight = reserved + 'px'`（`reserved = offsetWidth - clientWidth`）| 可能因 timing 問題 `reserved = 0`（overflow 尚未觸發時量不到 gutter） |
| 5 | 先設 `textarea.style.height = '0'` 強制 overflow 再量測 | 仍然無效 |
| 6 | JS `highlight.style.width = textarea.clientWidth + 'px'` | 仍然無效 |
| 7 | 移除 `<br>` 改用 `\n`（`pre-wrap` 直接渲染換行）| Chrome 也出現了 shift+select 刪除的 bug |

### 根本原因

overlay textarea 架構的核心假設是：兩個不同的 element（textarea vs div）在相同 CSS 下會有完全一致的文字渲染。這個假設在 Firefox 上不成立 — textarea 是 native widget，有獨立的內部 layout 邏輯（scrollbar gutter、padding model），無法透過 CSS 完全控制。

## 替代方案研究

### 既有 library 的做法

- **[highlight-within-textarea](https://github.com/lonekorean/highlight-within-textarea)**：有 `fixFirefox()` 調整 padding/margin 補償 Firefox 差異。
- **[netsells fork](https://github.com/netsells/highlight-within-textarea)**：用 `getComputedStyle()` 動態複製所有 textarea 樣式，量測 `offsetWidth - clientWidth - borderWidths` 補償 scrollbar。
- **[react-highlight-within-textarea](https://github.com/bonafideduck/react-highlight-within-textarea)**：放棄 overlay 架構，改用 Draft.js（contenteditable）。

### 推薦：contenteditable="plaintext-only"

用 `<div contenteditable="plaintext-only">` 取代 `<textarea>`。編輯區本身就是渲染元素，不需要 overlay 對齊。

**優點：**
- 徹底消除 textarea vs div 的渲染差異
- 2025/03 起三大引擎（Chrome、Firefox、Safari）全部支援 `plaintext-only`
- 可搭配 CSS Custom Highlight API（`::highlight()` pseudo-element）高亮 URL/hashtag，不需動 DOM
- react-highlight-within-textarea 也是因為 overlay 太脆弱而走這條路

**需要自己處理的：**
- `placeholder` 屬性（用 CSS `:empty::before` 或 JS）
- `maxlength` 限制（JS `beforeinput` event）
- `v-model` 雙向綁定（`input` event + `textContent`）
- `autoResize`（比 textarea 簡單，div 本身會自動撐開）
- form 相關（如果有用到，目前沒有）

**CSS Custom Highlight API：**
- 用 `Range` + `Highlight` 物件標記 URL/hashtag 的位置
- 用 `::highlight(url)` / `::highlight(hashtag)` pseudo-element 設定樣式
- 不需要 `innerHTML` / `v-html`，不碰 DOM 結構
- Firefox 140+（2025/06）支援，但 `text-decoration` 在 Firefox 上尚不支援

## 結論

overlay textarea 方案在 Chrome 上可以運作，但 Firefox 的 textarea 內部 layout 太特殊，無法可靠對齊。建議改用 `contenteditable="plaintext-only"` 架構，從根本上消除問題。
