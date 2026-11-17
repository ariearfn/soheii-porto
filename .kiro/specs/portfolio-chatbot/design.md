# Design Document: Portfolio Chatbot

## Overview

The portfolio chatbot is an AI-powered floating chat widget embedded in Arie Arifin's Nuxt 4 portfolio site. It lets visitors ask questions about Arie's skills, experience, and projects and receive streamed responses from Anthropic Claude. The feature is self-contained: a Vue 3 composable manages all state, a Nitro server route handles the Claude API call, and localStorage provides cross-session persistence.

### Key Design Decisions

- **Composable-first state**: All chatbot state lives in `useChatbot.ts`. Components are thin presentational wrappers. This keeps logic testable in isolation.
- **Fetch + ReadableStream for streaming**: The client uses the native Fetch API with `ReadableStream` to consume the SSE-style stream from Nitro. No additional streaming library is needed.
- **Nitro `sendStream`**: The server route pipes the Anthropic SDK's async iterable into a `ReadableStream` and returns it via Nitro's `sendStream` helper, keeping the response fully streaming end-to-end.
- **Graceful localStorage**: All localStorage access is wrapped in try/catch. The composable never throws on storage failure; it degrades silently to in-memory state.
- **Component placement in `app.vue`**: `ChatWidget` is mounted directly in `app/app.vue` alongside `<NuxtPage />` so it appears on every page without requiring a layout file.

---

## Architecture

### Component Tree

```
app/app.vue
├── <NuxtPage />          ← existing pages
└── <ChatWidget />        ← new: floating container (fixed position)
    ├── <ChatWindow />    ← new: expandable panel (v-if="isOpen")
    │   ├── <ChatMessage v-for="msg in messages" />  ← new: message bubble
    │   ├── streaming message bubble (inline, while streaming)
    │   └── input area (textarea + send button + clear button)
    └── toggle button (always visible)
```

### Data Flow

```
Visitor types message
        │
        ▼
useChatbot.sendMessage(text)
        │
        ├─► validate input (trim, length check)
        ├─► append user Message to messages[]
        ├─► persist to localStorage
        ├─► set isStreaming = true
        │
        ▼
POST /api/chat  ←── { messages: last 50, model, max_tokens }
        │
        ▼
server/api/chat.post.ts
        │
        ├─► validate request body (zod/manual)
        ├─► build system prompt
        ├─► call Anthropic SDK (stream: true)
        ├─► pipe AsyncIterable → ReadableStream
        └─► sendStream(event, stream)
        │
        ▼
Client ReadableStream reader
        │
        ├─► decode each chunk (TextDecoder)
        ├─► parse SSE lines → extract text delta
        ├─► append to streamingContent ref
        ├─► auto-scroll message list
        │
        ▼
Stream complete / error
        │
        ├─► append final assistant Message to messages[]
        ├─► persist to localStorage
        └─► set isStreaming = false
```

### Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant V as Visitor
    participant CW as ChatWidget/useChatbot
    participant N as Nitro /api/chat
    participant A as Anthropic Claude

    V->>CW: types message, presses Enter
    CW->>CW: validate & append user message
    CW->>CW: persist to localStorage
    CW->>N: POST /api/chat { messages }
    N->>N: validate body, build system prompt
    N->>A: messages.stream({ system, messages })
    A-->>N: SSE token stream
    N-->>CW: ReadableStream (text/event-stream)
    loop each token
        CW->>CW: append token to streamingContent
        CW->>CW: auto-scroll
    end
    CW->>CW: finalize assistant message
    CW->>CW: persist to localStorage
    CW->>V: display complete response
```

---

## Components and Interfaces

### `app/components/ChatWidget.vue`

The outermost container. Renders as a `fixed bottom-6 right-6 z-40` element. Mounts `useChatbot` and passes state/actions down to `ChatWindow`. Renders the toggle button unconditionally.

**Props**: none (owns the composable)

**Template structure**:
```
<div class="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
  <ChatWindow v-if="isOpen" ... />
  <button
    @click="toggleOpen"
    aria-label="Open chat" / "Close chat"
    class="min-w-[44px] min-h-[44px] ..."
  >
    <MessageCircle v-if="!isOpen" />
    <X v-else />
  </button>
