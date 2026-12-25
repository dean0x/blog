---
name: Prompts as code
question: How do you change, test and ship prompts like source files?
description: "Prompts as code: keep them in Git as templates, let a build stop on a missing value, lint and format them, and ship changes to people who edited their copy."
order: 6
---

Prompts as code means that a prompt is a file in Git, that a build turns it into the text for the model, and that the build stops when something is missing. You then get what source files have: a diff, a review, a check in CI and a version.

This is the state of December 25, 2026. The examples use [Markdown Script](https://github.com/dean0x/markdown-script), which lets you compose, compile and maintain prompts like software. I made it as a template language for Markdown. The first test below works for any tool.

## Leave out a value and look

Remove one variable and build the prompt. `envsubst` gives you half a sentence and no error. Jinja prints nothing in its place, until you set `StrictUndefined`. Markdown Script stops and shows the place in the source.

- [Prompt templates with variables](/posts/prompt-template-with-variables/)
- [One rule, imported into each prompt](/posts/mds-share-one-part-between-prompts/)
- [A chat prompt as plain text](/posts/mds-message-blocks-compile-to-chat-json/)

## What a build finds, and what a linter finds

| The mistake | `mds build` | `mds lint` |
| --- | --- | --- |
| Old single braces, `{language}` | passes, and the braces reach the model | warning |
| The same condition twice in one `@if` | passes, and the second text never appears | error |
| `@import { safety }` from two different files | passes with a warning, and the last one wins | warning |
| A wrong role, `@message sytem:` | passes | nothing |

The last row is there because no check gets everything. A formatter needs care as well: in a prompt, most of the whitespace is part of the text. `mds fmt` compiles the file before and after, and saves it only if the result is the same. If a value is missing and the file can't compile, it compares the structure.

- [The prompt bug that compiles](/posts/prompt-linting/)
- [A formatter that won't save](/posts/mds-fmt-refuses-to-change-what-a-prompt-compiles-to/)

## When other people change your prompt

If you ship prompts or skills, your users will edit them, and they'll still want your next version. A full copy is easy to make and gets no updates. A named block that they can replace, as in Markdown Script, keeps the rest up to date, and the names of the blocks become a promise. devflow has the copy today, and not the blocks.

When both sides changed the same file, Git can merge it if you kept the version you shipped. If both changed the same line, somebody has to write the merge. Never leave conflict markers in a file that an agent loads.

- [Three ways to let users change your text](/posts/agent-software-must-be-malleable/)
- [Merge your update into their version](/posts/agent-tools-need-a-packet-apply-command/)
- [Your own version of a devflow skill](/posts/devflow-keep-your-own-version-of-a-skill/)

## What these checks don't tell you

They all look at the text. Whether the model does better with the new prompt than with the old one is a different test, and no post here has it.
