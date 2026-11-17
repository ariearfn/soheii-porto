import { ref, readonly, onMounted } from 'vue'
import type { Message, PersistedMessage } from '~/types/chatbot'

const STORAGE_KEY = 'portfolio-chatbot-history'
const MAX_MESSAGES = 100

/**
 * Reads and validates persisted messages from localStorage.
 * Returns an empty array on any failure (missing key, invalid JSON, invalid shape).
 */
function loadFromStorage(): PersistedMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const valid = parsed.filter(
      (item): item is PersistedMessage =>
        item !== null &&
        typeof item === 'object' &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' &&
        item.content.length > 0,
    )

    // If any item failed validation, discard the entire stored value
    if (valid.length !== parsed.length) return []

    return valid
  } catch {
    return []
  }
}

/**
 * Persists messages to localStorage.
 * Filters out error messages, maps to PersistedMessage, slices to last MAX_MESSAGES.
 * Silently swallows any storage errors (e.g. quota exceeded, private browsing).
 */
function saveToStorage(msgs: Message[]): void {
  try {
    const persisted: PersistedMessage[] = msgs
      .filter((msg) => msg.role !== 'error')
      .map(({ role, content, timestamp }) => ({ role: role as 'user' | 'assistant', content, timestamp }))
      .slice(-MAX_MESSAGES)

    localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted))
  } catch {
    // Silent failure — in-memory state is preserved
  }
}

export function useChatbot() {
  // Reactive state
  const messages = ref<Message[]>([])
  const isOpen = ref(false)
  const isStreaming = ref(false)
  const streamingContent = ref('')
  const error = ref<string | null>(null)

  // Actions
  function toggleOpen(): void {
    isOpen.value = !isOpen.value
  }

  function clearHistory(): void {
    messages.value = []
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Silent failure
    }
  }

  async function sendMessage(text: string): Promise<void> {
    // 1. Validate input
    if (text.trim().length === 0 || text.length > 2000) return

    // 2. Append user message
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text.trim(),
      timestamp: Date.now(),
    }
    messages.value = [...messages.value, userMessage]

    // 3. Persist to localStorage
    saveToStorage(messages.value)

    // 4. Set streaming state
    isStreaming.value = true
    streamingContent.value = ''
    error.value = null

    // 5. Build last-50 message payload
    const last50 = messages.value
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-50)
      .map(({ role, content }) => ({ role: role as 'user' | 'assistant', content }))

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: last50 }),
      })

      // 6. Handle non-ok HTTP response
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`
        try {
          const data = await response.json()
          errorMessage = data.error ?? errorMessage
        } catch {
          // ignore JSON parse failure
        }
        messages.value = [
          ...messages.value,
          {
            id: crypto.randomUUID(),
            role: 'error',
            content: errorMessage,
            timestamp: Date.now(),
          },
        ]
        isStreaming.value = false
        return
      }

      // 7. Read the SSE stream
      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let done = false

      while (!done) {
        const { done: readerDone, value } = await reader.read()
        done = readerDone
        if (value) {
          const chunk = decoder.decode(value, { stream: true })
          for (const line of chunk.split('\n')) {
            if (!line.startsWith('data: ')) continue
            const text = line.slice(6)

            if (text === '[DONE]') {
              done = true
              break
            }

            if (text.startsWith('[ERROR] ')) {
              // Parse error payload and append error message
              let errorMessage = 'Something went wrong. Please try again.'
              try {
                const payload = JSON.parse(text.slice(8))
                errorMessage = payload.message ?? errorMessage
              } catch {
                // ignore JSON parse failure
              }
              messages.value = [
                ...messages.value,
                {
                  id: crypto.randomUUID(),
                  role: 'error',
                  content: errorMessage,
                  timestamp: Date.now(),
                },
              ]
              isStreaming.value = false
              streamingContent.value = ''
              return
            }

            // Accumulate streamed text
            streamingContent.value += text
          }
        }
      }

      // 8. Finalize: append assistant message, persist, reset streaming state
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: streamingContent.value,
        timestamp: Date.now(),
      }
      messages.value = [...messages.value, assistantMessage]
      saveToStorage(messages.value)
      isStreaming.value = false
      streamingContent.value = ''
    } catch {
      // 9. Handle fetch/network exceptions
      messages.value = [
        ...messages.value,
        {
          id: crypto.randomUUID(),
          role: 'error',
          content: 'Something went wrong. Please try again.',
          timestamp: Date.now(),
        },
      ]
      isStreaming.value = false
      streamingContent.value = ''
    }
  }

  // Restore persisted messages on mount, assigning fresh UUIDs
  onMounted(() => {
    const persisted = loadFromStorage()
    messages.value = persisted.map((msg: PersistedMessage): Message => ({
      id: crypto.randomUUID(),
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
    }))
  })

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
