---
name: Review and quality
question: How do you know that code from an agent is good, when nobody can read all of it?
description: "How to review AI generated code when there's too much to read: criteria before the code, reviewers with one job each, and a count of how often they're wrong."
order: 4
---

To review AI generated code that nobody can read in full, start before the code exists. Write down what it must do, in sentences that a test can check. Then let one agent compare the result with that text, and others look for one kind of problem each. What's left for you is the plan, the security findings that aren't clear, and the merge.

This is the state of December 24, 2026. The numbers are from [devflow](https://github.com/dean0x/devflow), which tests a change and compares it with your request before the pull request opens. It's my harness for Claude Code, and the counts are from our own repositories.

## Before the code and after it

The first two layers help a human reviewer as well: criteria that can be tested, and a check of the result against the request. After them come your own conventions as written rules. A good source for those is the comments on your closed pull requests.

Then there are the reviewers. devflow has up to 20. The changed files, your setting and the plugins that you installed decide which ones run. Three of them, for security, tests and reliability, had 45 of the 67 findings about something severe in a sample from 13 large pull requests.

- [The five layers, and which of them you can install](/posts/ai-code-review-bottleneck/)

## How often a reviewer is wrong

| What was counted | Result | Out of |
| --- | ---: | --- |
| A second agent called it false | 1.4% | 5,739 findings |
| The second agent called it right, but like that on purpose | 4.1% | 5,739 findings |
| Fixed, and another judge would've left the code alone | 12 | 30 fixed findings |

The 5,739 findings are from 237 runs since the end of June. With an older, wider meaning of "false positive", it was 9.2%.

So a false finding seems rare, and a finding that isn't worth a change may not be. The 30 are a small sample, and they weren't picked to stand for all findings. Have a second agent sort the findings before anything gets fixed. In all of these counts, models judged the work of models. No person checked the 30.

A reviewer's own confidence helps a little with the sorting. Findings with a score in the sixties were called false in 3.2% of cases, and those from 90 up in 1.0%. Read the direction and not the exact levels, because not every finding could be matched to its score.

- [What counts as a false positive](/posts/ai-code-review-false-positives/)
- [What happens at 59, 60, 79 and 80%](/posts/devflow-sort-review-findings-by-confidence/)

## When the first fix was wrong

Stop fixing. Write down three to five possible causes, and give each one to its own agent, with the order to look for evidence against it. None of them should know what the others think.

- [Debugging with one agent for each theory](/posts/claude-code-debugging/)

## What nobody has counted here

These numbers are about what the reviewers found. How many bugs they all missed isn't in any of them, and neither is a comparison with human review.
