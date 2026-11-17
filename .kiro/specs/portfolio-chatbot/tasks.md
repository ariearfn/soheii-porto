# Implementation Plan: Portfolio Chatbot

## Overview

Implement an AI-powered floating chat widget for the Nuxt 4 portfolio site. The feature consists of: TypeScript types, a `useChatbot` composable managing all state and streaming logic, a Nitro server route calling the Anthropic Claude API, three Vue components (`ChatMessage`, `ChatWindow`, `ChatWidget`), and property-based + unit tests using fast-check and Vitest.

## Tasks

- [x] 1. Project setup and configuration
  - [x] 1.1 Install dependencies and configure environment
    - Run `npm install @anthropic-ai/sdk` to add the Anthropic SDK as a production dependency
    - Run `npm install --save-dev fast-check` to add fast-check for property-based testing
    - Add `runtimeConfig: { anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '' }` to `nuxt.config.ts`
    - Create `.env` file (if not present) with `ANTHROPIC_API_KEY=` placeholder; ensure `.env` is in `.gitignore`
    - _Requirements: 4.1, 6.4_

  - [x] 1.2 Verify Vitest is available or configure it for the project
    - Check if `vitest` is already in `devDependencies`; if not, run `npm install --save-dev vitest @vitejs/plugin-vue`
    - Add a `vitest.config.ts` (or `vitest.config.mts`) at the project root that resolves Nuxt aliases (`#imports`, `~`) so composable and server tests can import without the full Nuxt runtime
    - Create the `tests/unit/` and `tests/property/` directories with `.gitkeep` files to establish the test structure
    - _Requirements: (testing infrastructure)_

- [x] 2. TypeScript types
  - [x] 2.1 Create `app/types/chatbot.ts` with all shared interfaces
    - Define `MessageRole = 'user' | 'assistant' | 'error'`
    - Define `Message` interface: `id: string`, `role: MessageRole`, `content: string`, `timestamp: number`
    - Define `PersistedMessage` interface: `role: 'user' | 'assistant'`, `content: string`, `timestamp: number`
    - Define `ChatState`, `ChatRequestBody`, and `ChatErrorResponse` interfaces as specified in the design
    - _Requirements: 3.2, 4.5, 7.1, 7.3_

- [x] 3. Server route
  - [x] 3.1 Create `server/api/chat.post.ts` with request validation
    - Import `Anthropic` from `@anthropic-ai/sdk` and Nitro helpers (`defineEventHandler`, `readBody`, `createError`, `sendStream`, `setHeader`, `useRuntimeConfig`)
    - Implement `validateBody(body: unknown): ChatRequestBody` — checks body is an object, `messages` is an array of ≤ 50 items, each item has `role ∈ ['user', 'assistant']` and a non-empty string `content`; throws `createError({ statusCode: 400 })` on any violation
    - Guard against missing `ANTHROPIC_API_KEY` with an HTTP 500 error
    - _Requirements: 4.5, 6.3, 6.4_

  - [x] 3.2 Add system prompt and streaming response to `server/api/chat.post.ts`
    - Define `SYSTEM_PROMPT` constant with Arie's full professional background (name, role, 5+ years experience, Vue.js/Nuxt.js/Tailwind CSS/React Native stack, PT Railink and TaraTech work history, SSO Integration Platform/POS Ticketing System/Monitoring Dashboard projects, UII 2020 education, Jakarta location, ariearfn@gmail.com contact, linkedin.com/in/ariearifin/)
    - Call `client.messages.stream({ model: 'claude-3-5-haiku-20241022', max_tokens: 1024, system: SYSTEM_PROMPT, messages })` inside a try/catch that mirrors Claude's status code on error
    - Pipe the Anthropic `AsyncIterable` into a `ReadableStream` using `TextEncoder`, emitting `data: <text>\n\n` SSE lines for each `content_block_delta` event and `data: [DONE]\n\n` on completion; emit `data: [ERROR] <json>\n\n` on stream error
    - Set `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive` headers and return `sendStream(event, readable)`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.6, 5.1, 6.3_

  - [ ]* 3.3 Write property tests for server route validation (Properties 5 & 6)
    - **Property 5: Server route validation — invalid bodies return HTTP 400**
    - **Validates: Requirements 4.5**
    - **Property 6: Server route error mirroring — Claude errors are forwarded**
    - **Validates: Requirements 6.3**
    - Create `tests/property/server.property.test.ts`; use `fc.array`, `fc.record`, `fc.integer` arbitraries to generate invalid bodies (>50 messages, missing `role`/`content`, wrong `role` values) and assert the route throws a 400 error; mock the Anthropic SDK to return various 4xx/5xx status codes and assert the route mirrors them
    - _Requirements: 4.5, 6.3_

  - [ ]* 3.4 Write unit tests for server route
    - Create `tests/unit/chat.route.test.ts`
    - Test: missing `ANTHROPIC_API_KEY` → HTTP 500
    - Test: valid body with mocked Anthropic SDK → SSE stream with `data: [DONE]` at end
    - Test: Claude API error → mirrored status code and `error` field in response
    - Test: body with 51 messages → HTTP 400
    - _Requirements: 4.5, 6.3, 6.4_

