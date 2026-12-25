---
title: "Security recap, Nov 27 to Dec 11 2026: AI coding tools, CI and packages"
date: 2026-12-11
theme: safety
description: "Bito, HashiCorp, tar, pyxcp and six more: ten security events for people who build with AI coding tools. What to do now comes first for each one."
tags: [security, ai-coding-tools, supply-chain]
draft: false
---

With one hour for security this week, I'd spend it in this order: remove the Bito extension if you have it, commit `.terraform.lock.hcl` if you use Terraform, add a seven-day delay on new package versions, and put `git push` to a new remote behind a human approval in agent sessions.

I build tools that run inside AI coding sessions: skim, mdscript and devflow. So I read security news with one question in mind. Does this change what I let an agent run on my machine, or what I pull into a build? The last two weeks gave me more yes answers than usual.

Here are ten events from those two weeks. Each one starts with what to do now, so you can stop there if you're in a hurry. After that comes what's confirmed, with the sources, what's still open, if anything is, and my own take.

## AI coding tools are now a way in

### Bito AI code review extension: open local server, no fix

**What to do now.** If Bito 1.6.8 or 1.7.0 is in your VS Code or Cursor, disable or uninstall it until a fixed version exists. Signing out doesn't revoke the session token, so ask Bito support to revoke it. Rotate SSH keys and API keys from workspaces that were open while it ran, and check recently changed workspace files, shell start-up files and Git hooks.

