---
name: Agents working together
question: How do you split work between agents, and who decides?
description: "Coding agent orchestration in practice: how to split work between agents, which agents to leave out, which model each one gets, and who makes each decision."
order: 3
---

Coding agent orchestration comes down to three choices: what each agent does, which model it runs on, and who decides when two of them disagree. Give each agent one job that ends in a report. Count what came out of it, and leave it out if nothing in there mattered.

This is the state of December 24, 2026. The numbers are from [devflow](https://github.com/dean0x/devflow), which gives each job in a change to an agent of its own, on a model that fits the job. I make it for Claude Code.

## Split by job, then count

A name like "security reviewer" says what an agent looks for, and not what it finds. In a sample from 13 reviews of large pull requests, three reviewers had 45 of the 67 findings about something severe. Another agent, the one that cleans up code, made no fix that mattered in 70 runs. Going by the severity labels that the reviewers wrote themselves, another group of three looked better. It had 19 of the 67.

- [Which agents can you leave out?](/posts/multi-agent-orchestration-claude-code/)
- [One agent for each theory about a bug](/posts/claude-code-debugging/)

## A model for each job

Of the 21 agents that devflow installs by default, 8 run on Opus, 8 on Sonnet and 5 on Haiku. The rule is analysis, execution, and running things and reporting back, with a few exceptions.

- [Which model for which subagent](/posts/claude-code-subagent-model/)
- [One subagent on an OpenAI model](/posts/run-a-claude-code-subagent-on-an-openai-model/)
- [One subagent on Kimi, Cursor or DeepSeek](/posts/claude-code-subagent-on-kimi-cursor-or-together/)

## Who decides what

| Decision | Who makes it in devflow | By which rule |
| --- | --- | --- |
| What to build | a person | three stops in `/devflow:plan` |
| Which checks run | your setting and the changed files | `full`, `standard` or `lean`, and security always runs |
| Fix a finding now, later or never | one agent, Triage | two fixed lists, the first match wins in each |

The last row was a question to a person in 2025. It could move because the answers are a closed list, "false positive" and "by design" need evidence, and an unclear security finding still goes to a person. A rule like that can also be wrong a hundred times before anyone looks.

- [How one decision moved from a person to a rule](/posts/dark-factory-ai-software-development/)

## When agents talk to each other

Claude Code sessions can send each other messages. A message doesn't settle anything, though. If the agents should decide, let each one speak first and ask for votes after that. Three copies of one model can still agree on the same bad idea.

- [Propose, object, decide](/posts/claude-code-agents-talk-to-each-other/)

## What many agents cost

A small task with 3 agents costs us about $8 at API prices, and a full one with 46 agents about $84. In a full task the build takes 44% of that, and the review only 12%.

- [Where the money goes, and when more agents are worth it](/posts/claude-code-agent-teams-cost/)

## What isn't answered here

How to divide a feature in a large, old codebase between agents that write code at the same time is still open.