- [-] 4. Checkpoint — server route complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. `useChatbot` composable
  - [x] 5.1 Implement localStorage helpers in `app/composables/useChatbot.ts`
    - Import `Message`, `PersistedMessage` from `~/types/chatbot`
    - Define `STORAGE_KEY = 'portfolio-chatbot-history'` and `MAX_MESSAGES = 100`
    - Implement `loadFromStorage(): PersistedMessage[]` — reads `localStorage.getItem(STORAGE_KEY)`, parses JSON inside try/catch, validates each item has `role ∈ ['user', 'assistant']` and non-empty string `content`; returns empty array on any failure
    - Implement `saveToStorage(msgs: Message[]): void` — filters out `role === 'error'` messages, maps to `PersistedMessage`, slices to last 100, serializes to JSON, writes to localStorage inside try/catch (silent failure)
    - _Requirements: 7.1, 7.2, 7.4, 7.5, 7.6_

  - [x] 5.2 Implement state and actions in `app/composables/useChatbot.ts`
    - Define reactive state: `messages = ref<Message[]>([])`, `isOpen = ref(false)`, `isStreaming = ref(false)`, `streamingContent = ref('')`, `error = ref<string | null>(null)`
    - Implement `toggleOpen()`: toggles `isOpen.value`
    - Implement `clearHistory()`: sets `messages.value = []`, calls `localStorage.removeItem(STORAGE_KEY)` inside try/catch
    - Call `loadFromStorage()` inside `onMounted`, mapping each `PersistedMessage` to a `Message` with a fresh `crypto.randomUUID()` id
    - Return all state as `readonly(...)` refs plus `toggleOpen`, `sendMessage`, `clearHistory`
    - _Requirements: 2.1, 2.5, 8.1, 8.2, 8.3, 8.4_

  - [x] 5.3 Implement `sendMessage(text: string)` in `app/composables/useChatbot.ts`
    - Validate: return early if `text.trim().length === 0` or `text.length > 2000`
    - Append user `Message` (with `crypto.randomUUID()`, `role: 'user'`, trimmed content, `Date.now()`) to `messages.value`
    - Call `saveToStorage(messages.value)`
    - Set `isStreaming.value = true`, `streamingContent.value = ''`, `error.value = null`
    - Use native `fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: last50 }) })` — last50 is the last 50 messages mapped to `{ role, content }`
    - On non-ok response: parse JSON error body, append `role: 'error'` message, set `isStreaming = false`
    - Read `response.body.getReader()`, decode with `TextDecoder`, parse SSE lines (`data: <text>`, `data: [DONE]`, `data: [ERROR] <json>`), accumulate into `streamingContent.value`
    - On `[DONE]` or reader exhaustion: append final assistant `Message`, call `saveToStorage`, set `isStreaming = false`, clear `streamingContent`
    - On `[ERROR]` or fetch exception: append `role: 'error'` message, set `isStreaming = false`
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 6.1, 6.2_

  - [ ]* 5.4 Write property tests for localStorage helpers (Properties 1 & 2)
    - **Property 1: localStorage round-trip preserves message history**
    - **Validates: Requirements 7.1, 7.2, 7.3**
    - **Property 2: Invalid localStorage data always yields empty history**
    - **Validates: Requirements 7.4, 7.5**
    - Create `tests/property/localStorage.property.test.ts`; use `fc.record({ role: fc.constantFrom('user', 'assistant'), content: fc.string({ minLength: 1 }), timestamp: fc.integer({ min: 0 }) })` to generate valid messages and assert round-trip equality; use `fc.oneof(fc.string(), fc.array(fc.record({ role: fc.string(), content: fc.anything() })))` to generate invalid payloads and assert `loadFromStorage` returns `[]`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

  - [ ]* 5.5 Write property tests for input validation and state (Properties 3, 4, 7, 8, 9)
    - **Property 3: Input validation — send button state matches non-whitespace content**
    - **Validates: Requirements 3.4, 3.6, 3.8**
    - **Property 4: Valid message submission appends to history**
    - **Validates: Requirements 3.2**
    - **Property 7: Streaming disables all action controls**
    - **Validates: Requirements 5.3, 8.5**
    - **Property 8: Clear history is idempotent — always results in empty history**
    - **Validates: Requirements 8.2, 8.4**
    - **Property 9: Error responses produce a visually distinct error message in history**
    - **Validates: Requirements 6.1, 6.2**
    - Create `tests/property/validation.property.test.ts` for Properties 3 & 4 (extract and test the `canSubmit` predicate and the user-message-append logic in isolation)
    - Create `tests/property/chatState.property.test.ts` for Properties 7, 8, 9 (mock `fetch` to return streaming/error responses and assert composable state)
    - _Requirements: 3.2, 3.4, 3.6, 5.3, 6.1, 6.2, 8.2, 8.4, 8.5_

  - [ ]* 5.6 Write unit tests for `useChatbot` composable
    - Create `tests/unit/chatbot.composable.test.ts`
    - Test: initial state — `isOpen === false`, `messages === []`, `isStreaming === false`
    - Test: `toggleOpen` cycles open → closed → open
    - Test: `sendMessage` with whitespace-only string does not append a message
    - Test: `sendMessage` with >2000 char string does not append a message
    - Test: `clearHistory` empties messages and removes localStorage key
    - Test: `clearHistory` on already-empty history produces no observable change
    - Test: `loadFromStorage` on mount restores persisted messages with new UUIDs
    - Test: localStorage write failure is silently swallowed
    - _Requirements: 2.5, 3.4, 3.6, 3.8, 7.2, 7.6, 8.2, 8.3, 8.4_

