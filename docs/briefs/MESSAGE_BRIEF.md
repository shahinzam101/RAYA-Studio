# I2P Broadcast Studio — Dedicated Subtitle / Announcement / Message System

Add a dedicated **Subtitle / Announcement / Message Overlay System** to the existing I2P Broadcast Studio project.

This feature must be designed as a first-class part of the broadcast graphics package and must be fully consistent with the main visual identity, motion language, and overall theme system of the app.

Do NOT treat this as a generic news ticker or a cheap text strip.

The goal is to create a premium, elegant, operator-friendly messaging system for livestream use.

---

## 1) Purpose of the feature

This system is for short on-screen informational messages such as:

- “برای اطلاعات بیشتر به سایت ما مراجعه کنید”
- “پخش زنده از طریق وب‌سایت رسمی در دسترس است”
- “برای مشاهده برنامه‌ها به i2p.urmia.ac.ir مراجعه کنید”
- “سوالات خود را از طریق سایت یا شبکه‌های اجتماعی ارسال کنید”
- “تا دقایقی دیگر بخش بعدی آغاز می‌شود”
- “برای شرکت در کارگاه‌ها QR Code را اسکن کنید”
- “از همراهی شما سپاسگزاریم”

The operator should be able to quickly show messages during the livestream in a polished and visually integrated way.

---

## 2) Types of message overlays

Implement a flexible system with at least these modes:

### A. Static lower message bar
A clean subtitle-style lower bar that appears at the bottom of the screen and shows one message.

### B. Animated ticker / crawl
A horizontally moving message mode for longer announcements when needed.

### C. Highlight message card
A slightly more emphasized message style for important announcements, still minimal and elegant.

### D. Short popup message
A compact temporary message that can appear briefly and disappear automatically.

All modes must feel like they belong to the same broadcast design system.

---

## 3) Design direction

The message system must be visually aligned with the I2P visual identity.

Requirements:
- premium
- elegant
- minimalist
- alive
- not too flat
- not too noisy
- not generic
- not like a TV news channel ticker unless explicitly chosen
- not like a PowerPoint text bar

The subtitle/message component must harmonize with:
- lower thirds
- social overlays
- full-screen scenes
- logo system
- typography system
- theme system

### Visual language
Use:
- refined spacing
- beautiful Persian typography
- RTL-aware layout
- subtle visual depth
- tasteful accent color use
- soft layering
- premium shape language
- clean alignment
- slightly rounded forms only if consistent with the system
- subtle background treatment

Do not overuse orange.
Support both light and dark themes.

---

## 4) RTL and Persian support

This feature must be fully optimized for Persian.

Requirements:
- correct RTL direction
- correct right alignment
- proper punctuation behavior
- mixed Persian/English rendering
- proper handling of URLs and domain names
- good line wrapping
- support for one-line and two-line messages
- numerals must render cleanly
- typography must remain readable in OBS output

Examples:
- Persian message text
- Persian + English URL
- Persian + social handle
- Persian + numbers/time

This is critical.

---

## 5) Motion design

The message system must have elegant motion.

Animations must feel:
- alive
- smooth
- tasteful
- professional
- calm but noticeable
- consistent with the rest of the broadcast package

Do NOT make the animations:
- harsh
- cheesy
- distracting
- loud
- template-like
- PowerPoint-like

### Motion behaviors
Support polished entrance/exit for each message mode:
- soft reveal
- subtle slide + opacity
- mask reveal
- layered text reveal
- smooth ticker motion
- graceful hide

Ticker motion must be smooth and readable.

Static message bars should enter and leave elegantly.

Popup/highlight messages may use slightly stronger emphasis, but must remain refined.

---

## 6) Operator controls

Create an easy-to-use control UI for this feature.

The operator must be able to:

- type a custom message quickly
- edit an existing message
- choose message type/mode
- preview before going live
- send live instantly
- hide the current message
- set auto-hide duration
- pin message until manually hidden
- control ticker speed
- choose single-line or multi-line mode
- save reusable preset messages
- duplicate / reorder / delete presets
- send a queued message next
- clear all message overlays

The UI must be simple and fast for real livestream use.

---

## 7) Presets and reusable announcements

Add a preset system for common recurring messages.

