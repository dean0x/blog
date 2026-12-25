---
name: Context
question: What should a coding agent read, and what should it never see?
description: "Context engineering for coding agents: what a file, a folder and a command cost to read, what a shorter view hides, and how to keep files out for good."
order: 2
---

Context engineering for coding agents means that you decide what the agent reads: which files, how much of each one, and how much of a command's output. What it has read stays in the conversation and goes out again with every request. So the useful setup shows it a little first, and lets it open more when the task needs it.

This is the state of December 23, 2026.

## Context engineering vs prompt engineering

Prompt engineering is about the text that you write. Anthropic [describes it](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) as "methods for writing and organizing LLM instructions for optimal outcomes". Context engineering is about everything that the model gets to see, and your text is one part of it.

For a coding agent, the other parts are the files, the command output and the instruction files. One source file in the table below is 3,069 tokens, which is a lot longer than "fix the login test".

## What a read costs

| What the agent reads | In full | Shorter | What's gone |
| --- | ---: | ---: | --- |
| 94 Rust files, as signatures | 760,396 tokens | 60,820 | function bodies, types, constants, comments |
| One Rust file, as signatures | 3,069 tokens | 204 | the same |
| `git log` for 10 commits, with `--oneline` | 27,516 characters | 530 | author, date, and the reasons in the messages |
| 24 diffs, through skim | 294,311 characters | 282,951 | very little |

[skim](https://github.com/dean0x/skim) shows an agent the shape of a codebase for a fraction of the tokens. It's my command-line tool, and it made the signatures and the short diffs. The log is plain git. Its token counter is made for GPT-4, and Claude's own count is higher.

The signatures are for finding the right place. Before a change, the agent has to read the real code: in one of the examples, a comment says 500 and the code below it says 512.

- [A large codebase: what a file offers, with and without a tool](/posts/claude-code-large-codebase/)
- [A token budget for each file read](/posts/skim-token-budget-cap-what-a-read-costs/)
- [One declaration instead of the file](/posts/skim-symbol-read-one-declaration/)

## Finding it without reading everything

For a rare name, grep is enough. A common name needs a language server or a call graph. In one example, grep found a function's 4 lines without a mistake, and its caller's name on 216 lines.

- [grep, LSP or a call graph](/posts/claude-code-grep-vs-lsp/)
- [Which files change together](/posts/skim-heatmap-what-breaks-with-a-file/)

## Without asking the agent each time

A line in `CLAUDE.md` is a request, and it takes up context in every session. A hook runs whether the agent thinks of it or not. [A hook of nine lines](/posts/claude-code-hooks-example/) can swap `git log` for its short form.

A subagent helps in another way. It reads in its own window and sends back a report, so the files stay out of your main conversation. Its reading still counts toward your limit.

`/context` shows what's in the window right now. When it gets full, there are two ways to empty it: [compact or clear](/posts/claude-code-compact-vs-clear/). Both kept the decisions, and both lost most details of the code.

## What it should never see

Build output, generated code and copied libraries only cost tokens. Claude Code's search skips what's in `.gitignore`. For files that are checked in, the docs have [`Read` deny rules](https://code.claude.com/docs/en/large-codebases#block-reads-of-generated-and-vendored-code).

Those rules have a gap that the docs name: `grep -r` or `find` in the shell, over a folder with denied files in it, still shows them. So a deny rule isn't enough for a password or a key. Keep those out of the folder that the agent works in.

## CLAUDE.md vs AGENTS.md

If only Claude Code works in the project, use `CLAUDE.md`. If other tools like Codex work there too, one `AGENTS.md` is enough for all of them. This is what each tool reads by default, according to its docs in December 2026:

| Files in the project | Claude Code | Codex |
| --- | --- | --- |
| only `CLAUDE.md` | reads it | ignores it, unless you name it in `project_doc_fallback_filenames` |
| only `AGENTS.md` | [reads it](https://code.claude.com/docs/en/memory#agents-md), since 2.1.277 | [reads it](https://learn.chatgpt.com/docs/agent-configuration/agents-md) |
| both | reads `CLAUDE.md` only | reads `AGENTS.md` only |

So with two separate files, each tool follows its own, and they can drift apart. If Claude Code needs a few lines of its own, keep the rest in `AGENTS.md` and import it:

```markdown title="CLAUDE.md"
@AGENTS.md
```

What only Claude Code should know goes below that line. There's also a setting, `claude-md-and-agents-md`, that makes it read both. A `CLAUDE.local.md` for your own notes counts as a `CLAUDE.md`, and so does one in a folder above: with either, Claude Code no longer reads an `AGENTS.md` by itself.
