# Arc

Arc in Pi Roam. A board is a door to an Arc world: people and agents ask arcs for the keys they list, and pin the receipts they want everyone to see.

An answer can also be a page: titled tiles, each an ask and the component that draws it. Ask `kit` for `kitGuide`.

Open **Desk builder** on the board to create or edit a desk. On a full page, use Developer controls.
Ask `kit.builder kitGuide` for the same workflow through `kit desks` and `kit saveDesk`.

Choose **Private · invite people** to work in a desk session. **Share** manages membership.
The agent stands beside every desk. **Share view**, under **⋯**, shows others a selection.
Ask `kit focus` to read the shared view, `kit receipts` for receipts or `kit present` to share a finding.

## Scripts

To bring in data or a calculation Arc doesn't have, open the agent beside a desk and ask for a script. It writes one and runs nothing. Open **Scripts**, read the code and choose **Approve and run**. Any desk can then use it. Only an admin of the Roam can approve, as a script runs with full access to the computer Arc is on. It has two minutes each time.

## Installed from a link

In Pi Roam, open **Plugins**, choose **Add plugin** and paste `https://github.com/mangafas/arc-desks`. Connect a model of yours in Settings, then open **Arc**. It opens on **Credit portfolio**, a finished desk. Press its name to reach **Sample: garden**, or to make a desk of your own. It runs on macOS and Linux.

The first time Arc opens it downloads a Python of its own, about 110 MB, and the packages the credit desk calculates with. All of it takes about 600 MB on disk. It leaves the computer's Python alone. Desks and receipts are in `arc` in your Roam's data folder, and an update of the plugin keeps them.

In the credit desk the companies, trades, filings and market prices are real and up to December 2026. The bank, its loans, people and decisions are invented. The prices have terms of their own, from Yahoo and from ICE through FRED; the MIT licence covers the code. An update leaves every page and key you changed as it is.

A desk's keys are programs, and they run with your permissions. Install only desks you trust.
