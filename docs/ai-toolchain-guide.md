# AI Toolchain Guide: Superpowers + oh-my-openagent + OpenSpec

Three systems, one mission: ship quality code with AI assistance. Here's how they fit together.

## The Three Layers

```
┌─────────────────────────────────────────────────────────┐
│                    WHAT TO BUILD                        │
│                      OpenSpec                           │
│         Proposals, designs, specs, tasks                │
├─────────────────────────────────────────────────────────┤
│                    HOW TO BUILD                          │
│                    Superpowers                           │
│         Process discipline, workflow guardrails          │
├─────────────────────────────────────────────────────────┤
│                  WHAT TO BUILD WITH                     │
│                 oh-my-openagent                          │
│         Model routing, hash edits, MCPs, LSP            │
└─────────────────────────────────────────────────────────┘
```

| Layer | Tool | Role | Key Question |
|-------|------|------|-------------|
| Strategy | OpenSpec | **What & why** | "What are we building and why?" |
| Process | Superpowers | **How** | "What steps do we follow?" |
| Capability | oh-my-openagent | **With what** | "What tools and models do we use?" |

---

## OpenSpec — Structured Change Management

Think of OpenSpec as your project's specification engine. Every feature goes through the same pipeline:

```
  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
  │ Explore  │───▶│ Propose  │───▶│  Apply   │───▶│ Archive  │
  └──────────┘    └──────────┘    └──────────┘    └──────────┘
  Think it        Write it up     Build it        Close it out
  through         as a change     task by task    and move on
```

### The Four Skills

1. **`openspec-explore`** — Thinking partner. Kick ideas around, investigate the codebase, challenge assumptions. No code, no commitments, just clarity.

2. **`openspec-propose`** — One shot generates a full change artifact set:
   ```
   openspec/changes/<change-name>/
   ├── .openspec.yaml     ← metadata
   ├── proposal.md        ← what & why
   ├── design.md          ← architecture & data structures
   ├── specs/             ← detailed specs per capability
   │   ├── <capability>/spec.md
   │   └── ...
   └── tasks.md           ← ordered implementation checklist
   ```

3. **`openspec-apply-change`** — Execute tasks from a proposal, checkpoint by checkpoint. Picks up where you left off.

4. **`openspec-archive-change`** — Finalize and archive when implementation is done.

### When to Use

| Situation | Action |
|-----------|--------|
| Vague idea, not sure where to start | `openspec-explore` |
| Idea is solid, time to formalize | `openspec-propose` |
| Proposal exists, time to build | `openspec-apply-change` |
| All tasks done, tests pass | `openspec-archive-change` |

---

## Superpowers — Process Discipline

Superpowers keeps you from skipping steps. Each skill is a workflow guardrail.

### The Workflow Skills

| Skill | When | What it does |
|-------|------|-------------|
| `brainstorming` | Before any creative work | Explores intent, requirements, design. **Must use before building anything new.** |
| `writing-plans` | Multi-step task, before coding | Breaks work into ordered steps with dependencies |
| `executing-plans` | Plan exists, time to build | Executes plan with checkpoint reviews |
| `test-driven-development` | Implementing a feature or fix | Write tests first, then implement |
| `systematic-debugging` | Bug, test failure, unexpected behavior | Structured diagnosis before proposing fixes |
| `verification-before-completion` | About to claim "done" | Forces running lint/typecheck/tests as evidence |
| `requesting-code-review` | Before merging | Structured review checklist |
| `receiving-code-review` | After getting review feedback | Verify feedback before blindly implementing |

### Supporting Skills

| Skill | Purpose |
|-------|---------|
| `caveman` | Ultra-compressed responses. Slash tokens ~75% |
| `dispatching-parallel-agents` | Split 2+ independent tasks across subagents |
| `subagent-driven-development` | Execute implementation plans with parallel subagents |
| `using-git-worktrees` | Isolated feature branches |
| `finishing-a-development-branch` | Merge, PR, or cleanup decisions |
| `find-skills` | Discover new installable skills |

---

## oh-my-openagent — Power Tools

Where Superpowers gives you process, oh-my-openagent gives you capability.

### Key Differentiators

