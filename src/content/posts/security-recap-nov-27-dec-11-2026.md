---
title: "Security recap, Nov 27 to Dec 11 2026: AI coding tools, CI and packages"
date: 2026-12-11
updated: 2026-12-25
theme: safety
description: "Bito, HashiCorp, tar, pyxcp and six more: ten security events for people who build with AI coding tools. What to check, rotate or update comes first for each one."
tags: [security, ai-coding-tools, supply-chain]
draft: false
---

Did you use one of these between November 27 and December 11, 2026? Then start here:

- **Bito in your editor:** remove it, and rotate the keys from the workspaces that were open.
- **IIS on a Windows server:** install the December 2026 updates or later ones, for CVE-2026-145705 too, and restart. If the server faced the internet without them, treat it as compromised: check what an attacker left on it, then rotate its machine keys and the passwords in `web.config`.
- **HCP Terraform:** look in the audit log for API tokens that somebody else used. If your tier has no audit log, replace every old token.
- **pyxcp 0.31.1 or 0.31.2, or zotero-mcp-server 0.18.1:** if it ran, treat the machine as compromised.

After that, I'd commit `.terraform.lock.hcl` if you use Terraform, add a seven-day delay on new package versions, and put `git push` to a new remote behind a human approval in agent sessions.

I build tools that run inside AI coding sessions: skim, Markdown Script and devflow. So I read security news with one question in mind. Does this change what I let an agent run on my machine, or what I pull into a build? These two weeks gave me more yes answers than usual.

Each of the ten events starts with what to do, so you can stop there if you're in a hurry. After that comes what's confirmed, with the sources, what's open if anything is, and my own take.

## AI coding tools are now a way in

### Bito AI code review extension: an open local server

**What to do now.** Remove or disable the extension first. If a version before 1.7.1 ran in your VS Code or Grok Build (formerly Cursor), then rotate SSH keys and API keys from workspaces that were open while it ran, and check recently changed workspace files, shell start-up files and Git hooks. Signing out doesn't revoke the session token, so ask Bito support to revoke it. Keep it off until Bito or Akamai confirms that 1.7.1 is the fix.

