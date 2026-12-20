# Atlas Modular Improvement Plan

[中文](README.zh.md) · [Design](DESIGN.md) · [Development and verification](docs/README.md)

Open **Plugins → Modules** to search independent plugins and compare requests to keep
or run them with their actual state.
Nine topics and two scenarios share 54 independent plugins.
The unpublished manager 0.2.11 requires `@miorin/dsh-atlas-profile@0.1.4` for Settings.
Install only the manager. It supplies the matching Settings plugin.
Reload open windows after updating. This pair is incompatible with older aggregate bundles.
See the [isolated checks](docs/README.md#本地安装与开发检查) to try the pair in a disposable profile.

## Choose a topic

Expand any topic to pick individual members, or use its switch to start with its default selection.
Workspace selects five members including the workspace switcher.
Visual selects three and leaves the subtle sidebar optional.
Session selects all 14 members. List selects nine and leaves Whale post off until you choose it.
Voice selects dictation refinement.
To use Qwen3-ASR, first enable Voice input under **Plugins → Installed**.
Choose Qwen3-ASR in Voice and prepare a model in the plugin's settings.
Review the missing packages before installing.
Clear search and status filters to use the topic switches.

ACP agents and custom service hosts start off.
Select a member and review the packages needed for installation.
The runtime switch pauses and resumes your selection.
You can also keep a plugin installed independently or request that it continue running while the topic is paused.
Click the same action again to withdraw your request.

## Track and resume an installation

After confirmation, open **Plugins → Modules** or the manager's detail page in any window of this profile.
Check the current member, the completed count and the status of each member.
Closing the panel leaves the work running.

Cancel the remaining steps to stop after the current installation or switch change finishes.
Atlas keeps your selections and completed changes.
A newly installed plugin may still be waiting for activation.
Resume the unfinished steps and confirm any packages that are still missing.
If DSH requires a restart, restart it first.
Atlas checks the state and waits for you to continue.

## Align installed versions

Choose **Check versions** in either manager view.
Atlas checks installed members against the current DSH release.
Review the current and target versions, who requested each plugin and why any members were skipped.
Closing the preview leaves versions unchanged.
Opening a page or restarting DSH never starts a check.

Save your work before confirming. DSH may briefly stop and reinstall a plugin during hot reload.
Atlas keeps the previous selection and skips local links, manual overrides and active service providers.
Cancel between members. After an interruption, review the remaining versions again before confirming.
If a replacement stopped after removal, the review explicitly identifies the missing installation and its selection.

## Remove unused plugins

Withdrawing the last request leaves the plugin installed.
Choose **Check for unused plugins** in either manager view to see package names, versions, sources and current states.
Atlas explains why it skips requested or running members, uncertain ownership and unfinished operations.

Select the stopped plugins you want to remove, check the count and choose **Remove selected**.
This affects all windows of the current profile and keeps local source files intact.
Review again if another window changes a request.
Cancellation takes effect after the current member.
After a restart, choose **Review remaining plugins** and select the ones you still want to remove.
Resuming a paused topic keeps your choices and asks before reinstalling missing members.

## Combine scenarios

Open **Settings → Atlas** to combine a focused conversation layout with background work.
Adjust individual choices, review the effects, then apply.
Both scenarios and List share the session counter.
List also requests the background jobs sidebar, and Session requests title history.
Select the workspace switcher in Workspace and the subtle sidebar in Visual to keep both
after leaving the focus scenario.
Removing a scenario keeps a plugin running while another source requests it.
Restoring your last change opens an editable draft.
If another window changed the same request, reset the affected rows or discard the draft and select again.

## Check an unmet request

Manual overrides take precedence. Check both package and component switches under **Plugins → Installed**.
After an interruption, review the current state and retry the unfinished steps.

Atlas leaves older aggregate bundles alone and reports conflicts when another provider occupies the same plugin row.
