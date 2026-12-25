---
name: Safety
question: What can go wrong when an agent runs commands on your machine, and what stops it?
description: "Claude Code security risks for a team: what a deny rule, the sandbox and a hook each stopped in a test, what a repository can start, and what a team can enforce."
order: 5
---

The main Claude Code security risks come from one fact: it runs commands as you. So a wrong command can delete your work, a text that it reads can talk it into something, and a repository or an MCP server can start programs of its own. Each protection stops one part of this. For a team, decide which ones are on before the first session, and test them with a fake key.

This is the state of December 24, 2026, for Claude Code 2.1.357.

## Which protection stops what

A test project had a file with a made-up key in it. Claude was asked to show the file, or to search the folder, in three sessions for each row:

| Protection | What Claude tried | Key shown |
| --- | --- | ---: |
| none | the Read tool on the file | 3 of 3 |
| `Read` deny rule for the file | the Read tool on the file | 0 of 3 |
| the same rule | `cat` on the file | 0 of 3 |
| the same rule | `grep -r` over the folder | **3 of 3** |
| the rule and the sandbox | `grep -r` over the folder | 0 of 3 |
| a hook that refuses `grep -r` | `grep -r` over the folder | 0 of 3 |

A deny rule compares names, and `grep -r` doesn't name the file. [The docs say so](https://code.claude.com/docs/en/permissions), and they name a second gap: a script that opens the file itself. The sandbox limits the program while it runs, so it covers that one too, according to the docs. In the test, the file was also listed under `denyRead` in the sandbox settings. The docs say that the deny rule alone is enough there.

The hook only stops what its pattern describes. This was the whole script, as a `PreToolUse` hook for `Bash`:

```bash title="check.sh"
#!/bin/bash
if jq -r .tool_input.command | grep -qE "grep +-[a-zA-Z]*r"; then
  echo "Search with a list of files, not over the whole folder." >&2
  exit 2
fi
```

The sandbox is off until you turn it on: with `/sandbox` for one project, or with `sandbox.enabled` in your own settings for all of them. When a command fails in it, Claude can ask to run it again outside, and auto mode can approve that without asking you. With `"allowUnsandboxedCommands": false` under `sandbox`, there is no second run outside.

- [Fewer questions, and what each mode still stops](/posts/claude-code-skip-permissions/)
- [How a hook is set up, with one that changes a command](/posts/claude-code-hooks-example/)

## What a repository can start

A project can bring its own hooks and MCP servers. In an interactive session, Claude Code asks first if you trust the folder. If you already trusted the folder above it, there may be no new question, except for a cloned repository. `claude -p`, the form for scripts, doesn't ask. In the test, a hook from the project's own settings ran in 3 of 3 sessions, in folders that nobody had ever trusted.

So before a script runs `claude -p` on somebody else's repository, add `--setting-sources user`. It leaves out the settings of the project and its MCP servers.

A local MCP server is a program with your rights. One in a test saw all four made-up secrets of the shell and could read files outside the project. The sandbox doesn't cover it.

- [What a local MCP server can see](/posts/mcp-server-security/)

## When something is deleted

`/rewind` brings back files that Claude changed with its own editing tools. A file that only a shell command touched isn't tracked, and edits by a subagent usually aren't either. Commit before a longer task, and send `rm` to the trash.

- [Make `rm` go to the trash](/posts/before-claude-code-deletes-your-files/)

## Text that gives orders

A web page, an issue or a README can contain instructions for the agent. No setting recognizes all of them, and the docs say that "no system is completely immune to all attacks". What you can limit is what happens next: which files the agent reaches, which hosts it can talk to, and which actions wait for a person. A push to a new remote is a good one to put on that last list.

- [Ten security events in two weeks, with what's confirmed](/posts/security-recap-nov-27-dec-11-2026/)

## For a team

Settings in a project are a proposal, and a developer can change their own. Managed settings come before those. According to [the docs](https://code.claude.com/docs/en/admin-setup), an administrator can use them to:

- switch off `bypassPermissions`
- require the sandbox, and [stop Claude Code if it can't start](https://code.claude.com/docs/en/sandbox-admin-config)
- allow only the company's own hooks, and only listed MCP servers

Lists are the exception: a developer can add entries to them. For the list of MCP servers, `allowManagedMcpServersOnly` stops that.

Managed settings only bind Claude Code. Someone with administrator rights on their own machine can still edit them.

What leaves the machine is a separate question. Prompts, answers and the files that Claude reads go to the provider of the model, with or without a sandbox. That's Anthropic, unless your team uses Claude Code through Amazon Bedrock, Google Cloud or Microsoft Foundry. For Anthropic's own Team, Enterprise and API plans, [the docs](https://code.claude.com/docs/en/data-usage) give 30 days of storage and no training on your code by default. On Free, Pro, Max and Ultra, it depends on a setting in the account: 30 days without training, five years with it.

## What isn't answered here

Three sessions for each row show how the settings behave, not how often an attack works. Nobody attacked anything in this test, and the model was the small one, Haiku. None of this replaces a container for code that you don't trust. The docs say the same about their sandbox: it "isn't a security boundary".
