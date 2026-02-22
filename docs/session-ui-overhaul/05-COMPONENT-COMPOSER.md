# 05 — Component Spec: Composer

## Current State

`controls-bar.tsx` — 220 lines. Textarea with "Basic"/"Deep Think" buttons, Abort, Send.

## Target State

A unified composer that provides full parity with the pre-session form (`/sessions` page), adapted for mid-conversation use.

## Layout

```
┌──────────────────────────────────────────────────────────────┐
│ ┌──────────────────────────────────────────────────────────┐ │
│ │                                                          │ │
│ │  Textarea (auto-resize, min 60px, max 300px)             │ │
│ │  placeholder: "Message agent..."                         │ │
│ │                                                          │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│  [attachment chips if any]                                   │
│                                                              │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 📎  │ 🧠 Default │ Low │ Med │ High │   [model ▾]  [➤] │ │
│ └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

## File: `src/components/sessions/composer.tsx`

Replaces `controls-bar.tsx`.

### Props

```typescript
interface ComposerProps {
  sessionKey: string;
  currentModel?: string;      // From session metadata
  currentThinkingLevel?: string;
}
```

### Internal State

```typescript
const [message, setMessage] = useState("");
const [model, setModel] = useState<string | undefined>(undefined); // undefined = use session default
const [thinkingLevel, setThinkingLevel] = useState<string>(""); // "" = default
const [attachments, setAttachments] = useState<File[]>([]);
const [isExpanded, setIsExpanded] = useState(false); // Show advanced options
```

### Behaviors

**Textarea:**
- Enter sends (unless Shift held). Shift+Enter inserts newline.
- Auto-resizes vertically up to `max-h-[300px]`.
- Disabled when `isSending` or gateway offline.
- `Cmd+Enter` always sends regardless of shift state.

**Thinking Level Selector:**
- Segmented control with 4 options: Default, Low, Medium, High.
- Visually indicates current session-level setting (from `currentThinkingLevel` prop) vs per-message override.
- Per-message override passes `thinkingLevel` to `sendMessage()`.
- Does NOT call `sessions.patch` — that was the old pattern. New pattern: pass as send-time param.

**Model Selector:**
- Compact dropdown (Popover + Command from shadcn).
- Shows current model as a badge: e.g., `sonnet-4.6`.
- Options loaded from `trpc.system.models` or hardcoded fallback list matching pre-session form.
- `undefined` means "use agent default" — shown as "Auto" in the dropdown.

**Attachments:**
- Click 📎 icon or drag-drop onto textarea.
- Hidden `<input type="file" multiple>` triggered by icon click.
- Chips show filename + X to remove.
- Files converted to base64 payloads on send (same as pre-session form).
- Max file display: 5 chips, then "+N more" overflow.

**Send Button:**
- Right-aligned, prominent.
- Shows ➤ icon (ArrowUp from Lucide) when ready.
- Shows spinner when `isSending`.
- Shows ⬛ (Square/Stop icon) when `stream.isStreaming` — clicking triggers `abortRun()`.
- Keyboard shortcut: Enter (non-shifted).

**Error Display:**
- If `error` is set, shows a dismissible red bar above the composer (same as current).

### Integration

Composer uses `useSessionStreamContext()` to call `sendMessage()` and `abortRun()`. It does NOT manage its own mutations — the provider handles that.

```typescript
const { sendMessage, abortRun, isSending, stream, error, clearError } = useSessionStreamContext();

const handleSend = () => {
  if (!message.trim()) return;
  sendMessage(message.trim(), {
    model: model || undefined,
    thinkingLevel: thinkingLevel || undefined,
    attachments: processedAttachments,
  });
  setMessage("");
  setAttachments([]);
};
```

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Enter` | Send message |
| `Shift+Enter` | New line |
| `Cmd+Enter` | Force send (even if Shift held) |
| `Escape` | Clear input / blur textarea |
| `Cmd+Shift+A` | Open file picker |

### Styling

```
- Container: rounded-2xl border border-zinc-700 bg-zinc-900/60 shadow-sm
- Focus state: border-zinc-500 ring-1 ring-zinc-500
- Action bar: border-t border-zinc-800/60 bg-zinc-900/40 px-3 py-2
- Thinking selector: inline segmented control with indigo-500/20 active state
- Model badge: text-xs bg-zinc-800 border border-zinc-700 rounded-md px-2 py-0.5
- Send button: bg-zinc-100 text-zinc-900 rounded-lg (same as current)
- Streaming state: Send button becomes red-tinted stop button
```

### Abort UX

When streaming is active:
1. Send button transforms to Stop button (red accent, square icon).
2. Textarea is NOT disabled — user can type their next message while agent responds.
3. Clicking Stop calls `abortRun()`.
4. The streaming message shows an "[Aborted]" indicator.

### Accessibility

- `aria-label` on all icon buttons
- Textarea has proper label association
- Segmented control uses `role="radiogroup"` with `role="radio"` on each option
- File input is screen-reader accessible via the 📎 button's label
