# Design Guidelines: AI Video Narration Translator

## Design Approach
**Design System**: Material Design principles adapted for a professional video processing application. This utility-focused tool prioritizes clarity, efficiency, and visual feedback during complex processing workflows.

**Key Principles**: 
- Clear visual hierarchy for multi-step workflows
- Prominent progress indicators and status feedback
- Efficient use of space for video preview and controls
- Professional, trustworthy aesthetic for B2B/creator audience

---

## Typography

**Font Family**: Inter (via Google Fonts CDN)
- Primary: Inter (400, 500, 600, 700)
- Monospace: JetBrains Mono for technical details (file sizes, timestamps)

**Hierarchy**:
- Page titles: text-3xl font-bold (32px)
- Section headers: text-xl font-semibold (20px)
- Card titles: text-lg font-medium (18px)
- Body text: text-base (16px)
- Secondary info: text-sm text-gray-600 (14px)
- Labels/captions: text-xs uppercase tracking-wide (12px)

---

## Layout System

**Spacing Units**: Tailwind's 4, 6, 8, 12, 16, 24 for consistent rhythm
- Component padding: p-6, p-8
- Section spacing: space-y-8, space-y-12
- Card gaps: gap-6
- Tight groupings: space-y-2, space-y-4

**Container Strategy**:
- Max width: max-w-7xl mx-auto for main content
- Full-width video player area
- Two-column layouts for configuration/preview splits

---

## Core Pages & Layout

### 1. Upload Page
**Layout**: Centered single column (max-w-3xl)
- Large drag-and-drop zone (min-h-96) with dashed border
- File icon and upload instructions centered
- Supported formats list below
- "Browse Files" button as secondary action
- Recent uploads card below (grid of thumbnails)

### 2. Configuration Page
**Layout**: Two-column split (lg:grid-cols-2 gap-8)

**Left Column - Settings**:
- Source language auto-detection badge
- Target language dropdown (large, searchable)
- Voice style selector (card-based grid: 2x2)
- Subtitle removal toggle with explanation
- Processing options accordion

**Right Column - Preview**:
- Video thumbnail with play overlay
- File details card (duration, size, format)
- Estimated processing time badge
- "Start Processing" primary CTA

### 3. Processing Dashboard
**Layout**: Single column with prominent status

**Components**:
- Progress bar (full width, animated gradient)
- Stage indicator (5 steps: Upload → Transcribe → Translate → Generate → Export)
- Current stage card (expanded) showing:
  - Real-time progress percentage
  - Status messages
  - Time elapsed/remaining
- Collapsed stages (completed: checkmark, pending: gray)
- Processing log (collapsible, monospace font)

### 4. Results/Download Page
**Layout**: Video-first with side panel

**Main Area**:
- Full-width video player (controls visible)
- Before/After audio comparison toggle
- Download button (prominent, icon + text)

**Side Panel**:
- Processing summary card
- Language pair display
- Voice style used
- Processing time stats
- "Process Another Video" CTA

---

## Component Library

### Navigation
- Top app bar: logo left, user menu right, minimal design
- Breadcrumb navigation for multi-step flow
- Tab navigation for settings sections

### Cards
- Elevated cards (shadow-md) for primary content
- Outlined cards (border-2) for secondary info
- Hover: subtle shadow increase (hover:shadow-lg)

### Forms
- Large form inputs (h-12) for better touch targets
- Floating labels for text inputs
- Segmented controls for binary choices
- Custom styled select dropdowns (chevron icon)

### Buttons
**Primary**: Solid background, medium size (px-6 py-3)
**Secondary**: Outlined with border
**Icon buttons**: Circular, 40x40px touch target
**States**: Disabled state with opacity-50

### Progress Indicators
- Linear progress bar (h-2 rounded-full)
- Circular progress for processing stages
- Percentage display (text-2xl font-bold)
- Success/error states with icons

### Video Player
- Custom controls overlay
- Playback speed selector
- Volume slider
- Fullscreen toggle
- Thumbnail preview on hover (timeline scrubbing)

### Status Badges
- Processing: blue with pulse animation
- Completed: green with checkmark
- Error: red with warning icon
- Rounded-full, px-3 py-1, text-sm

---

## Icons
**Library**: Heroicons (via CDN)
- Upload: cloud-arrow-up
- Processing: cog-6-tooth (animated spin)
- Success: check-circle
- Download: arrow-down-tray
- Play: play-circle
- Settings: adjustments-horizontal

---

## Images
**Hero Section**: Not applicable (utility app)

**Upload Zone Illustration**: 
- Video upload icon (cloud with upward arrow and video symbol)
- Centered in drag-and-drop area
- Subtle gray tone matching theme

**Empty States**: 
- Illustration when no videos uploaded
- Processing complete celebration visual

---

## Animations
**Minimal approach**:
- Progress bar smooth fill (transition-all duration-300)
- Stage transitions fade (opacity changes)
- Upload zone scale on drag-over (scale-105)
- Success checkmark draw animation (once)
- NO scroll animations, NO excessive motion

---

## Key UX Patterns
- Auto-save configuration preferences
- Clear error messages with recovery actions
- Confirmation dialogs for destructive actions
- Keyboard shortcuts for power users
- Mobile-responsive (stack columns on small screens)
- Loading skeletons while processing