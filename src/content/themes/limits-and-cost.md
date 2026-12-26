---
name: Limits and cost
question: How much work fits in a subscription, and what makes it last longer?
description: "Claude Code usage limits: when the five-hour and the weekly limit reset, what uses them up, and what makes them last longer, with measurements."
order: 1
---

Claude Code usage limits come in two sizes on the Pro and Max plans: one for five hours, and one for the week. Ultra has the weekly one, and a verified Ultra account has no five-hour limit. What you do in the Claude apps counts toward the same limits. How much work fits depends on how long your conversations get, which model you use and at what effort. The help pages from Anthropic linked here don't say how many tokens that is.

This is the state of December 23, 2026.

## When you get it back

- **Five hours:** the time starts with your first message, and the limit [resets in full](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work) five hours later.
- **The week:** it resets on a day and at a time that belong to your account. They don't move with your use.
- **Fable:** Max and Ultra have [a separate weekly limit](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan) for it.

Both limits count at the same time. Many agents at once can [use up the week](https://code.claude.com/docs/en/errors#youve-hit-your-session-limit) before the five hours are over. A switch to another model doesn't help when the session limit or the weekly limit is what you hit. If the message names Opus or Sonnet, it does.

`/usage` shows where you are and when each limit resets.

To see if a week will last, divide the percentage by the hours since the week began and multiply by 168. Above 100, the limit comes before the reset. A free weekend that's still ahead makes the result too high.

[Both programs in one table, with that forecast](/posts/claude-code-and-codex-limits-in-one-place/)

## How much of it a task takes

The best answer comes from tasks that you've finished. tokenmeter, a tool of mine, turns them into a range for the next one, in percent of your week. Its counts follow the price of each model. Anthropic doesn't say if the weekly limit does the same, so the percent is an estimate. An early version, which still counted all Claude models alike, was tried on 198 of my tasks. It gave a range for 190 of them, and 82% of those ranges held what the tool then counted. They were very wide, though. Later versions made them narrower, and the pull request for one of those still says that they aren't good enough for planning.

[How much of the weekly limit will this task use?](/posts/claude-code-weekly-limit-what-will-this-task-use/)

At API prices, a small task costs us about $8, and a full one, with a plan, a build, a review and the fixes, about $84.

[What a finished task costs](/posts/claude-code-pricing-what-a-task-costs/)

## What makes it last longer

Start with the conversation. All of it goes out with every request, and on Opus 5.6 and Sonnet 5.6, reading it from the cache costs 5% of the normal input price. After a break that's longer than the cache lasts, writing it to the cache again costs as much as 25 or 40 of those requests, depending on your setup. `/clear` between two tasks avoids both.

Then look at single changes. Two that were measured:

| Change | Saves |
| --- | ---: |
| `git log --oneline` for `git log`, on 10 commits with long messages | 98% of the text |
| `git diff` through skim, a tool of mine that shortens output, on 24 diffs | 4% of the text |

These are savings on one command or one agent, and not on your week.

[What each change saves, from 98% to nothing](/posts/reduce-claude-code-token-usage/)

## Whether a cheaper model is worth it

In 318 of my coding runs, the checks afterwards found a real bug 6.7 times per 100 runs with Opus and 5.1 times with Sonnet. That gap is too small to pick a winner. Sonnet 5.5 used almost as many tokens as Opus did. What's lower is the price of each one.

[Opus vs Sonnet in 318 runs](/posts/claude-code-opus-vs-sonnet/)

## When it's all used up

You can wait, turn on usage credits, or move to a larger plan. An open session can [wait for the reset](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset) and then carry on by itself. If you also pay for Codex, a local relay can send the request there when Claude answers with its limit. That switch has passed a live check with a made-up limit message, and it hasn't been confirmed with a real one.

[At the Claude limit, Codex can take over](/posts/claude-code-and-codex-together/)

## When the Codex usage limit resets

Codex has the same two sizes, but not for everyone, and ChatGPT Go has [a monthly allowance](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex). On Plus and Business Standard there's a five-hour limit and a weekly one. On Pro and Business Premium [only the weekly limit applies](https://help.openai.com/en/articles/11369540).

- **Five hours:** the next period starts with [your first request](https://help.openai.com/en/articles/20001516) after the last one has ended.
- **The week:** the date can move. When OpenAI resets a week early, [the next one counts from that day](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex).

`/status` in the Codex CLI shows when your limits reset. Before a new period starts, the time you see can be an estimate, so look again after your first request.