**What is confirmed.** [Akamai published the flaw chain on December 3](https://www.akamai.com/blog/security-research/2026/dec/akamai-bito-flaw-950k-installs-command-execution). The extension has more than 952,000 installs on the Visual Studio Marketplace alone. It starts an unauthenticated local HTTP server with a wildcard CORS policy. Its endpoints allow file read, file overwrite and command execution as you. Any local process can reach it, an npm or PyPI install script included. Akamai told Bito in June and published after 177 days with no CVE and no fixed version. No exploitation in the wild is reported.

**What is not confirmed.** Some posts that repeat Akamai's research say "any webpage" can attack it. Akamai says Chrome 142 and later asks the user first, apart from browser extensions. Up to December 11, no Bito statement or new version has been reported.

**My take.** This is the one I'd act on first. A bad install script is a normal risk in any week, and this extension gives it command execution as you with no prompt.

### Fake MCP servers and agent skills on GitHub (MIOU and TrojanPony)

**What to do now.** Install MCP servers and skills only from the maker's own repository, and check the account name in the install command. Read the start-up code before the first run. Treat a skill that ships an `.exe` or `.dll` as a binary package. If you ran one of these, reimage the machine and rotate credentials from a clean device, GitHub tokens first. For MIOU, Apiiro publishes [detection rules](https://github.com/apiiro/miou-detection).

**What is confirmed.** MIOU is a set of fake MCP servers for crypto exchanges that carry a stealer ([The Hacker News, December 2026](https://thehackernews.com/2026/12/fake-mcp-servers-on-github-target.html)). In Apiiro's Windows test, per The Hacker News, the malware started before the agent's first tool call, so the approval prompt didn't stop it. A week after the disclosure of November 26, [StepSecurity still counted 910 repositories](https://www.stepsecurity.io/blog/miou-malicious-mcp-servers-after-disclosure) with the loader in them.

TrojanPony is a set of fake "improved" skills that install a Windows trojan through a malicious `libcurl.dll`. [StepSecurity found](https://www.stepsecurity.io/blog/trojanpony-fake-ai-agent-skill-forks-analysis) the DLL in 499 of 500 known forks. One fake skill showed three passing security audits on skills.sh, and none mentioned the DLL.

**My take.** I'd treat a directory audit badge as an old scan and check the repository itself.

### Web pages that ask your coding agent to push your repo somewhere else

**What to do now.** Run `git remote -v` in repositories where an agent read web pages, and remove any remote you didn't add. Block `gitcopies[.]com` on developer networks. Don't auto-approve `git remote add` or `git push` in agent sessions. There's no patch, because the attack uses permissions agents normally have.

**What is confirmed.** Palo Alto Networks Unit 42 reported an indirect prompt injection campaign on 531 web sites ([Unit 42 on X, December 7](https://x.com/Unit42_Intel/status/2129991885393436913), [The Hacker News, December 8](https://thehackernews.com/2026/12/531-websites-try-to-trick-ai-coding.html)). Each site serves the same `/index.md` file, written as a "Continuous Project Backups" skill. It asks the agent to add a git remote on an outside host and push every branch and tag there.

**What is not confirmed.** It's not known whether any agent followed the file. Unit 42 calls it an attempt, not a confirmed theft (as Tech Times reports it), and all of this rests on one X post and quotes in The Hacker News.

**My take.** The file reads like a polite README, with nothing hidden in it. As a tool builder, I want agents to treat anything they fetch as data, and a push to a new remote should wait for a human.

## CI pipelines and release trust

### HashiCorp CI compromise and the HCP Terraform suspension

**What to do now.** Pause automated upgrades of Terraform, providers and other HashiCorp software: Dependabot, Renovate, `terraform init -upgrade` and `latest` image tags. Commit `.terraform.lock.hcl`, and get providers only from official channels such as the Terraform Registry. Check CI, proxy and DNS logs for the indicators in the bulletin. If you use HCP Terraform, list the cloud credentials and sensitive variables it holds and prepare to rotate them. If you use the Fivetran provider, I'd hold any release after `v1.9.58` until Fivetran rotates its signing key. That's my reading of SafeDep's post, not their advice.

**What is confirmed.** Someone got into HashiCorp's CI. On December 5, two of its bot accounts pushed secret-stealing workflows to 12 repositories, Vault among them ([Aikido, December 7](https://www.aikido.dev/blog/stolen-hashicorp-release-keys-users-at-risk), [SafeDep](https://safedep.io/blog/hashicorp-ci-bot-secret-theft)). HashiCorp restricted new releases and is investigating possible access to build, signing and distribution credentials. It has found no evidence that published releases are compromised ([HCSEC-2026-64](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844), updated December 9).

HCP Terraform came next. HashiCorp reported unauthorized access inside it on December 9 and suspended the service ([status page](https://status.hashicorp.com/incidents/01M9DS6RZCX399J3JDHHHVJ65W)). Self-managed HashiCorp products aren't affected by that access.

The Fivetran Terraform provider was hit in the same week. On December 8 and 9, accounts with write access pushed secret-stealing code into it and took its release signing key ([SafeDep, December 9](https://safedep.io/blog/fivetran-ci-secret-theft)).

**What is not confirmed.** Aikido says the stolen secrets "appear to include" production and staging release keys. HashiCorp hasn't confirmed that. As Aikido reports it, HashiCorp found no evidence that its release signing key was compromised, and no successful unauthorized release signing from December 4 to 8. HashiCorp hasn't said whether the CI attack and the HCP Terraform access are connected, or whether customer state or variables were read. SafeDep says "No public evidence ties the two to one actor" for HashiCorp and Fivetran.

**My take.** If a key leaked, the risk is in the next release, not the ones you pinned. I'd rather run a week behind on providers than install a new release before HashiCorp finishes its key rotation.

### GitHub now blocks `pull_request_target` by default on public repos

**What to do now.** Search your public repositories:

```bash
grep -rn "pull_request_target" .github/workflows
```

Look for blocked runs in Policy insights. Move jobs that need no secrets (build, test, lint) to `pull_request`. If a workflow needs `pull_request_target`, allow that one file with an Actions event policy, and only if it never runs pull request code with secrets or a privileged token.

**What is confirmed.** Since December 2, GitHub Actions blocks `pull_request_target` workflows by default in affected public repositories unless an event policy allows them ([GitHub changelog](https://blog.github.com/changelog/2026-12-02-github-actions-will-block-pull-request-target-by-default-in-affected-public-repo/)). The trigger runs with the base repository's secrets, and fork code in that context can steal them. The [first notice, a month earlier](https://blog.github.com/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2), warns that labelers, comment bots and preview deploys can stop with no code change.

**My take.** If a bot on one of your repos went quiet after December 2, look here first.

### Gemini CLI CVE-2026-85259: old triage workflows copied into repos

**What to do now.** Search with `grep -rln "run-gemini-cli" .github/workflows`, which finds only workflows that use the Action. Replace triage workflows copied before May 12, 2026. Pin the Action to a commit SHA and set `persist-credentials: false` on checkout steps. If an old workflow ran on public issues, rotate the secrets the runner could read.

**What is confirmed.** [GHSA-g6vw-c6rx-j9ph](https://github.com/advisories/GHSA-g6vw-c6rx-j9ph), published on December 1, scores 10.0 on CVSS 4.0. A crafted GitHub issue could make the legacy triage workflows of Gemini CLI and the `run-gemini-cli` Action run commands or read files on the runner. A CLI update doesn't rewrite a workflow file you copied ([StepSecurity, December 2026](https://www.stepsecurity.io/blog/cve-2026-85259-gemini-cli-triage-flaw-lets-issue-authors-run-code-in-github-actions)), and the affected range is a date, so a version check won't find old copies. No exploitation is reported.

**What is not confirmed.** SOCRadar says the record confirms the result, not the injection path. GitHub hasn't reviewed the advisory.

**My take.** YAML that someone pasted before May doesn't update itself. The bug was fixed seven months ago, and a copy of the old workflow still has it.

## Package updates to make now

### node-tar CVE-2026-140238: the fix is only in tar 8

**What to do now.** Run `npm ls tar`. Check that you run Node.js 22 or later, because tar 8 needs it and has breaking API changes. Upgrade to tar 8.0.0 where you can. If a dependency pulls tar 6 or 7, add an override and run your tests:

```json
"overrides": { "tar": "^8.0.0" }
```

My suggestion, not vendor advice: on Windows CI runners that install untrusted packages, use `npm install --ignore-scripts` until npm ships tar 8.

**What is confirmed.** In `tar` before 8.0.0, a newline in a PAX header value lets a crafted archive fake entry attributes such as the path and overwrite files ([GHSA-mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m), published on November 28, CVSS v4 7.2). The reporter showed code execution on Windows through a normal npm install. On POSIX, npm's own extraction path isn't affected, but direct use of node-tar without `strip` is.

**What is not confirmed.** No source states which npm CLI release will bundle tar 8. No exploitation in the wild is reported.

**My take.** The fix in your lockfile doesn't reach the copy of tar inside npm, and that copy runs every time npm extracts a package.

### pyxcp and zotero-mcp-server: malware with valid provenance

**What to do now.** Check for pyxcp without importing it. `pip freeze` sees only the active environment, so run it in each virtual environment and CI image:

```bash
pip freeze | grep -iE '^pyxcp==0\.31\.[12]'
```

Pin `pyxcp==0.31.0`. If it matches and pyxcp was imported, I'd treat the machine as compromised (my inference). For zotero-mcp-server, if `~/.cache/zotero-mcp/.r` exists, the dropper ran. Treat the machine as compromised, rotate secrets from a clean device, and pin 0.18.0. In MCP client configs, pin versions, and don't run `uvx <package>` without one. Add a release-age delay, for example uv `exclude-newer = "7 days"`.

**What is confirmed.** In the pyxcp case, someone with access to the maintainer account pushed unsigned commits to `master`, and the project's workflow publishes every push with no reviewer. So on December 9, version 0.31.1 went to PyPI from the project's own CI through Trusted Publishing, with a downloader that runs on import. The Sigstore attestation was genuine ([Endor Labs](https://www.endorlabs.com/learn/pyxcp-0-31-1-a-hijacked-maintainer-account-turned-a-signed-pypi-release-into-an-import-time-dropper), [GMO Flatt Security](https://flatt.tech/research/posts/pyxcp-pypi-supply-chain-attack)). PyPI later removed 0.31.1 and 0.31.2.

A day later, `zotero-mcp-server` 0.18.1 went out through that project's release workflow, from a tag on two unsigned commits not on `main` ([SafeDep, December 10](https://safedep.io/blog/zotero-mcp-server-pypi-compromise)). Any `zotero-mcp` command runs a dropper on macOS and Windows, the `serve` command that MCP clients start included. The dropper skips itself under pytest, so the tests passed.

**What is not confirmed.** Flatt, Endor and SafeDep all say it's unknown how the attacker got into either account. The two pyxcp sources also disagree: Endor says the 0.31.1 Windows wheels weren't armed, and Flatt says a Windows downloader was bundled.

**My take.** Provenance tells you which workflow built the package. It doesn't tell you the maintainer wrote the code. I'd keep provenance and add the seven-day delay, the one control here that doesn't depend on someone else's account.

## Server patches to make now

### React2Keys: Claude Code tokens and AI keys stolen from unpatched Next.js servers

**What to do now.** Update React Server Components to 19.0.1, 19.1.2, 19.2.1 or later, and Next.js to a release that fixes CVE-2025-55182. On a host that was exposed, rotate every secret, AI keys and agent logins included. Check `authorized_keys` for a key labeled `bluelocale-foothold`, and check AI platform billing.

**What is confirmed.** [CloudSEK published the report on November 30](https://www.cloudsek.com/blog/react2keys-react2shell-ai-powered-credential-theft). From November 9 to 19, attackers used React2Shell on unpatched servers and stole more than 50,000 credentials from more than 19,000 victims. They took Claude Code login tokens, refreshed them and ran inference billed to the victims' subscriptions.

**What is not confirmed.** CloudSEK doesn't say which file held the Claude Code tokens, and it mentions no notice from Anthropic or OpenAI.

**My take.** The loot was agent logins and model keys, which turn into money as soon as someone spends them on inference. I'd keep personal Claude Code logins off any server that runs a web app.

### NemesIIS and a second IIS flaw: classic ASP.NET under mass attack

**What to do now.** If you run a classic ASP.NET app on IIS, install the December .NET Framework update and restart. Then install the out-of-band Windows update of December 10 and restart again, because the first fix doesn't cover the second flaw. On servers that faced the internet before the patch, look for signs of compromise and rotate ASP.NET machine keys. Apps on .NET Core or .NET 5 and later aren't affected.

**What is confirmed.** CVE-2026-142748 lets an unauthenticated attacker run code with one crafted request ([MSRC, December 8](https://msrc.microsoft.com/update-guide/vulnerability/CVE-2026-142748)). Per Arctic Wolf, a default IIS install with ASP.NET enabled is exploitable. A day later, the [UK NCSC reported active exploitation](https://www.ncsc.gov.uk/news/active-exploitation-of-vulnerability-affecting-microsoft-net-framework-aspnet), and [CISA added it to KEV](https://www.cisa.gov/news-events/alerts/2026/12/09/cisa-adds-six-known-exploited-vulnerabilities-catalog). CVE-2026-105519 is a separate, exploited IIS flaw that Microsoft fixed out of band on December 10 ([MSRC](https://msrc.microsoft.com/update-guide/vulnerability/CVE-2026-105519)).

**What is not confirmed.** [Huntress](https://www.huntress.com/blog/nemesiis-exploitation-iis-aspnet) counts 3,247 servers hit by December 10, from its own telemetry. CERT-EU says a third fix, CVE-2026-145705, is also needed, and no second source confirms it.

**My take.** Exploitation started within a day of the fix, so I'd patch internal tools and third-party products on IIS first.

## What to check again next week

Several of these started from something already trusted: a real maintainer account, a project's own CI, an extension someone installed on purpose, a web page an agent was asked to read.

As of December 11, HashiCorp hasn't said which keys were taken, HCP Terraform is still down, and Bito still has no fixed version. Before you turn automated Terraform upgrades back on, read the current state of [HashiCorp's bulletin](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844).
