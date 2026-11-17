# Requirements Document

## Introduction

This feature adds an AI-powered chatbot to Arie Arifin's portfolio website. The chatbot appears as a floating chat bubble in the bottom-right corner of every page. Visitors can ask questions about Arie's skills, work experience, projects, and education, and the chatbot will respond using Anthropic Claude as the underlying AI model. The chatbot also guides visitors toward contacting Arie when they ask about availability or hiring. Conversation history persists in the browser's localStorage so returning visitors can continue where they left off. Responses are streamed token-by-token for a real-time feel. The feature is implemented using Nuxt 4's server routes (Nitro) for the API layer and a new Vue component for the UI.

## Glossary

- **Chatbot**: The AI-powered conversational interface embedded in the portfolio website.
- **Chat_Widget**: The floating button and expandable chat window rendered in the bottom-right corner of the page.
- **Chat_Window**: The expanded panel that displays the conversation history and message input.
- **Message**: A single unit of conversation, either from the Visitor or from the Chatbot.
- **Conversation_History**: The ordered list of Messages exchanged in the current session.
- **System_Prompt**: The fixed instruction sent to the Claude API that defines the Chatbot's persona and knowledge about Arie's portfolio.
- **Visitor**: A person browsing the portfolio website.
- **Claude_API**: The Anthropic Claude API used to generate Chatbot responses.
- **Nitro_Route**: A Nuxt 4 server-side API endpoint defined under `server/api/`.
- **Stream**: A sequence of text tokens delivered incrementally from the Claude_API to the client.
- **localStorage**: The browser's persistent key-value storage used to save Conversation_History between page visits.

## Requirements

### Requirement 1: Chat Widget Presence

**User Story:** As a Visitor, I want to see a chat button on every page of the portfolio, so that I can start a conversation at any time without navigating away.

#### Acceptance Criteria

1. THE Chat_Widget SHALL render as a fixed-position button in the bottom-right corner of the viewport on all pages, with a minimum touch target size of 44×44 pixels.
2. WHILE the Visitor is scrolling the page, THE Chat_Widget SHALL remain visible and fixed in the bottom-right corner of the viewport.
3. WHILE the Chat_Window is closed, THE Chat_Widget SHALL display a chat icon with an `aria-label` of "Open chat".
4. WHILE the Chat_Window is open, THE Chat_Widget SHALL display a close icon with an `aria-label` of "Close chat".
5. WHILE the viewport width is at least 320px, THE Chat_Widget SHALL remain fully within the viewport bounds and SHALL NOT obscure the primary page content area.

---

### Requirement 2: Chat Window Toggle

**User Story:** As a Visitor, I want to open and close the chat window by clicking the chat button, so that I can access the Chatbot without it obstructing the portfolio content.

#### Acceptance Criteria

1. WHEN the Visitor clicks the Chat_Widget button while the Chat_Window is closed, THE Chat_Widget SHALL open the Chat_Window.
2. WHEN the Visitor clicks the Chat_Widget button while the Chat_Window is open, THE Chat_Widget SHALL close the Chat_Window.
3. WHEN the Chat_Window is opened, THE Chat_Widget SHALL scroll the Conversation_History to the most recent Message.
4. WHILE the Chat_Window is open, THE Chat_Widget SHALL not overlap the vertical space occupied by the primary navigation bar.
5. WHEN the page first loads, THE Chat_Window SHALL be in the closed state.

---

### Requirement 3: Sending Messages

**User Story:** As a Visitor, I want to type and send a message to the Chatbot, so that I can ask questions about Arie's background.

#### Acceptance Criteria

1. THE Chat_Window SHALL provide a text input field for the Visitor to compose a Message.
2. WHEN the Visitor submits a non-empty Message, THE Chat_Window SHALL append the Visitor's Message to the Conversation_History within 100 milliseconds.
3. WHEN the Visitor submits a non-empty Message, THE Chat_Window SHALL clear the text input field.
4. WHILE the text input field contains only whitespace or is empty, THE Chat_Window SHALL disable the send button; WHILE the text input field contains at least one non-whitespace character, THE Chat_Window SHALL enable the send button.
5. WHEN the Visitor presses the Enter key in the text input field with a non-empty, non-whitespace-only value, THE Chat_Window SHALL submit the Message.
6. IF the Visitor attempts to submit a Message containing only whitespace, THEN THE Chat_Window SHALL treat the Message as empty and not submit it.
7. WHEN the Visitor clicks the send button while the text input field contains a non-empty, non-whitespace-only value, THE Chat_Window SHALL submit the Message.
8. IF the Visitor's Message exceeds 2000 characters, THEN THE Chat_Window SHALL not submit the Message and SHALL display an inline validation error indicating the message is too long.

---

### Requirement 4: AI Response Generation

**User Story:** As a Visitor, I want the Chatbot to answer questions about Arie's portfolio using accurate information, so that I can learn about his skills and experience without reading every section manually.

#### Acceptance Criteria