</div>
```

**Responsibilities**:
- Mount `useChatbot` composable
- Toggle `isOpen` state
- Pass all state and actions to `ChatWindow` via props/emits
- Ensure the widget stays above page content (`z-40`) but below the navbar (`z-50`)

---

### `app/components/ChatWindow.vue`

The expandable chat panel. Rendered only when `isOpen` is true. Positioned above the toggle button using flex column layout.

**Props**:
```ts
interface ChatWindowProps {
  messages: Message[]
  isStreaming: boolean
  streamingContent: string
  error: string | null
}
```

**Emits**: `send(text: string)`, `clear()`

**Template structure**:
```
<div class="w-80 sm:w-96 h-[480px] flex flex-col rounded-2xl border bg-background shadow-2xl overflow-hidden">
  <!-- Header -->
  <div class="flex items-center justify-between px-4 py-3 border-b">
    <span>Ask about Arie</span>
    <Button variant="ghost" size="icon" @click="$emit('clear')" :disabled="isStreaming">
      <Trash2 />
    </Button>
  </div>

  <!-- Message list -->
  <div ref="scrollContainer" class="flex-1 overflow-y-auto p-4 space-y-3">
    <ChatMessage v-for="msg in messages" :key="msg.id" :message="msg" />
    <!-- Streaming bubble -->
    <ChatMessage v-if="isStreaming" :message="streamingMessage" :is-streaming="true" />
    <!-- Error message -->
    <div v-if="error" class="...error styles...">{{ error }}</div>
  </div>

  <!-- Input area -->
  <div class="border-t p-3">
    <div class="relative">
      <textarea
        v-model="inputText"
        @keydown.enter.exact.prevent="handleSubmit"
        :disabled="isStreaming"
        maxlength="2001"
        rows="1"
        placeholder="Ask me anything about Arie..."
        class="w-full resize-none ..."
      />
      <span v-if="inputText.length > 2000" class="text-destructive text-xs">
        Message too long ({{ inputText.length }}/2000)
      </span>
    </div>
    <Button @click="handleSubmit" :disabled="!canSubmit || isStreaming" size="sm">
      <Send class="w-4 h-4" />
    </Button>
  </div>
</div>
```

**Responsibilities**:
- Display message list with auto-scroll
- Show streaming bubble while `isStreaming` is true
- Validate input locally (`canSubmit` computed: `inputText.trim().length > 0 && inputText.length <= 2000`)
- Emit `send` and `clear` events up to the composable

---

### `app/components/ChatMessage.vue`

A single message bubble. Renders differently for `user` vs `assistant` roles and has a special streaming state.

**Props**:
```ts
interface ChatMessageProps {
  message: Message
  isStreaming?: boolean
}
```

**Template structure**:
```
<!-- User message: right-aligned, primary background -->
<div v-if="message.role === 'user'" class="flex justify-end">
  <div class="max-w-[80%] rounded-2xl rounded-br-sm px-4 py-2.5 bg-primary text-primary-foreground text-sm">
    {{ message.content }}
  </div>
</div>

<!-- Assistant message: left-aligned, muted background -->
<div v-else class="flex justify-start gap-2">
  <div class="w-7 h-7 rounded-full bg-secondary flex items-center justify-center shrink-0">
    <Bot class="w-4 h-4" />
  </div>
  <div class="max-w-[80%] rounded-2xl rounded-bl-sm px-4 py-2.5 bg-secondary text-secondary-foreground text-sm">
    <!-- Loading indicator -->
    <div v-if="isStreaming && !message.content" class="flex gap-1">
      <span class="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:0ms]" />
      <span class="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:150ms]" />
      <span class="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:300ms]" />
    </div>
    <span v-else>{{ message.content }}</span>
    <!-- Streaming cursor -->
    <span v-if="isStreaming && message.content" class="inline-block w-0.5 h-4 bg-current animate-pulse ml-0.5 align-middle" />
  </div>
