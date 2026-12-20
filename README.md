# Atlas Modular Improvement Plan

[中文](README.zh.md) · [Design](DESIGN.md) · [Development and verification](docs/README.md)

Open **Plugins → Modules** to search independent plugins and compare requests to keep
or run them with their actual state.
This guide covers the unpublished source.
Three topics and two scenarios share 28 independent plugins.
Use a matching build of `@miorin/dsh-atlas-profile`.
See the [isolated checks](docs/README.md#本地安装与开发检查) to try the pair in a disposable profile.

## Choose a topic

Expand Session or List to pick individual members, or use a topic switch to start with its default selection.
Session selects all 14 members. List selects nine and leaves Whale post off until you choose it.
Review the missing packages before installing.
Clear search and status filters to use the topic switches.

ACP agents and custom service hosts start off.
Select a member and review the packages needed for installation.
The runtime switch pauses and resumes your selection.
You can also keep a plugin installed independently or request that it continue running while the topic is paused.
Click the same action again to withdraw your request.

## Combine scenarios

Open **Settings → Atlas** to combine a focused conversation layout with background work.
Adjust individual choices, review the effects, then apply.
Both scenarios and List share the session counter.
List also requests the background jobs sidebar, and Session requests title history.
Removing a scenario keeps a plugin running while another source requests it.
Restoring your last change opens an editable draft.
If another window changed the same request, reset the affected rows or discard the draft and select again.

## Check an unmet request

Manual overrides take precedence. Check both package and component switches under **Plugins → Installed**.
After an interruption, review the current state and retry the unfinished steps.
Withdrawing the last request leaves the plugin installed.
You control removal through DSH.

Atlas leaves older aggregate bundles alone and reports conflicts when another provider occupies the same plugin row.
The remaining topics and bulk version alignment are still pending.