1. WHEN a Visitor Message is submitted, THE Nitro_Route SHALL send the Conversation_History and System_Prompt to the Claude_API and return the response as a Stream.
2. THE System_Prompt SHALL include Arie's full name, role (Frontend Developer), years of experience (5+), primary tech stack (Vue.js, Nuxt.js, Tailwind CSS, React Native), work history (PT Railink and TaraTech), key projects (SSO Integration Platform, POS Ticketing System, Monitoring Dashboard), education (Bachelor of Informatics, UII, 2020), location (Jakarta, Indonesia), and contact email (ariearfn@gmail.com).
3. THE System_Prompt SHALL instruct the Chatbot to respond only about Arie's professional background and portfolio; IF the Visitor asks a question outside that scope (not about Arie's skills, experience, projects, education, or contact information), THEN THE Chatbot SHALL respond with a message stating it can only answer questions about Arie's portfolio.
4. WHEN the Visitor asks about Arie's availability, hiring, or collaboration, THE Chatbot SHALL include a suggestion to contact Arie via email (ariearfn@gmail.com) or LinkedIn (linkedin.com/in/ariearifin/) in the response.
5. THE Nitro_Route SHALL accept the Conversation_History as an array of at most 50 Message objects, each with a `role` field ("user" or "assistant") and a `content` field (non-empty string); IF the array exceeds 50 messages or any Message object is missing `role` or `content`, THEN THE Nitro_Route SHALL return an HTTP 400 response.
6. IF the Claude_API returns an error response, THEN THE Nitro_Route SHALL return a structured error response with the Claude_API's HTTP status code and a human-readable message.

---

### Requirement 5: Streaming Response Display

**User Story:** As a Visitor, I want to see the Chatbot's response appear word-by-word in real time, so that the interaction feels fast and natural.

#### Acceptance Criteria

1. WHEN the Claude_API begins returning a Stream, THE Chat_Window SHALL display a Chatbot Message bubble that updates incrementally as each token arrives and SHALL auto-scroll to keep the latest content visible.
2. WHILE a Stream is in progress and no token has yet arrived, THE Chat_Window SHALL display a loading indicator in the Chatbot Message bubble; WHEN the first token arrives, THE Chat_Window SHALL replace the loading indicator with the streamed text.
3. WHILE a Stream is in progress, THE Chat_Window SHALL disable the send button and text input field.
4. WHEN the Stream completes, THE Chat_Window SHALL enable the send button and text input field, and SHALL append the completed Chatbot Message to the Conversation_History.
5. WHEN the Stream completes, THE Chat_Window SHALL scroll to the bottom of the Conversation_History.
6. IF the Stream is interrupted before completion, THEN THE Chat_Window SHALL re-enable the send button and text input field, SHALL display a visually distinct error message in the Conversation_History, and SHALL preserve any partial content already displayed.

---

### Requirement 6: Error Handling

**User Story:** As a Visitor, I want to see a clear message when something goes wrong, so that I understand the Chatbot is temporarily unavailable rather than thinking it ignored me.

#### Acceptance Criteria

1. IF the Nitro_Route returns a non-2xx HTTP status or a network failure occurs, THEN THE Chat_Window SHALL display a visually distinct error message in the Conversation_History indicating the Chatbot is temporarily unavailable.
2. IF the Claude_API request fails, THEN THE Chat_Window SHALL re-enable the send button and text input field so the Visitor can retry.
3. IF the Claude_API returns a non-2xx HTTP status, THEN THE Nitro_Route SHALL return a structured error response mirroring the Claude_API's HTTP status code and including a human-readable message.
4. IF the `ANTHROPIC_API_KEY` environment variable is not set, THEN THE Nitro_Route SHALL return an HTTP 500 response with a message indicating server misconfiguration.

---

### Requirement 7: Conversation History Persistence

**User Story:** As a Visitor, I want my conversation to be saved between page visits, so that I can continue where I left off without re-asking questions.

#### Acceptance Criteria

1. WHEN a new Message is added to the Conversation_History, THE Chat_Widget SHALL serialize the Conversation_History (up to the most recent 100 messages) to JSON and write it to localStorage under the key `portfolio-chatbot-history`.
2. WHEN the Chat_Widget mounts, IF localStorage is available, THE Chat_Widget SHALL read the value stored under `portfolio-chatbot-history` and deserialize it to restore the Conversation_History; IF localStorage is unavailable, THE Chat_Widget SHALL initialize with an empty Conversation_History.
3. WHEN a valid Conversation_History (an array of objects each with a non-empty string `role` and a non-empty string `content`) is serialized to JSON and then deserialized, THE Chat_Widget SHALL produce an array of Messages with identical `role` and `content` values.
4. IF the value stored in localStorage under `portfolio-chatbot-history` is not valid JSON, THEN THE Chat_Widget SHALL discard the stored value and initialize with an empty Conversation_History.
5. IF the value stored in localStorage under `portfolio-chatbot-history` contains Message objects missing the `role` or `content` field, THEN THE Chat_Widget SHALL discard the stored value and initialize with an empty Conversation_History.
6. IF a localStorage write fails (e.g., storage quota exceeded), THEN THE Chat_Widget SHALL continue operating with the in-memory Conversation_History without throwing an error or crashing.

---

### Requirement 8: Clear Conversation History

**User Story:** As a Visitor, I want to clear the chat history, so that I can start a fresh conversation without previous context.

#### Acceptance Criteria

1. WHILE the Chat_Window is open, THE Chat_Window SHALL provide a button to clear the Conversation_History.
2. WHEN the Visitor activates the clear history button, THE Chat_Widget SHALL remove all Messages from the Conversation_History.
3. WHEN the Visitor activates the clear history button, THE Chat_Widget SHALL delete the `portfolio-chatbot-history` key from localStorage.
4. IF the Visitor activates the clear history button when the Conversation_History is already empty, THEN THE Chat_Widget SHALL produce no observable change.
5. WHILE a Stream is in progress, THE Chat_Window SHALL disable the clear history button.