</div>

<!-- Error message: full-width, destructive styling -->
<div v-if="message.role === 'error'" class="flex justify-center">
  <div class="flex items-center gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
    <AlertCircle class="w-3.5 h-3.5 shrink-0" />
    {{ message.content }}
  </div>
</div>
```

---

## Data Models

### TypeScript Interfaces

```ts
// app/types/chatbot.ts

export type MessageRole = 'user' | 'assistant' | 'error'

export interface Message {
  id: string           // crypto.randomUUID() — client-side only, not persisted
  role: MessageRole
  content: string
  timestamp: number    // Date.now()
}

// Persisted shape (subset of Message — id is regenerated on load)
export interface PersistedMessage {
  role: 'user' | 'assistant'  // error messages are never persisted
  content: string
  timestamp: number
}

export interface ChatState {
  messages: Message[]
  isOpen: boolean
  isStreaming: boolean
  streamingContent: string
  error: string | null
}

// Server route request body
export interface ChatRequestBody {
  messages: Array<{
    role: 'user' | 'assistant'
    content: string
  }>
}

// Server route error response
export interface ChatErrorResponse {
  error: string
  code?: string
}
```

### localStorage Schema

```
Key:   "portfolio-chatbot-history"
Value: JSON array of PersistedMessage[]

Example:
[
  { "role": "user", "content": "What is Arie's tech stack?", "timestamp": 1720000000000 },
  { "role": "assistant", "content": "Arie primarily works with...", "timestamp": 1720000001000 }
]
```

Constraints:
- Maximum 100 messages stored (slice to last 100 before writing)
- `error` role messages are excluded from persistence
- On read, each object is validated: must have `role` ∈ `["user", "assistant"]` and non-empty string `content`
- Any validation failure discards the entire stored value

---

## Composable: `app/composables/useChatbot.ts`

```ts
// Simplified interface — full implementation in tasks phase

export function useChatbot() {
  // State
  const messages = ref<Message[]>([])
  const isOpen = ref(false)
  const isStreaming = ref(false)
  const streamingContent = ref('')
  const error = ref<string | null>(null)

  // localStorage
  const STORAGE_KEY = 'portfolio-chatbot-history'
  const MAX_MESSAGES = 100

  function loadFromStorage(): void { /* read + validate */ }
  function saveToStorage(): void { /* write last 100, try/catch */ }

  // Actions
  function toggleOpen(): void { isOpen.value = !isOpen.value }

  async function sendMessage(text: string): Promise<void> {
    // 1. Validate
    // 2. Append user message
    // 3. Save to storage
    // 4. Set isStreaming = true
    // 5. Fetch /api/chat with ReadableStream reader
    // 6. Decode chunks, parse SSE, update streamingContent
    // 7. On complete: finalize assistant message, save, set isStreaming = false
    // 8. On error: append error message, re-enable inputs
  }

  function clearHistory(): void {
    messages.value = []
    try { localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
  }

  // Mount
  onMounted(() => loadFromStorage())

  return {
    messages: readonly(messages),
    isOpen: readonly(isOpen),
    isStreaming: readonly(isStreaming),
    streamingContent: readonly(streamingContent),
    error: readonly(error),
    toggleOpen,
    sendMessage,
    clearHistory,
  }
}
```

### Streaming Implementation Detail

The client uses the Fetch API directly (not `$fetch`) to access the raw `ReadableStream`:

```ts
const response = await fetch('/api/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages: last50 }),
})

if (!response.ok) {
  const data = await response.json()
  throw new Error(data.error ?? `HTTP ${response.status}`)
}

