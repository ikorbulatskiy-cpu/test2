# Independent platform foundation

This document describes the first-party backend boundary. It is intentionally separate from the captured official web client.

## API status

- `GET /api/v1/status` reports that the first-party API is running.
- The endpoint does not contact Mobstudio.
- Capabilities that do not exist yet are explicitly reported as `not_implemented`.

## Current scope

This change establishes only an isolated API entry point and an automated test. It does not claim that accounts, characters, planets, rooms, chat, or database persistence are implemented.

## Source and behavior limits

The public Galaxy materials can establish user-facing concepts, but they do not disclose the original server implementation or its complete rules. The independent platform must use its own documented behavior and data model. It must not impersonate Mobstudio services or reuse private server protocols.

## Next implementation gates

Before implementing account creation, decide and document the independent account/recovery model. Before implementing rooms and chat, define the first-party room membership, presence, message retention, moderation, and reconnect behavior. These are new platform rules, not recovered Mobstudio server behavior.
