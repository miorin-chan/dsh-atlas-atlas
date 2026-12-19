# Atlas Modular Improvement Plan

[简体中文](README.zh.md)

Manage the workspace, session, list, continuity, visual, plugin, mobile, runtime,
and voice bundles—and any other installed `dsh.aggregate` bundles—from one page.
In DeepSeek Harness Web or Desktop, open **Plugins → Add plugin** and enter `@miorin/dsh-atlas-atlas`.
Once enabled, open **Plugins → Modules** to toggle bundles and expand sub-plugin settings inline.
Search by name, feature or package. For example, `git diff` finds **Repo Atelier**.
Matching words are highlighted in names and descriptions.
A note identifies any alias or translation that explains a match.
Use spaces to combine keywords.
Choose **Enabled**, **Disabled** or **Not installed** with or without a search term.
Press **Esc** in the search box or use the clear button to remove just the keywords.
Choose **All** to remove the status filter while keeping the keywords.
Open a member bundle’s details from its row and use Back to return to **Modules**.
The same controls remain available under **Plugins → Installed** on the manager’s detail page.
Enabling the tab keeps your default tab unchanged.

Choose an experience profile or high-level preferences in **Settings → Atlas**.
If you prefer not to add a tab to native Settings,
you can turn off the companion **Profile Modular Improvement Plan** row on the bundle detail page.

The manager requires DSH `0.2.2-rc.5` or newer.
DSH checks each member bundle's version requirements when it installs missing bundles from npm.
When you turn on a bundle, the manager reuses the existing installation (including a local link
or overlay) without overwriting its source.
Disable standalone VCS Panel, Sideby Note, or Resonance mode bundles
before enabling Continuity, and disable standalone visual plugins (or an older List Atlas
that still includes Peak pricing timeline) before enabling Visual.
Turning a bundle off keeps the installed copy and its plugin settings.
After upgrading or switching DSH versions, use **Check version alignment** at the top
of the manager page to inspect the target DSH version and preview every planned upgrade
or downgrade across your installed official Atlas bundles before confirming execution (local `link:` checkouts
and uninstalled bundles are skipped).

For local repository switching across `@miorin/dsh-atlas-atlas`, aggregate bundles, and individual sub-plugins,
install [Development Modular Improvement Plan](../dsh-atlas-dev/README.md) (`@miorin/dsh-atlas-dev`)
in a developer profile.

## Screenshots

The **Atlas Modular Improvement Plan** lists all nine official bundles in canonical order,
with **Workspace Modular Improvement Plan** expanded to show its five member switches.
English docs show the English interface; [README.zh.md](README.zh.md) shows the Chinese interface.

<picture> <source media="(prefers-color-scheme: dark)"
srcset="docs/assets/screenshots/main-en-dark.png"> <img width="800"
alt="Atlas Modular Improvement Plan with Workspace Modular Improvement Plan expanded to show five member switches"
src="docs/assets/screenshots/main-en-light.png"> </picture>

[Development and verification](docs/README.md)