const reader = response.body!.getReader()
const decoder = new TextDecoder()

while (true) {
  const { done, value } = await reader.read()
  if (done) break
  const chunk = decoder.decode(value, { stream: true })
  // Parse SSE lines: "data: <text>\n\n"
  for (const line of chunk.split('\n')) {
    if (line.startsWith('data: ')) {
      const text = line.slice(6)
      if (text === '[DONE]') break
      streamingContent.value += text
    }
  }
}
```

---

## Server Route: `server/api/chat.post.ts`

### Request Validation

```ts
// Validates incoming body before touching the Anthropic SDK
function validateBody(body: unknown): ChatRequestBody {
  if (!body || typeof body !== 'object') throw createError({ statusCode: 400, message: 'Invalid request body' })
  const { messages } = body as Record<string, unknown>
  if (!Array.isArray(messages)) throw createError({ statusCode: 400, message: 'messages must be an array' })
  if (messages.length > 50) throw createError({ statusCode: 400, message: 'messages array exceeds 50 items' })
  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') throw createError({ statusCode: 400, message: 'Invalid message object' })
    if (!['user', 'assistant'].includes(msg.role)) throw createError({ statusCode: 400, message: 'Invalid message role' })
    if (typeof msg.content !== 'string' || msg.content.trim() === '') throw createError({ statusCode: 400, message: 'Message content must be a non-empty string' })
  }
  return body as ChatRequestBody
}
```

### System Prompt

```ts
const SYSTEM_PROMPT = `You are a helpful assistant for Arie Arifin's portfolio website.
You answer questions about Arie's professional background only.

About Arie:
- Full name: Arie Arifin
- Role: Frontend Developer
- Experience: 5+ years
- Primary tech stack: Vue.js, Nuxt.js, Tailwind CSS, React Native
- Work history:
  - PT Railink (current): Frontend Developer
  - TaraTech: Frontend Developer
- Key projects:
  - SSO Integration Platform
  - POS Ticketing System
  - Monitoring Dashboard
- Education: Bachelor of Informatics, Universitas Islam Indonesia (UII), 2020
- Location: Jakarta, Indonesia
- Contact email: ariearfn@gmail.com
- LinkedIn: linkedin.com/in/ariearifin/

Rules:
1. Only answer questions about Arie's skills, experience, projects, education, and contact information.
2. If asked about anything outside Arie's professional background, respond: "I can only answer questions about Arie's portfolio and professional background."
3. When asked about availability, hiring, or collaboration, always suggest contacting Arie at ariearfn@gmail.com or linkedin.com/in/ariearifin/.
4. Be concise, friendly, and professional.`
```

### Streaming Implementation

```ts
import Anthropic from '@anthropic-ai/sdk'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  if (!config.anthropicApiKey) {
    throw createError({ statusCode: 500, message: 'Server misconfiguration: missing API key' })
  }

  const body = await readBody(event)
  const { messages } = validateBody(body)

  const client = new Anthropic({ apiKey: config.anthropicApiKey })

  let stream: Anthropic.MessageStream
  try {
    stream = client.messages.stream({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages,
    })
  } catch (err: unknown) {
    const status = (err as { status?: number }).status ?? 500
    const message = (err as { message?: string }).message ?? 'Claude API error'
    throw createError({ statusCode: status, message })
  }

  // Convert Anthropic AsyncIterable to a ReadableStream of SSE
  const readable = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      try {
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(`data: ${event.delta.text}\n\n`))
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
        controller.close()
      } catch (err: unknown) {
        const status = (err as { status?: number }).status ?? 500
        const message = (err as { message?: string }).message ?? 'Stream error'
        controller.enqueue(encoder.encode(`data: [ERROR] ${JSON.stringify({ status, message })}\n\n`))
        controller.close()
      }
    },
  })

  setHeader(event, 'Content-Type', 'text/event-stream')
  setHeader(event, 'Cache-Control', 'no-cache')
  setHeader(event, 'Connection', 'keep-alive')
  return sendStream(event, readable)
})
```

---

## `nuxt.config.ts` Update

```ts
export default defineNuxtConfig({
  // ... existing config ...

  runtimeConfig: {
    // Server-only (not exposed to client)
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
  },
})
```

The `ANTHROPIC_API_KEY` environment variable must be set in `.env` (local) and in the deployment environment (Vercel). It is never exposed to the client bundle.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This feature uses [fast-check](https://fast-check.io/) for property-based testing (TypeScript-native, works with Vitest).

---

### Property 1: localStorage round-trip preserves message history

*For any* valid array of messages (each with a `role` of `"user"` or `"assistant"` and a non-empty string `content`), serializing the array to JSON and deserializing it via the `loadFromStorage` logic SHALL produce an array with identical `role`, `content`, and `timestamp` values.

**Validates: Requirements 7.1, 7.2, 7.3**

---

### Property 2: Invalid localStorage data always yields empty history

*For any* string that is either not valid JSON, or is valid JSON but contains message objects missing `role` or `content`, the `loadFromStorage` function SHALL return an empty array.

**Validates: Requirements 7.4, 7.5**

---

### Property 3: Input validation — send button state matches non-whitespace content

*For any* string `s`, the `canSubmit` predicate SHALL return `true` if and only if `s.trim().length > 0` AND `s.length <= 2000`.

**Validates: Requirements 3.4, 3.6, 3.8**

---

### Property 4: Valid message submission appends to history

*For any* non-empty, non-whitespace-only string with length ≤ 2000, calling `sendMessage` SHALL append exactly one new `user` message with that content to the messages array before the API call begins.

**Validates: Requirements 3.2**

---

### Property 5: Server route validation — invalid bodies return HTTP 400

*For any* request body where the `messages` array exceeds 50 items, or any message object is missing `role` or `content`, or `role` is not `"user"` or `"assistant"`, the Nitro route SHALL return an HTTP 400 response.

**Validates: Requirements 4.5**

---

### Property 6: Server route error mirroring — Claude errors are forwarded

*For any* HTTP error status code returned by the Anthropic SDK (4xx or 5xx), the Nitro route SHALL return a response with the same HTTP status code and a non-empty `error` string in the response body.

**Validates: Requirements 6.3**

---

### Property 7: Streaming disables all action controls

*For any* chat state where `isStreaming` is `true`, the send button, text input field, and clear history button SHALL all have the `disabled` attribute set, regardless of the current input text or message history content.

**Validates: Requirements 5.3, 8.5**

---

### Property 8: Clear history is idempotent — always results in empty history

*For any* messages array (including empty), calling `clearHistory` SHALL result in an empty messages array and the `portfolio-chatbot-history` key being absent from localStorage.

**Validates: Requirements 8.2, 8.4**

---

### Property 9: Error responses produce a visually distinct error message in history

*For any* HTTP error status code (400–599) returned by the `/api/chat` route, the `sendMessage` function SHALL append exactly one message with `role === "error"` to the messages array, and `isStreaming` SHALL be `false` after the error is handled.

**Validates: Requirements 6.1, 6.2**

---

## Error Handling

### Error Categories and Responses

| Scenario | Server behavior | Client behavior |
|---|---|---|
| `ANTHROPIC_API_KEY` not set | HTTP 500, `{ error: "Server misconfiguration: missing API key" }` | Error message in chat history |
| Request body invalid (missing fields, >50 messages) | HTTP 400, `{ error: "<reason>" }` | Error message in chat history |
| Claude API returns 4xx/5xx | Mirror Claude's status code, `{ error: "<message>" }` | Error message in chat history |
| Network failure (fetch throws) | N/A | Error message in chat history |
| Stream interrupted mid-response | SSE `[ERROR]` event with JSON payload | Error message appended, partial content preserved, inputs re-enabled |
| localStorage quota exceeded | N/A | Silent failure, in-memory state preserved |
| localStorage contains invalid JSON | N/A | Discard stored value, start with empty history |

### Error Message Design

Error messages in the chat history use a distinct visual treatment (see `ChatMessage.vue` above):
- Role: `"error"` (never persisted to localStorage)
- Background: `bg-destructive/10`
- Border: `border border-destructive/20`
- Text: `text-destructive`
- Icon: `<AlertCircle />` from lucide-vue-next
- Content: Human-readable message, e.g. "Something went wrong. Please try again."

### Stream Error Recovery

When the SSE stream contains a `[ERROR]` event, the client:
1. Parses the JSON payload to extract the error message
2. Discards any partial `streamingContent`
3. Appends an error `Message` to the history
4. Sets `isStreaming = false`
5. Re-enables the send button and input field

If the stream ends unexpectedly (no `[DONE]` and no `[ERROR]`), the client treats any accumulated `streamingContent` as a partial response, appends it as an assistant message with a note, and re-enables inputs.

---

## Testing Strategy

### Property-Based Testing Library

**[fast-check](https://fast-check.io/)** — TypeScript-native, integrates with Vitest, no additional setup beyond `npm install --save-dev fast-check`.

Each property test runs a minimum of **100 iterations** (fast-check default). Tests are tagged with a comment referencing the design property.

### Test File Structure

```
tests/
├── unit/
│   ├── chatbot.composable.test.ts   ← useChatbot logic (mocked localStorage + fetch)
│   ├── chat.route.test.ts           ← server/api/chat.post.ts (mocked Anthropic SDK)
│   └── ChatMessage.test.ts          ← component rendering
└── property/
    ├── localStorage.property.test.ts  ← Properties 1, 2
    ├── validation.property.test.ts    ← Properties 3, 4
    ├── server.property.test.ts        ← Properties 5, 6
    └── chatState.property.test.ts     ← Properties 7, 8, 9
