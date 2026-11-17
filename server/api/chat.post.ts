import Anthropic from '@anthropic-ai/sdk'
import { defineEventHandler, readBody, createError, setHeader, sendStream } from 'h3'
import type { ChatRequestBody } from '~/types/chatbot'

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

function validateBody(body: unknown): ChatRequestBody {
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, message: 'Invalid request body' })
  }
  const { messages } = body as Record<string, unknown>
  if (!Array.isArray(messages)) {
    throw createError({ statusCode: 400, message: 'messages must be an array' })
  }
  if (messages.length > 50) {
    throw createError({ statusCode: 400, message: 'messages array exceeds 50 items' })
  }
  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') {
      throw createError({ statusCode: 400, message: 'Invalid message object' })
    }
    if (!['user', 'assistant'].includes((msg as Record<string, unknown>).role as string)) {
      throw createError({ statusCode: 400, message: 'Invalid message role' })
    }
    if (
      typeof (msg as Record<string, unknown>).content !== 'string' ||
      ((msg as Record<string, unknown>).content as string).trim() === ''
    ) {
      throw createError({ statusCode: 400, message: 'Message content must be a non-empty string' })
    }
  }
  return body as ChatRequestBody
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  if (!config.anthropicApiKey) {
    throw createError({ statusCode: 500, message: 'Server misconfiguration: missing API key' })
  }

  const body = await readBody(event)
  const { messages } = validateBody(body)

  const client = new Anthropic({ apiKey: config.anthropicApiKey as string })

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
        for await (const evt of stream) {
          if (evt.type === 'content_block_delta' && evt.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(`data: ${evt.delta.text}\n\n`))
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
