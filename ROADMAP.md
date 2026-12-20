# Roadmap: longer term upgrades

Ideas Andy has asked to keep for later. Nothing here is started. Before building any of it, propose a plan and wait for his "go". Gameplay changes apply to every game with no option (see `CLAUDE.md`).

## Smart region colors (four color idea)

Today each region gets the palette color at its index (`pal[g % pal.length]` in `buildBoard`). Both games have 10 palette colors and at most 10 regions (boards go up to 10 by 10), so every region on a board has its own color.

Idea: assign colors by region adjacency instead. Regions that share an edge (not just a corner) must differ, and everything else may repeat, so a game can use a short palette (about 5 or 6 colors, and by the four color theorem 4 can always work) and boards larger than 10 by 10 need no extra colors. Use a small backtracking or DSatur coloring over the region graph, and keep it deterministic for a given puzzle so a level always looks the same.

Things to check before keeping it:
- Two separate patches of the same color may read as one region to a player, which hurts a game where regions are the rules. Look at it on screen at several board sizes before deciding.
- The colorblind patterns use `g % 10 + 1`, so they stay unique per region and still tell regions apart.
- Regions must be connected for the adjacency idea to hold (check the generator).
- A game that wants distinct colors per region should still be able to keep its current palette.