```

### Property Test Examples

```ts
// Feature: portfolio-chatbot, Property 1: localStorage round-trip preserves message history
import fc from 'fast-check'
import { describe, it, expect } from 'vitest'

const messageArb = fc.record({
  role: fc.constantFrom('user', 'assistant'),
  content: fc.string({ minLength: 1 }),
  timestamp: fc.integer({ min: 0 }),
})

describe('localStorage round-trip', () => {
  it('preserves message history', () => {
    fc.assert(fc.property(fc.array(messageArb, { maxLength: 100 }), (messages) => {
      const serialized = JSON.stringify(messages)
      const deserialized = JSON.parse(serialized)
      expect(deserialized).toEqual(messages)
    }), { numRuns: 100 })
  })
})
```

```ts
// Feature: portfolio-chatbot, Property 3: send button state matches non-whitespace content
import fc from 'fast-check'

describe('canSubmit predicate', () => {
  it('returns true iff string has non-whitespace content and length <= 2000', () => {
    fc.assert(fc.property(fc.string(), (s) => {
      const result = canSubmit(s)
      const expected = s.trim().length > 0 && s.length <= 2000
      expect(result).toBe(expected)
    }), { numRuns: 200 })
  })
})
```

### Unit Test Coverage

Unit tests (example-based) cover:
- Initial state: `isOpen === false`, `messages === []`, `isStreaming === false`
- Toggle behavior: open → close → open
- Loading indicator shown before first token, replaced by text on first token
- Stream completion: inputs re-enabled, message appended
- Stream interruption: error message appended, inputs re-enabled
- `clearHistory` removes localStorage key
- `ANTHROPIC_API_KEY` missing → HTTP 500
- Claude API error → mirrored status code

### Integration Tests

- POST `/api/chat` with mocked Anthropic SDK returns a valid SSE stream
- POST `/api/chat` with invalid body returns HTTP 400
- End-to-end: mount `ChatWidget`, send a message, verify streaming message appears (using `msw` or `vi.mock` for fetch)
