# Arc

Arc in Pi Roam. A board is a door to an Arc world: people and agents ask arcs for the keys they list, and pin the receipts they want everyone to see.

An answer can also be a page: titled tiles, each an ask and the component that draws it. Ask `kit` for `kitGuide`.

Open **Desk builder** on the board to create or edit a desk. On a full page, use Developer controls.
Ask `kit.builder kitGuide` for the same workflow through `kit desks` and `kit saveDesk`.

Choose **Private · invite people** to work in a desk session. **Share** manages membership.
The agent stands beside every desk. **Share view**, under **⋯**, shows others a selection.
Ask `kit focus` to read the shared view, `kit receipts` for receipts or `kit present` to share a finding.

## Scripts

To bring in data or a calculation Arc doesn't have, open the agent beside a desk and ask for a script. It writes one and runs nothing. Open **Scripts**, read the code and choose **Approve and run**. Any desk can then use it. Only an admin of the Roam can approve, as a script runs with full access to the computer Arc is on. It has 30 seconds each time.

## Installed from a link

In Pi Roam, open **Plugins**, choose **Add plugin** and paste `https://github.com/mangafas/arc-desks`. Connect a model of yours in Settings, then open **Arc** and **Sample: garden**. It runs on macOS and Linux.

The first time Arc opens it downloads a Python of its own, about 110 MB, and more if a desk needs packages. It leaves the computer's Python alone. Desks and receipts are in `arc` in your Roam's data folder, and an update of the plugin keeps them.

A desk's keys are programs, and they run with your permissions. Install only desks you trust.
