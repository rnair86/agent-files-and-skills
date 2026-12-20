# Slicing strategies

Choose one primary axis. Combine with a secondary only when the table says so.

## Selection table

| Situation | Axis | Strategy |
| --- | --- | --- |
| New user-facing feature | Value | Vertical slices, happy path first |
| New pipeline or unfamiliar stack | Value + Risk | Walking skeleton, then vertical slices |
| High technical uncertainty or new integration | Risk | Spike first, then dependent slices |
| Multiple people or agents in parallel | Structure | Contract first, then dependency map |
| Multi-week roadmap from scratch | Structure | Work breakdown structure down to atomic slices |
| Oversized single ticket | Value | Vertical slices or lifecycle split |

## Value axis

- **Vertical slices:** cut through all layers so each slice works end to end.
  ```
  S1: Create a task (DB + API + basic UI) -> user can create a task
  S2: List tasks (query + API + UI)       -> user sees their tasks
  S3: Edit a task                         -> user can modify tasks
  S4: Delete a task with confirmation     -> full CRUD complete
  ```
- **Walking skeleton:** build the thinnest connected pipeline first with stubbed logic, then flesh out each stage.
- **Happy path first:** ship the core "everything goes right" flow, then push error handling, retries, permissions, and rare edge cases into follow-up slices.
- **Lifecycle or journey:** split by CRUD operation, state transition (Draft, Review, Published, Archived), or user journey stage (Input, Validate, Process, Output). This is a way to cut vertically, not a separate approach.

## Risk axis

- **Spike first:** isolate the biggest unknown into a short, time-boxed slice whose done check is "the approach works or is ruled out".
  ```
  S1: Prove the WebSocket connection works (highest risk)
  S2: Real-time task updates on the proven connection
  S3: Offline support and reconnection
  ```
- **Contract first (interface first):** define the boundary before the implementations so each side can proceed independently.
  ```
  S0: Define the API contract (types, OpenAPI)
  S1a: Backend against the contract + API tests    (parallel-safe)
  S1b: Frontend against mock data from the contract (parallel-safe)
  S2: Integrate and test end to end
  ```

## Structure axis

- **Work breakdown structure:** decompose Initiative, Milestone, Deliverable, Atomic slice until every leaf has a done check.
- **Dependency mapping:** list slices, mark what blocks what, group into parallel tracks and sequential bottlenecks.
- **Layer or component split:** split by technical boundary (frontend, API, database, infrastructure). Use only after vertical slicing, or when different owners hold distinct systems.