- [-] 6. Checkpoint — composable complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 7. Vue components
  - [~] 7.1 Create `app/components/ChatMessage.vue`
    - Accept props: `message: Message`, `isStreaming?: boolean` (default `false`)
    - User message: `flex justify-end` wrapper, `max-w-[80%] rounded-2xl rounded-br-sm px-4 py-2.5 bg-primary text-primary-foreground text-sm` bubble
    - Assistant message: `flex justify-start gap-2` wrapper with a `w-7 h-7 rounded-full bg-secondary` avatar containing `<Bot class="w-4 h-4" />` from `lucide-vue-next`; bubble uses `bg-secondary text-secondary-foreground`
    - While `isStreaming && !message.content`: show three bouncing dots (`animate-bounce` with 0ms/150ms/300ms delays)
    - While `isStreaming && message.content`: show content plus a `w-0.5 h-4 bg-current animate-pulse` cursor
    - Error message (`role === 'error'`): `flex justify-center` wrapper, `bg-destructive/10 border border-destructive/20 text-destructive rounded-lg px-3 py-2` bubble with `<AlertCircle class="w-3.5 h-3.5" />` icon
    - _Requirements: 5.1, 5.2, 6.1_

  - [ ]* 7.2 Write unit tests for `ChatMessage.vue`
    - Create `tests/unit/ChatMessage.test.ts`
    - Test: user message renders right-aligned with `bg-primary`
    - Test: assistant message renders left-aligned with Bot avatar
    - Test: `isStreaming=true` with empty content shows loading dots
    - Test: `isStreaming=true` with content shows text and cursor
    - Test: error role renders with `AlertCircle` icon and destructive styling
    - _Requirements: 5.1, 5.2, 6.1_

  - [~] 7.3 Create `app/components/ChatWindow.vue`
    - Accept props: `messages: Message[]`, `isStreaming: boolean`, `streamingContent: string`, `error: string | null`
    - Emit: `send(text: string)`, `clear()`
    - Container: `w-80 sm:w-96 h-[480px] flex flex-col rounded-2xl border bg-background shadow-2xl overflow-hidden`
    - Header: title "Ask about Arie" + `<Trash2 />` clear button (disabled while `isStreaming`) using shadcn `Button` with `variant="ghost" size="icon"`
    - Message list: `ref="scrollContainer"` div with `flex-1 overflow-y-auto p-4 space-y-3`; render `<ChatMessage v-for="msg in messages" :key="msg.id" :message="msg" />`; render streaming bubble `<ChatMessage v-if="isStreaming" :message="{ id: 'streaming', role: 'assistant', content: streamingContent, timestamp: 0 }" :is-streaming="true" />`
    - Auto-scroll: use `watch` on `messages` and `streamingContent` to call `scrollContainer.value?.scrollTo({ top: scrollContainer.value.scrollHeight, behavior: 'smooth' })`
    - Input area: `<textarea>` with `v-model="inputText"`, `@keydown.enter.exact.prevent="handleSubmit"`, `maxlength="2001"`, `rows="1"`, `resize-none`, disabled while `isStreaming`; inline error span when `inputText.length > 2000`; send `<Button>` with `<Send class="w-4 h-4" />` disabled when `!canSubmit || isStreaming`
    - `canSubmit` computed: `inputText.trim().length > 0 && inputText.length <= 2000`
    - `handleSubmit`: emit `send(inputText.trim())` and clear `inputText` if `canSubmit`
    - _Requirements: 1.1, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8, 5.1, 5.2, 5.3, 5.4, 5.5, 8.1, 8.5_

  - [~] 7.4 Create `app/components/ChatWidget.vue`
    - Mount `useChatbot()` composable — this component owns all chatbot state
    - Container: `<div class="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">`
    - Render `<ChatWindow v-if="isOpen" :messages="messages" :is-streaming="isStreaming" :streaming-content="streamingContent" :error="error" @send="sendMessage" @clear="clearHistory" />`
    - Toggle button: `min-w-[44px] min-h-[44px]` rounded-full button with `@click="toggleOpen"`, `aria-label="Open chat"` when closed / `"Close chat"` when open; show `<MessageCircle />` when closed, `<X />` when open (both from `lucide-vue-next`)
    - Use `z-40` to stay above page content but below any `z-50` navbar
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.4, 2.5_

  - [~] 7.5 Mount `ChatWidget` in `app/app.vue`
    - Add `<ChatWidget />` alongside `<NuxtPage />` in the template so the widget appears on every page
    - Import is auto-resolved by Nuxt's component auto-import; no explicit import needed
    - _Requirements: 1.1, 1.2_

- [~] 8. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at logical boundaries
- Property tests validate universal correctness properties across arbitrary inputs (fast-check, ≥100 runs each)
- Unit tests validate specific examples and edge cases
- The design document uses TypeScript throughout — no language selection was needed
- `@anthropic-ai/sdk` must be in `dependencies` (not `devDependencies`) since it runs server-side at runtime
- `fast-check` goes in `devDependencies` since it is test-only
- The `.env` file must never be committed; verify `.gitignore` includes it before the first commit

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1", "5.1"] },
    { "id": 3, "tasks": ["3.2", "5.2"] },
    { "id": 4, "tasks": ["3.3", "3.4", "5.3"] },
    { "id": 5, "tasks": ["5.4", "5.5", "5.6", "7.1"] },
    { "id": 6, "tasks": ["7.2", "7.3"] },
    { "id": 7, "tasks": ["7.4"] },
    { "id": 8, "tasks": ["7.5"] }
  ]
}
```
