# Interactive motion skills

Skills that let an AI coding agent build interactive motion for the web: pieces you can touch, not videos you watch.

You bring your own material (a 3D model, an image, a logo). The agent asks a few plain questions, builds the piece,
checks it, and puts it into your website. What you get is real code running in the page, so it reacts to the
cursor, to scrolling, to your own buttons.

They work with any agent that can read a file and run a command: Claude Code, Codex, Antigravity, Cursor and
others. Nothing here is tied to one model.

## The skills

| [**dither-morph**](skills/dither-morph) | [**forge-reveal**](skills/forge-reveal) |
|---|---|
| [<img src="skills/dither-morph/demo/preview.gif" width="340" alt="A marble bust made of halftone dots rearranges itself into an old computer, then a robot arm">](skills/dither-morph) | [<img src="skills/forge-reveal/demo/preview.gif" width="340" alt="A heavy tracked excavator materializes across a glowing orange wireframe, spark cloud, and 90-degree CAD trace frontier onto a reflective dark studio floor">](skills/forge-reveal) |
| A 3D model drawn as halftone dots. The dots push apart under the cursor, and one model rearranges itself into the next. | A 3D model forged into view as you scroll — across a glowing wireframe, spark cloud, and 90-degree CAD trace frontier onto a reflective studio floor, with a live cursor section-plane cutaway. |
| [**fluid-glass**](skills/fluid-glass) | |
| [<img src="skills/fluid-glass/demo/preview.gif" width="340" alt="A 3-card smoked glass Fintech Kit showing Scheduled Payments, Treasury Yield, and Corporate Spend over swirling Silk, Wave, and Ferro GPU fluids">](skills/fluid-glass) | |
| Refractive frosted glass card kits for fintech metrics, KPIs, or custom HTML — alive at the bottom with five switchable real-time GPU fluid simulations (`Silk`, `Ink`, `Wave`, `Ferro`, `Caustic`) sharing one lightweight WebGL2 context. | |

More are on the way. Each skill is a folder of its own and works without the others.

## Use one

1. Get the repository:

   ```
   git clone https://github.com/pparth230/Interactive-Motion-skills
   ```

2. Give your agent the skill you want. Either copy its folder into your agent's skills folder:

   | agent | command |
   |---|---|
   | Claude Code | `cp -r Interactive-Motion-skills/skills/dither-morph ~/.claude/skills/` |
   | Codex | `cp -r Interactive-Motion-skills/skills/dither-morph ~/.codex/skills/` |

   or leave it where it is and say:

   > Read SKILL.md in Interactive-Motion-skills/skills/dither-morph and follow it.

   The second way works in every agent, including ones with no skill system.

3. Ask for what you want, or just name the skill. It will ask you what it needs.

Every skill also runs by hand, without an agent. Each folder's own README says how.

## What every skill here does

- **Asks first.** A short round of plain questions, so you know what to supply and what is possible.
- **One command.** Each skill sets up what it needs by itself. Nothing is installed system-wide.
- **Checks its own work.** It looks at the result before showing it to you, and says what it could not judge.
- **Ends in your site.** The output is a small drop-in piece, and the agent wires it into the page you already
  have: plain HTML, React, Next.js, Astro, Svelte, Vue, or a frame for site builders.
- **No lock-in.** Plain files you can read, change and host anywhere.

## Licence

MIT. See [LICENSE](LICENSE).
