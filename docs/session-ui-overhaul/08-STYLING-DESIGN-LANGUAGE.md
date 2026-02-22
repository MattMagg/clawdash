# 08 — Styling & Design Language

## Design Direction

**Operator command center.** Not a consumer chatbot. Information density is a feature, not a bug. The aesthetic is utilitarian precision — think Bloomberg Terminal meets Linear, not ChatGPT.

Dark-only. No light mode. The zinc-950 base is correct and stays.

## Color Tokens

All colors use Tailwind's zinc palette as base, with semantic accent colors for specific roles.

### Role Colors

| Role | Primary | Background | Border | Use |
|------|---------|-----------|--------|-----|
| User | `zinc-200` | `zinc-900/50` | `zinc-800` | User message bubbles |
| Assistant | `blue-400` | `blue-950/20` | `blue-900/30` | Assistant messages, avatar |
| System | `amber-500` | `amber-950/30` | `amber-900/30` | System messages |
| Streaming | `blue-400` | `zinc-900/50` | `zinc-800` | Active streaming, pulsing elements |

### Semantic Colors

| Semantic | Color | Use |
|----------|-------|-----|
| Thinking | `purple-400/70` | Thinking block icons, active indicators |
| Tool execution | `emerald-400` | Tool call headers, success states |
| Tool error | `red-400` | Failed tool results |
| Delegation | `indigo-400` | Sub-agent blocks, delegation indicators |
| Approval | `amber-400` | HITL approval cards |
| Accent (interactive) | `indigo-500` | Focus rings, active toggles, primary actions |
| Connected | `emerald-500` | Gateway connected indicator |
| Disconnected | `red-500` | Gateway offline indicator |

### Surface Hierarchy

```
Layer 0 (background):  bg-zinc-950
Layer 1 (panels):      bg-zinc-900/30 or bg-zinc-900/50
Layer 2 (cards):        bg-zinc-900/60 or bg-zinc-800/50
Layer 3 (interactive):  bg-zinc-800 (hover: bg-zinc-700)
Layer 4 (elevated):     bg-zinc-700 (active states, selected items)
```

## Typography

### Font Stack

Keep the system font stack. Do NOT add custom fonts — this is an operator tool where performance matters more than brand expression.

```css
font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
```

Monospace for code and technical content:
```css
font-family: "SF Mono", "Cascadia Code", "JetBrains Mono", "Fira Code", monospace;
```

### Scale

| Element | Size | Weight | Color |
|---------|------|--------|-------|
| Page title | `text-lg` (18px) | `font-semibold` | `text-zinc-50` |
| Section header | `text-sm` (14px) | `font-semibold` | `text-zinc-200` |
| Body text (messages) | `text-sm` (14px) | `font-normal` | `text-zinc-300` |
| Label | `text-xs` (12px) | `font-medium` | `text-zinc-400` |
| Badge / meta | `text-[10px]` (10px) | `font-medium` | `text-zinc-500` |
| Code (inline) | `text-sm` (14px) | `font-normal` | `text-emerald-400` on `bg-zinc-800` |
| Code (block) | `text-xs` (12px) | `font-normal` | syntax-highlighted on `bg-zinc-900` |
| Thinking text | `text-xs` (12px) | `font-normal` italic | `text-zinc-500` monospace |

### Line Height

- Messages: `leading-relaxed` (1.625)
- Code blocks: `leading-snug` (1.375)
- Labels and badges: `leading-none` (1.0)

## Motion

### Principles

1. **Functional only.** No decorative animations. Every motion communicates state change.
2. **Fast defaults.** 150ms for interactions, 200ms for expansions, 300ms for layout shifts.
3. **Ease curves:** `ease-out` for entrances, `ease-in` for exits, `ease-in-out` for state toggles.

### Specific Animations

| Element | Animation | Duration | Easing |
|---------|-----------|----------|--------|
| Message entry | `opacity-0 → 1, translateY(8px) → 0` | 200ms | ease-out |
| Streaming cursor | `animate-pulse` (opacity cycle) | 1000ms | built-in |
| Streaming dots | `animate-pulse` with staggered delay (0, 150ms, 300ms) | 1000ms | built-in |
| Tool result expand | `grid-template-rows: 0fr → 1fr` | 200ms | ease-in-out |
| Thinking block expand | `grid-template-rows: 0fr → 1fr` | 200ms | ease-in-out |
| Panel show/hide | `width: 0 → 320px` + `opacity: 0 → 1` | 200ms | ease-out |
| Scroll-to-bottom button | `opacity-0 → 1, scale(0.95) → 1` | 150ms | ease-out |
| Toast notification | `translateY(100%) → 0` | 300ms | ease-out |
| Hover actions | `opacity-0 → 1` | 150ms | ease-out |

### CSS Animation Utility

```css
/* Add to globals.css */
@keyframes message-enter {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-message-enter {
  animation: message-enter 200ms ease-out;
}
```

### No Framer Motion

Do not add Framer Motion as a dependency. All animations are achievable with CSS transitions and the `grid-template-rows` trick for expand/collapse:

```css
.collapsible {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 200ms ease-in-out;
}
.collapsible.open {
  grid-template-rows: 1fr;
}
.collapsible > div {
  overflow: hidden;
}
```

## Spatial Rules

### Content Width

- Message feed: `max-w-3xl mx-auto` (768px) — matches current transcript width.
- Composer: `max-w-3xl mx-auto` — aligned with feed.
- Right panel: `w-80` (320px) — collapsible.

### Spacing

- Message vertical gap: `py-6` (24px) between messages — matches current.
- Section padding: `px-4` horizontal, `py-4` vertical.
- Card internal padding: `p-3` (12px) for compact cards (tools, thinking), `p-4` (16px) for larger cards.
- Icon-to-text gap: `gap-2` (8px).

### Borders

Single-pixel borders throughout: `border border-zinc-800`. No double borders, no shadows on cards (shadows reserved for elevated floating elements like the scroll button and popovers).

### Avatar Sizing

- Message avatars: `h-8 w-8` (32px) — keep current size.
- `ring-1 ring-zinc-700` for definition against dark background.

## Code Blocks

```
┌─ language badge ──────────────────── [Copy] ┐
│                                              │
│  highlighted code content                    │
│  with line numbers (optional, off by default)│
│                                              │
└──────────────────────────────────────────────┘
```

- Background: `bg-zinc-900`
- Border: `border border-zinc-800`
- Rounded: `rounded-lg`
- Language badge: top-left, `text-[10px] text-zinc-500 uppercase`
- Copy button: top-right, visible on hover, `opacity-0 group-hover:opacity-100`
- Syntax theme: Use `highlight.js` with a custom zinc-based dark theme or `github-dark-dimmed`

## Responsive Breakpoints

| Breakpoint | Layout Change |
|-----------|---------------|
| < 768px | Right panel always hidden. Sidebar collapses to icon rail. |
| 768–1279px | Right panel hidden by default, togglable. Full sidebar. |
| >= 1280px | Right panel visible by default. Full sidebar. |

The session workspace is not designed for mobile. Minimum supported width: 768px. Below that, show a "Use desktop for full experience" message.
