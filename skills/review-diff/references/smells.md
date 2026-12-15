# Smell Baseline and Structural Remedies

Used by the Standards and Design (`ST`) reviewer. It applies even when the repo documents nothing.

## Rules
- **The repo overrides.** If a documented repo standard endorses something below, suppress the smell.
- **Always a judgement call.** Label each one as a heuristic ("possible Feature Envy"), never as a hard violation. Default severity is Optional. Raise it to Required only when the change actively makes the structure worse (see Presumptive Blockers).
- **Propose the move.** Every smell names its fix. "This is complex" with no fix is not a finding.
- Skip anything tooling already enforces.

## Smells (Fowler, _Refactoring_ ch. 3): what it is, then the fix
- **Mysterious Name**: the name doesn't reveal what the thing does or holds. Rename it. If no honest name comes to mind, the design is murky.
- **Duplicated Code**: the same logic shape appears in more than one hunk or file. Extract it and call it from both, or reuse the existing canonical helper.
- **Feature Envy**: a method uses another object's data more than its own. Move it onto that data.
- **Data Clumps**: the same few fields or params always travel together. Bundle them into one type.
- **Primitive Obsession**: a string or number stands in for a domain concept. Give the concept its own small type.
- **Repeated Switches**: the same `switch` or `if` cascade on the same shape recurs. Use polymorphism or one shared map.
- **Shotgun Surgery**: one logical change forces scattered edits. Gather what changes together into one module.
- **Divergent Change**: one module is edited for unrelated reasons. Split it so each part changes for one reason.
- **Speculative Generality**: hooks, params, or abstractions the spec doesn't need. Delete them and inline until a real need shows up.
- **Message Chains**: `a.b().c().d()` navigation. Hide the walk behind one method.
- **Middle Man**: a wrapper that only delegates. Cut it and call the target directly.
- **Refused Bequest**: a subclass ignores most of what it inherits. Use composition.

## Design checks beyond the smells
- A new conditional bolted onto an unrelated flow is a missing abstraction, not a nit.
- A refactor must reduce the number of concepts a reader has to hold, not just move them around. Prefer the version where branches, modes, or layers disappear.
- Feature-specific logic doesn't belong in a shared module. Move it to the package that owns the concept.
- Gratuitous `any`, `unknown`, casts, or silent fallbacks hide an unclear invariant. Make the type boundary explicit.
- A change that materially grows a file that's already around 1000 lines should split it first, then add.

## Structural remedies (name one per structural finding)
Replace a chain of conditionals with a typed model or a dispatcher. Collapse duplicate branches. Separate orchestration from business logic. Move feature logic to its owning package. Reuse the canonical helper. Make a type boundary explicit. Delete a pass-through wrapper. Extract a helper or split the file. Prefer the remedy that removes moving parts over one that spreads the same complexity around.

## Presumptive blockers (Required only when the change makes things worse)
A refactor that relocates complexity instead of reducing it; a file pushed past the size boundary with no split; feature logic added to a shared module; a near-duplicate of a canonical helper; a silent fallback that hides an unclear invariant.

## Domain docs
If `GLOSSARY.md` exists, flag new names that drift from its terms. If the change contradicts an ADR in `docs/adr/`, flag it as "Contradicts ADR-NNNN (<title>)". If neither file exists, say nothing about them.