| Feature | What it does | Why it matters |
|---------|-------------|----------------|
| **Discipline Agents** | Sisyphus orchestrates subagents (Hephaestus, Prometheus). Auto-routes to best model per task category. | No manual model-juggling. Deep work gets GPT-5.4. Quick fixes get fast models. |
| **Hash-Anchored Edits** | Every line tagged with content hash (`11#VK\|`). Edits reference hashes, not line numbers. | Stale-line edits rejected before corruption. 6.7% → 68.3% success on Grok Code Fast. |
| **Skill-Embedded MCPs** | Skills carry their own MCP servers. Spin up on-demand, scoped to task, gone when done. | No permanent context bloat from running MCP servers. |
| **`ultrawork` / `ulw`** | One command activates all agents. Runs until done. | Don't think about orchestration. Just ship. |
| **LSP + AST-Grep** | `lsp_rename`, `lsp_diagnostics`, AST-aware search/rewrite. | IDE-precision for AI agents. |
| **Built-in MCPs** | Exa (search), Context7 (docs), Grep.app (GitHub search). Always on. | No config needed. |
| **Ralph Loop** | Self-referential loop. Doesn't stop until task is 100% done. | Combats the "agent goes idle" problem. |
| **Todo Enforcer** | Yanks idle agents back to the task. | Your task gets done, period. |
| **`/init-deep`** | Generates hierarchical `AGENTS.md` files throughout project. | Agents auto-read relevant context. |

### Agent Categories

When Sisyphus delegates, it picks a **category**, not a model:

| Category | Routes to | Used for |
|----------|----------|----------|
| `visual-engineering` | Best vision model | Frontend, UI/UX, design |
| `deep` | Best autonomous model | Research + end-to-end execution |
| `quick` | Fastest model | Single-file changes, typos |
| `ultrabrain` | GPT-5.4 xhigh | Hard logic, architecture decisions |

---

## The Combined Workflow

Here's how to use all three together for a feature from idea to shipped:

### Phase 1: Ideation

```
  You: "I want to add slash commands to the editor"

  1. brainstorming skill
     → Explore intent, requirements, edge cases
     → "Why slash commands? Who benefits? What's excluded?"

  2. openspec-explore
     → Think through architecture, compare approaches
     → Draw diagrams, investigate codebase
     → "Command palette vs inline autocomplete? Fuzzy search strategy?"
```

**Output**: Clarity on what you're building and why.

### Phase 2: Formalize

```
  3. openspec-propose
     → Generates full change set:
       proposal.md    ← what & why
       design.md       ← architecture
       specs/          ← detailed specs
       tasks.md        ← ordered checklist

  4. (optional) writing-plans
     → If the change is complex, break it into a plan with dependencies
     → Useful when tasks.md needs sequencing beyond linear order
```

**Output**: `openspec/changes/slash-commands/` with all artifacts.

### Phase 3: Build

```
  5. openspec-apply-change
     → Start executing tasks one by one
     → Each task checkpointed

  6. test-driven-development
     → For each task: write test first, then implement
     → Guards against "works on my machine"

  7. oh-my-openagent power tools (during implementation):
     ┌──────────────────────────────────────────┐
     │ ultrawork / ulw                           │
     │   → Activate all agents, run until done   │
     │                                          │
     │ Hash-anchored edits                       │
     │   → Surgical, verified line changes       │
     │                                          │
     │ LSP + AST-Grep                            │
     │   → Rename, diagnostics, pattern search    │
     │                                          │
     │ Background agents                         │
     │   → Parallel specialist workers           │
     └──────────────────────────────────────────┘

  8. systematic-debugging
     → When tests fail or behavior is unexpected
     → Structured investigation before proposing fixes

  9. If tasks are independent:
     → dispatching-parallel-agents
     → Split work across subagents
```

**Output**: Working code, passing tests.

### Phase 4: Verify & Ship

```
  10. verification-before-completion
      → Run lint, typecheck, tests
      → Evidence before assertions

  11. requesting-code-review
      → Structured self-review checklist
      → Or submit for human review

  12. receiving-code-review (if feedback comes)
      → Verify feedback before implementing
      → Don't blindly agree

  13. finishing-a-development-branch
      → Decide: merge, PR, or cleanup

  14. openspec-archive-change
      → Finalize the change
      → Move from active to archived
```

**Output**: Merged code, archived change.

---

## Quick Reference: Which Skill When?