Examples:
- “برای اطلاعات بیشتر به i2p.urmia.ac.ir مراجعه کنید”
- “ما را در اینستاگرام دنبال کنید”
- “ما را در تلگرام دنبال کنید”
- “برای مشاهده برنامه‌ها QR Code را اسکن کنید”
- “تا دقایقی دیگر برنامه ادامه خواهد یافت”
- “از همراهی شما سپاسگزاریم”

The operator should be able to:
- create
- save
- rename
- edit
- categorize
- reorder
- quickly trigger presets

Support local persistence.

---

## 8) Positioning and layout

Support flexible placement while preserving good defaults.

Required:
- default lower-third style placement near the bottom safe area
- support for alternate positions if needed
- safe-area aware placement
- drag-and-drop positioning in the layout editor
- size adjustment
- margin/padding adjustment
- width control
- alignment options
- opacity adjustment

Different modes may have different default positions:
- lower message bar → bottom
- popup → bottom or side
- ticker → bottom crawl lane
- highlight card → lower-third or mid-lower region

---

## 9) Styling options

Allow limited but useful customization:

- theme selection (light / dark / branded)
- background opacity
- accent color
- icon visibility
- message label visibility
- border or divider style
- corner roundness if consistent
- text size
- single-line / double-line layout
- optional icon per message type
- optional small label such as:
  - “اطلاعیه”
  - “پیام”
  - “وب‌سایت”
  - “شبکه‌های اجتماعی”

Keep styling controlled and elegant.

Do not let it become visually inconsistent with the rest of the project.

---

## 10) Optional icons and identity cues

Support tasteful icon usage where relevant.

Examples:
- website icon
- Instagram icon
- Telegram icon
- announcement/info icon
- QR-related icon

Icons must be:
- high-quality
- locally bundled
- visually consistent
- RTL-aware in layout
- subtle and premium

Do not use ugly generic icons.

---

## 11) Relationship to other overlays

The message overlay system must coexist cleanly with:
- lower thirds
- social overlays
- QR overlays
- logos
- full-screen scenes

Handle overlap properly.

Requirements:
- avoid collisions with lower-third graphics
- define priority rules
- support stacked layout if needed
- allow hiding or delaying message overlay if another graphic is currently active
- provide a clean fallback behavior

The operator should not accidentally create messy overlap.

---

## 12) Use cases to support

Make sure the system works well for these common cases:

1. **Website notice**
   “برای اطلاعات بیشتر به i2p.urmia.ac.ir مراجعه کنید”

2. **Social follow notice**
   “برای اطلاع از برنامه‌ها ما را در اینستاگرام و تلگرام دنبال کنید”

3. **Event update**
   “تا دقایقی دیگر بخش بعدی برنامه آغاز می‌شود”

4. **Workshop notice**
   “ثبت‌نام کارگاه‌ها از طریق سایت رسمی انجام می‌شود”

5. **Thank-you message**
   “از همراهی شما سپاسگزاریم”

6. **QR instruction**
   “برای دسترسی سریع، QR Code را اسکن کنید”

7. **Pinned info bar**
   A message that remains on screen until hidden.

8. **Scrolling ticker**
   A longer message or rotating announcement.

---

## 13) Preview and workflow

The operator must be able to:
- see the message in preview
- adjust it before going live
- send it live with one action
- hide it smoothly
- switch to another message without awkward hard cuts

The workflow must be fast and production-friendly.

---

## 14) Performance and OBS compatibility

Keep this feature lightweight and OBS-safe.

Requirements:
- efficient rendering
- good readability at 1920×1080
- smooth animation in OBS Browser Source
- minimal CPU overhead
- offline/local operation
- no runtime network dependency

Ticker mode must remain performant and smooth.

---

## 15) Deliverables

Implement the system and provide:

- working subtitle / announcement overlay system
- control UI
- preset system
- ticker mode
- static message bar mode
- popup/highlight mode
- drag-and-drop layout support
- screenshots or preview captures of each mode
- examples in Persian
- correct RTL handling
- overlap-safe behavior with other overlays

Also document the feature in project docs and handoff notes.

---

## 16) Quality bar

The final feature should feel like a polished part of a professional livestream graphics system.

It must be:
- useful
- elegant
- fast to operate
- visually consistent
- broadcast-ready
- distinctly better than a plain ticker or generic subtitle bar

This should feel like a real premium I2P broadcast feature, not an afterthought.