**What is confirmed.** [Akamai published the flaw chain on December 3](https://www.akamai.com/blog/security-research/2026/dec/akamai-bito-flaw-950k-installs-command-execution). The extension has more than 952,000 installs. Versions 1.6.8 and 1.7.0 start an unauthenticated local HTTP server that allows file read, file overwrite and command execution as you. Any local process can reach it, an npm or PyPI install script included. Akamai told Bito in June and published after 177 days with no CVE and no fixed version. A day later, version 1.7.1 was on the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Bito.Bito). No exploitation in the wild is reported.

**What is open.** Neither Bito nor Akamai has confirmed that 1.7.1 closes the hole, so assume that it doesn't.

**My take.** This is the one I'd act on first. A bad install script is a normal risk in any week, and this extension gave it command execution as you with no prompt.

### Fake MCP servers and agent skills on GitHub (MIOU and TrojanPony)

**What to do now.** Install MCP servers and skills only from the maker's own repository, and check the account name in the install command. Read the start-up code before the first run. Treat a skill that ships an `.exe` or `.dll` as a binary package. If you ran one of these, reimage the machine and rotate credentials from a clean device, GitHub tokens first. For MIOU, Apiiro publishes [detection rules](https://github.com/apiiro/miou-detection).

**What is confirmed.** MIOU is a set of fake crypto tools, security tools and MCP servers on GitHub that carry a stealer ([The Hacker News, December 2026](https://thehackernews.com/2026/12/fake-mcp-servers-on-github-target.html)). In Apiiro's Windows test, per The Hacker News, the malware started before the agent's first tool call, so the approval prompt didn't stop it. Apiiro published it on November 26, and on December 14, [OpenSourceMalware still found 1,354 of these repositories online](https://opensourcemalware.com/blog/miou-malware-fake-tools).

TrojanPony is a set of fake "improved" skills that install a Windows trojan through a malicious `libcurl.dll`. [StepSecurity found](https://www.stepsecurity.io/blog/trojanpony-fake-ai-agent-skill-forks-analysis) the DLL in 499 of 500 known forks. One fake skill showed three passing security audits on skills.sh, and none mentioned the DLL.

**My take.** I'd treat a directory audit badge as an old scan and check the repository itself.

### Web pages that ask your coding agent to push your repo somewhere else

**What to do now.** Run `git remote -v` in repositories where an agent read web pages, and remove any remote you didn't add. Block `gitcopies[.]com` on developer networks. Don't auto-approve `git remote add` or `git push` in agent sessions. There's no patch, because the attack uses permissions agents normally have.

**What is confirmed.** Palo Alto Networks Unit 42 reported an indirect prompt injection campaign on 531 web sites ([Unit 42 on X, December 7](https://x.com/Unit42_Intel/status/2129991885393436913), [The Hacker News, December 8](https://thehackernews.com/2026/12/531-websites-try-to-trick-ai-coding.html)). Each site serves the same `/index.md` file, written as a "Continuous Project Backups" skill. It asks the agent to add a git remote on an outside host and push every branch and tag there.

**What is open.** It's not known whether any agent followed the file, and Unit 42 didn't connect to the server ([its note, with the list of sites](https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel/blob/main/2026-12-05-AI-agent-targeted-index.md-files.txt)). If you find a remote that you didn't add, assume that the push worked, and rotate the secrets in the repository's history.

**My take.** The file reads like a polite README, with nothing hidden in it. As a tool builder, I want agents to treat anything they fetch as data, and a push to a new remote should wait for a human.

## CI pipelines and release trust

### HashiCorp CI compromise and the HCP Terraform suspension

**What to do now.** If you use HCP Terraform, look in the audit log for API tokens that somebody else used. Replace those tokens, and rotate the cloud credentials that they could reach. Only the Standard and Premium tiers have that log, and HashiCorp keeps the entries of those weeks until December 28, 2026, so save them before that day. Without the log, replace every old token. HashiCorp turned auto-apply off in all workspaces. Turn it back on only where you want it.

For Terraform itself, commit `.terraform.lock.hcl`, and get providers only from official channels such as the Terraform Registry. Check CI, proxy and DNS logs from early December for the indicators in the bulletin. If you use the Fivetran provider, I'd take a release after `v1.9.58` only if it's signed with a new key, not with `BD40EF4531102765`. That's my own rule, not Fivetran's advice.

**What is confirmed.** Someone got into HashiCorp's CI. On December 5, two bot accounts pushed secret-stealing workflows to 12 repositories, Vault among them ([Aikido, December 7](https://www.aikido.dev/blog/stolen-hashicorp-release-keys-users-at-risk), [SafeDep](https://safedep.io/blog/hashicorp-ci-bot-secret-theft)). HashiCorp found no evidence that its signing keys or a published release were compromised ([HCSEC-2026-64](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844), entries of December 15 and 17).

HashiCorp suspended HCP Terraform on December 9 and restored it on December 15. API tokens of a small group of customers, which it notified, may have been misused. HashiCorp found no evidence that customer data was accessed through a compromise of the platform itself. Self-managed products aren't affected.

The Fivetran Terraform provider was hit in the same week. On December 8 and 9, accounts with write access pushed secret-stealing code into it and took its release signing key ([SafeDep, December 9](https://safedep.io/blog/fivetran-ci-secret-theft)). [Fivetran says](https://trust.fivetran.com) that the key is revoked, that future releases get a new one, and that it found no sign of a changed release.

**What is open.** Aikido says the stolen secrets "appear to include" production and staging release keys, and HashiCorp's own result speaks against that. HashiCorp doesn't say how the customers' tokens got out, or whether that is connected to the CI attack. On December 7 it advised a pause on automated upgrades, and the bulletin doesn't say that the pause is over.

**My take.** If a key leaks, the risk is in the next release, not the ones you pinned. I'd rather run a week behind on providers than install a new release on its first day.

### GitHub now blocks `pull_request_target` by default on public repos

**What to do now.** Search your public repositories:

```bash
grep -rn "pull_request_target" .github/workflows
```

Look for blocked runs in Policy insights. Move jobs that need no secrets (build, test, lint) to `pull_request`. If a workflow needs `pull_request_target`, allow that one file with an Actions event policy, and only if it never runs pull request code with secrets or a privileged token.

**What is confirmed.** Since December 2, GitHub Actions blocks `pull_request_target` workflows by default in affected public repositories unless an event policy allows them ([GitHub changelog](https://blog.github.com/changelog/2026-12-02-github-actions-will-block-pull-request-target-by-default-in-affected-public-repo/)). The trigger runs with the base repository's secrets, and fork code in that context can steal them. GitHub's [first notice](https://blog.github.com/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2) warns that labelers, comment bots and preview deploys can stop.

**My take.** If a bot on one of your repos went quiet after December 2, look here first.

### Gemini CLI CVE-2026-85259: old triage workflows copied into repos

**What to do now.** Search with `grep -rlE "run-gemini-cli|@google/gemini-cli" .github`, which finds the Action and the CLI. Replace triage workflows copied before May 12, 2026. Pin the Action to the commit SHA of a current release and set `persist-credentials: false` on checkout steps. If an old workflow ran on public issues, rotate the secrets the runner could read.

**What is confirmed.** [GHSA-g6vw-c6rx-j9ph](https://github.com/advisories/GHSA-g6vw-c6rx-j9ph), published on December 1, scores 10.0 on CVSS 4.0. A crafted GitHub issue could make the legacy triage workflows of Gemini CLI and the `run-gemini-cli` Action run commands or read files on the runner. A CLI update doesn't rewrite a workflow file you copied ([StepSecurity, December 2026](https://www.stepsecurity.io/blog/cve-2026-85259-gemini-cli-triage-flaw-lets-issue-authors-run-code-in-github-actions)), and the affected range is a date, so a version check won't find old copies. No exploitation is reported.

**What is open.** GitHub hasn't reviewed the advisory. Go by the date: assume that every copy from before May 12, 2026 is affected.

**My take.** YAML that someone pasted before May 2026 doesn't update itself. The bug was fixed that month, and a copy of the old workflow still has it.

## Package updates to make now

### node-tar CVE-2026-140238: the fix is only in tar 8

**What to do now.** Run `npm ls tar`. Check that you run Node.js 22 or later, because tar 8 needs it and has breaking API changes. Upgrade to tar 8.1.9 or later where you can: 8.0.0 fixes this flaw, and the releases after it fix [others](https://github.com/isaacs/node-tar/security/advisories). If a dependency pulls tar 6 or 7, update that dependency first. If it has no release with tar 8, add an override. It can break the dependency, so run your tests:

```json
"overrides": { "tar": "^8.1.9" }
```

My suggestion, not vendor advice: on Windows CI runners that install untrusted packages, use `npm install --ignore-scripts` until npm ships tar 8. It stops the scripts, but [not the overwritten files](https://blog.ostorlab.co/node-tar-26-cves-including-npm-rce-cve-2026-140238.html).

**What is confirmed.** In `tar` before 8.0.0, a crafted archive can overwrite files that it doesn't list ([GHSA-mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m), published on November 28, CVSS v4 7.2). The reporter showed code execution on Windows through a normal npm install. On POSIX, npm's own extraction path isn't affected, but direct use of node-tar without `strip` is.

**What is open.** No source states which npm CLI release will bundle tar 8. If `npm -v` says 12.2.3 or lower, assume that npm on Windows has the flaw. No exploitation in the wild is reported.

**My take.** The fix in your lockfile doesn't reach the copy of tar inside npm, and that copy runs every time npm extracts a package.

### pyxcp and zotero-mcp-server: malware with valid provenance

**What to do now.** Check for pyxcp without importing it. `pip freeze` sees only the active environment, so run it in each virtual environment and CI image:

```bash
pip freeze | grep -iE '^pyxcp==0\.31\.[12]'
```

The command doesn't show a version that was replaced later, so search your lock files and build logs for 0.31.1 and 0.31.2 too. If you find one and pyxcp was imported, treat the machine as compromised: rebuild it, and rotate every secret it held. Then pin `pyxcp==0.31.0`. For zotero-mcp-server, if `~/.cache/zotero-mcp/.r` exists, the dropper ran. Treat the machine as compromised, rotate secrets from a clean device, clear the package caches (`uv cache clean zotero-mcp-server`, `pip cache purge`), and pin 0.18.0. If you pulled one of its container images between December 10 and 15, delete it and pull it again. In MCP client configs, pin versions, and don't run `uvx <package>` without one. Add a release-age delay, for example uv `exclude-newer = "7 days"`.

**What is confirmed.** In the pyxcp case, someone with access to the maintainer account pushed unsigned commits to `master`, and the project's workflow publishes every push with no reviewer. So on December 9, version 0.31.1 went to PyPI from the project's own CI through Trusted Publishing, with a downloader that runs on import. The Sigstore attestation was genuine ([Endor Labs](https://www.endorlabs.com/learn/pyxcp-0-31-1-a-hijacked-maintainer-account-turned-a-signed-pypi-release-into-an-import-time-dropper), [GMO Flatt Security](https://flatt.tech/research/posts/pyxcp-pypi-supply-chain-attack)). PyPI later removed 0.31.1 and 0.31.2.

A day later, `zotero-mcp-server` 0.18.1 went out through that project's release workflow, from a tag on two unsigned commits not on `main` ([SafeDep, December 10](https://safedep.io/blog/zotero-mcp-server-pypi-compromise)). Any `zotero-mcp` command runs a dropper on macOS and Windows, the `serve` command that MCP clients start included.

**What is open.** It's unknown how the attacker got into either account. The zotero-mcp maintainer [believes that account credentials were stolen](https://github.com/54yyyu/zotero-mcp/issues/955). Endor and Flatt disagree on whether pyxcp 0.31.1 was armed on Windows, so assume that it was.

**My take.** Provenance tells you which workflow built the package. It doesn't tell you the maintainer wrote the code. I'd keep provenance and add the seven-day delay, the one control here that doesn't depend on someone else's account.

## Server patches to make now

### React2Keys: Claude Code tokens and AI keys stolen from unpatched Next.js servers

**What to do now.** Update React Server Components to 19.0.9, 19.1.10, 19.2.9, 19.3.1 or later, and Next.js to 15.5.29, 16.4.5 or later. Older releases that fix React2Shell (CVE-2025-55182) still have [a second critical flaw](https://github.com/advisories/GHSA-xqc2-xf4c-x3h3). On a host that was exposed, rotate every secret, AI keys and agent logins included. Check `authorized_keys` for a key labeled `bluelocale-foothold`, and check AI platform billing.

**What is confirmed.** [CloudSEK published the report on November 30](https://www.cloudsek.com/blog/react2keys-react2shell-ai-powered-credential-theft). [From November 9 to 19](https://www.bleepingcomputer.com/news/security/ai-powered-react2keys-campaign-steals-secrets-from-400-organizations), attackers used React2Shell on unpatched servers and stole more than 50,000 credentials from more than 19,000 victims. They took Claude Code login tokens, refreshed them and ran inference billed to the victims' subscriptions.

**What is open.** CloudSEK mentions no notice from Anthropic or OpenAI. So don't wait for one: assume that every login on an exposed host was taken.

**My take.** The loot was agent logins and model keys, which turn into money as soon as someone spends them on inference. I'd keep personal Claude Code logins off any server that runs a web app.

### NemesIIS and two more IIS flaws, all three exploited

**What to do now.** On a Windows server with IIS, install two updates and restart: the .NET Framework update of December 8, 2026, and the Windows update of December 10, or later ones. The first fixes CVE-2026-142748 (NemesIIS). The second is cumulative and fixes CVE-2026-145705 and CVE-2026-105519. Check that both are installed and that the server has restarted: some Hyper-V systems weren't offered them before December 23. Windows Server 2012 and 2012 R2 get no fix, so take those sites off the internet and move them to a supported version.

If a server faced the internet without the updates, [treat it as compromised](https://www.huntress.com/blog/nemesiis-exploitation-iis-aspnet) and look for what an attacker left. Then rotate ASP.NET machine keys and the passwords in `web.config`, because a stolen key works until you replace it. New keys end the open sessions, data encrypted with the old key can become unreadable, and every server of a web farm needs the same new key.

Apps on .NET Core or .NET 5 and later aren't affected by NemesIIS, but their server still needs the Windows update. CVE-2026-105519 also affects Visual Studio 2017 to 2026, so update that too.

**What is confirmed.** CVE-2026-142748 lets an unauthenticated attacker run code with one crafted request ([MSRC, December 8](https://msrc.microsoft.com/update-guide/vulnerability/CVE-2026-142748)). A day later, the [UK NCSC reported active exploitation](https://www.ncsc.gov.uk/news/active-exploitation-of-vulnerability-affecting-microsoft-net-framework-aspnet), and [CISA added it to KEV](https://www.cisa.gov/news-events/alerts/2026/12/09/cisa-adds-six-known-exploited-vulnerabilities-catalog). CVE-2026-105519 is a separate, exploited IIS flaw that Microsoft fixed out of band on December 10 ([MSRC](https://msrc.microsoft.com/update-guide/vulnerability/CVE-2026-105519)).

CVE-2026-145705 is in HTTP.sys, the part of Windows under IIS, and lets an unauthenticated attacker read server memory. Microsoft fixed it on December 8, and since December 16 [its page](https://msrc.microsoft.com/update-guide/vulnerability/CVE-2026-145705) says that it "has reliable evidence of exploitation". According to [CERT-EU](https://www.cert.europa.eu/publications/security-advisories/2026-024), it can leak `web.config`, with the machine key if it's written there, and other programs that use HTTP.sys may be affected too.

**What is open.** [Huntress](https://www.huntress.com/blog/nemesiis-exploitation-iis-aspnet) counts at least 3,722 servers hit by December 15, from its own telemetry. If your server was reachable without the update, treat it as compromised, and assume that the secrets in `web.config` were read.

**My take.** Exploitation started within a day of the fix, so I'd patch internal tools and third-party products on IIS first.

## Before you turn something back on

Several of these started from something already trusted: a real maintainer account, a project's own CI, an extension someone installed on purpose, a web page an agent was asked to read.

Three pages tell you if it's time: [HashiCorp's bulletin](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-9-2026/78844) for automated Terraform upgrades, [Akamai's post](https://www.akamai.com/blog/security-research/2026/dec/akamai-bito-flaw-950k-installs-command-execution) for the Bito extension, and [the provider's page in the Terraform Registry](https://registry.terraform.io/providers/fivetran/fivetran/latest) for a Fivetran release after `v1.9.58`.