| I want to... | Use |
|---|---|
| Kick an idea around | `openspec-explore` |
| Create a full change proposal | `openspec-propose` |
| Start building a proposed change | `openspec-apply-change` |
| Think before I build anything | `brainstorming` |
| Break a big task into steps | `writing-plans` |
| Execute a plan I've written | `executing-plans` or `subagent-driven-development` |
| Write tests first | `test-driven-development` |
| Fix a bug or test failure | `systematic-debugging` |
| Run multiple independent tasks | `dispatching-parallel-agents` |
| Make sure I'm really done | `verification-before-completion` |
| Review my own code before merging | `requesting-code-review` |
| Process code review feedback | `receiving-code-review` |
| Just ship it without thinking | `ultrawork` / `ulw` |
| Finish a branch | `finishing-a-development-branch` |
| Get compressed responses | `caveman` |
| Archive a completed change | `openspec-archive-change` |

---

## Interaction Patterns

### Pattern: OpenSpec + Superpowers

OpenSpec defines **what** to build. Superpowers defines **how** to build it.

```
  openspec-propose ────▶ creates tasks.md
         │                     │
         ▼                     ▼
  openspec-apply ◀────  test-driven-development
         │                     │
         ▼                     ▼
  build task by task     write tests → implement → verify
         │
         ▼
  verification-before-completion
         │
         ▼
  openspec-archive-change
```

### Pattern: oh-my-openagent + Superpowers

omO gives you **firepower**. Superpowers gives you **discipline**.

```
  Without Superpowers:
  ┌─────────────────────────────────────┐
  │ ultrawork → writes code fast        │
  │ no brainstorming → solves wrong     │
  │ no verification → ships broken      │
  └─────────────────────────────────────┘

  With Superpowers:
  ┌─────────────────────────────────────┐
  │ brainstorming → right problem       │
  │ ultrawork → builds it fast          │
  │ TDD → proves it works               │
  │ verification → confirms it ships    │
  └─────────────────────────────────────┘
```

### Pattern: All Three Together

```
  ┌─────────────┐
  │   IDEA      │
  └──────┬──────┘
         │
         ▼
  ┌──────────────┐    ┌──────────────────┐
  │ brainstorming │    │ openspec-explore  │
  │ (Superpowers) │    │ (OpenSpec)        │
  └──────┬───────┘    └────────┬─────────┘
         │                     │
         └─────────┬───────────┘
                   ▼
          ┌─────────────────┐
          │ openspec-propose │
          │ generates full   │
          │ change set       │
          └────────┬────────┘
                   │
                   ▼
          ┌─────────────────┐
          │ test-driven-    │
          │ development     │
          │ + ultrawork     │
          └────────┬────────┘
                   │
                   ▼
          ┌─────────────────┐
          │ verify + review  │
          └────────┬────────┘
                   │
                   ▼
          ┌─────────────────┐
          │ openspec-archive │
          └─────────────────┘
```

---

## When NOT to Use Everything

You don't need all three for every task.

| Task | Use | Skip |
|------|-----|------|
| Typo fix | Just fix it | OpenSpec, brainstorming |
| Bug fix | `systematic-debugging` | OpenSpec (unless it's a big refactor) |
| New feature | Full stack: OpenSpec + Superpowers | Nothing |
| Quick experiment | `openspec-explore` | `openspec-propose` |
| Refactor | `writing-plans` + `ultrawork` | OpenSpec (unless structural) |
| Code review | `receiving-code-review` | OpenSpec |

**Rule of thumb**: If it takes less than 15 minutes, skip the ceremony. If it touches architecture or multiple files, use the full stack.

---

## Installation

### Superpowers

Already installed via OpenCode plugin:
```json
// ~/.config/opencode/opencode.json
{
  "plugin": ["superpowers@git+https://github.com/obra/superpowers.git"]
}
```

Use OpenCode's `skill` tool to invoke any skill by name.

### oh-my-openagent

Install as an OpenCode plugin:
```json
// ~/.config/opencode/opencode.json
{
  "plugin": [
    "superpowers@git+https://github.com/obra/superpowers.git",
    "oh-my-openagent@git+https://github.com/code-yeongyu/oh-my-openagent.git"
  ]
}
```

Restart OpenCode. Type `ultrawork` to activate all agents.

### OpenSpec

Already set up in this project at `openspec/`. Managed via Superpowers skills (`openspec-*`).

---

## Common Commands

| Command | What it does |
|---------|-------------|
| `use skill brainstorming` | Start brainstorming before creative work |
| `use skill openspec-explore` | Think through an idea |
| `use skill openspec-propose` | Generate a full change proposal |
| `use skill openspec-apply-change` | Start implementing a change |
| `use skill verification-before-completion` | Verify work before shipping |
| `ultrawork` / `ulw` | Activate all oh-my-openagent agents |
| `use skill caveman` | Ultra-compressed responses |