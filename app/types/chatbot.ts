export type MessageRole = 'user' | 'assistant' | 'error'

export interface Message {
  id: string
  role: MessageRole
  content: string
  timestamp: number
}

export interface PersistedMessage {
  role: 'user' | 'assistant'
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

export interface ChatRequestBody {
  messages: Array<{
    role: 'user' | 'assistant'
    content: string
  }>
}

export interface ChatErrorResponse {
  error: string
  code?: string
}
