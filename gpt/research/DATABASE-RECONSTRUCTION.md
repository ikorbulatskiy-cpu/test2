# Galaxy database reconstruction: evidence register

Status: client-side data structures are partially confirmed; Mobstudio's production database schema is not present in the supplied Galaxy 10.0.13 APK.

The reconstruction uses no production credentials, account dumps, or personal records.

## What the supplied source actually contains

The extracted package contains Android layouts, resources, client-side JavaScript, and DEX bytecode. The APK's browser bridge calls the remote service at `https://galaxy.mobstudio.ru/services/`, including registration and recovery actions. The service implementation, database migrations, SQL statements, server models, and production database catalog are not bundled in the APK.

Consequently, the APK cannot establish the original PostgreSQL/MySQL table names, column names, SQL types, constraints, indexes, foreign keys, retention rules, or transaction boundaries. A client-side object field is not proof of a database column.

## Confirmed client-side domain concepts

These concepts are supported by the extracted client and the current source map:

- Characters are represented in the client and participate in presence and world rendering.
- Character visual state can include base graphic layers, aura, emotion, crown/star, additional animations, and a view script. The exact persistence format is not established.
- The world contains primary and auxiliary objects, group and object definitions, interior elements, object states, and weather.
- Object definitions carry graphic groups and named states.
- Animation data can carry frames, durations, ordering, looping, and an optional final frame.
- The client has incoming, outgoing, and join/leave chat row layouts.
- The browser bridge delegates account registration/recovery to the remote service.

These are client-domain facts, not a recovered server schema.

## Existing GPT Game schema is application-owned

The current `gpt_game` schema is a separate implementation used by this project. Its tables are not asserted to be Mobstudio's original tables:

| Existing table | Current project purpose |
| --- | --- |
| `characters` | GPT Game character identity, recovery hash, appearance and last position |
| `chat_messages` | GPT Game persistent planet chat |
| `world_definitions` | Imported opaque world group/object definitions |
| `world_objects` | GPT Game world object instances and preserved payload |
| `world_planet_state` | GPT Game planet weather state |

Fields such as `recovery_hash`, `nickname_key`, `planet`, `collection_kind`, and the GPT-specific session token are project implementation choices. They must not be relabelled as Galaxy fields without server-side evidence.

## Migration decision

No SQL migration file is created by this reconstruction branch. The current schema remains exactly as it is until a server-side source establishes a concrete additive change.

No migration is added to imitate an unknown Mobstudio schema. No existing table, account, or row is renamed, dropped, rewritten, or copied.

The current JSONB payload columns remain the loss-preserving boundary for decoded client data whose server-side meaning is not yet known. Once authoritative server evidence is available, changes must be delivered as additive migrations, with a before/after schema diff and tests against a disposable database first.

## Evidence required before claiming the original schema is reconstructed

At least one authoritative server-side source is needed, such as:

1. Mobstudio server source or official schema/migration files.
2. A documented server API contract that defines persisted entities and relationships.
3. A lawfully obtained database schema export or catalog-only dump, without user data or credentials.
4. Captured client/server exchanges sufficient to establish entity fields and semantics, followed by independent validation. Network payloads alone still do not prove physical SQL layout.

Until then, the honest status is: client domain model partially mapped; original Mobstudio database schema unknown.
