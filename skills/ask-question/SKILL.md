---
name: ask-question
description: Use before asking the user any question or clarification, including ambiguous requirements, design choices, and approval requests.
---

# Ask a Question

Ask one question per message, in exactly this shape:

**Question:** <one sentence>
**Context:** <1-2 plain sentences on why it matters>

- A) <option> (recommended): <one-line consequence>
- B) <option>: <one-line consequence>
- C) <option>: <one-line consequence>
- D) Type your own
- E) Explain further
- F) Discuss further

## Rules
- Use 2-4 real options (A-C or A-D) and mark exactly one as recommended.
- The last three choices are always "Type your own", "Explain further", and "Discuss further", in that order. Renumber them if there are fewer real options.
- When the user picks "Explain further", load the `explain-further` skill and follow it.
- When the user picks "Discuss further", load the `discuss-further` skill and follow it.
