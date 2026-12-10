# Blood Map Studio

Make Blood maps by describing them: a **map script** (JSON) lists rooms, doors, lifts, switches,
things and what triggers what; Map Studio turns it into a `.MAP` NotBlood (and Blood) loads, and
checks that Caleb can actually play it. Built for AI agents (even small local models) and for people.

- **Rooms by description**: rectangles, L shapes, circles, rooms next to or inside rooms, floors,
  ceilings, sky, slopes, stairs, walls you can see from outside, pillars.
- **Doors, windows, openings, secret doors, corridors** between rooms, sized for Caleb.
- **Lifts, crushers, water, lava, damage, secrets, exits, teleporters, flickering lights, ambience.**
- **Links**: a switch opens a door across the map, killing all of a group opens a gate, entering a
  room spawns monsters, a timer, a lift that only a lever moves. Channels, relays and combination
  switches are worked out for you.
- **About 400 textures by name** (`brick_red`, `grass`, `metal_door` ...) and every thing Blood has
  by name (`tommy gun`, `axe zombie`, `skull key`, `pine tree` ...).
- **29 templates**: house, tower, manor, chapel, crypt, warehouse, courtyard, garden, hedge maze,
  graveyard, arena, pool, bridge, stairs, ramp, platform, lift, pillars, cover, pit, corridor, hall,
  secret room, teleporters, ambush, bloodbath starts, weapons, switch door, exit. Place, turn and
  combine them; put your own rooms in them.
- **A checker that speaks plainly**: "the key is behind the door it opens", "Caleb can't get here
  from the start", "can't get back out of the pit", "door only 384 wide", with a `fix:` for each. Its
  numbers come from measuring Caleb in the real game (steps up to 496, jumps onto 1440).

## Use it

```sh
node bin/msmap.js new estate -o my_map.json      # start from an example
node bin/msmap.js build my_map.json --svg top.svg  # -> MY_MAP.MAP, plus a picture from above
node bin/msmap.js check SOME.MAP                   # check any map
node bin/msmap.js templates tower                  # what a template does and its options
node bin/msmap.js textures red brick               # find textures
node bin/msmap.js things shotgun                   # find things
node bin/msmap.js guide                            # the whole guide
```

The guide for writing scripts is [AGENTS.md](AGENTS.md). Give it to an agent (or have it run
`msmap guide`).

### As an MCP server

`bin/msmap-mcp.js` is an MCP server (stdio, no dependencies) with the tools `guide`, `build_map`,
`check_map`, `fix_map`, `list_templates`, `describe_template`, `list_textures`, `list_things`,
`list_themes`, `example` and `render_topview`. For Claude Code:

```sh
claude mcp add blood-maps -- node /path/to/NotBlood-Chosen/tools/mapstudio/bin/msmap-mcp.js
```

Other clients: a stdio server with the command `node` and the argument `.../bin/msmap-mcp.js`.

### In the real game

`node tools/gametest.js MAP.MAP --game GAME_DIR --at x,y,angle --do "wait 800; shot view"` starts
NotBlood on a virtual screen (Linux: Xvfb, ImageMagick, xdotool, and a `notblood` built with
`make blood`), walks, presses keys and takes screenshots. `tools/calibrate.js` measures how high Caleb
can step and jump. You need your own Blood game files.

## Files

| file | what |
|---|---|
| `lib/compile.js` | map script → map |
| `lib/templates.js` | the templates |
| `lib/check.js` | reachability, keys, traps, sizes; `fix()` repairs |
| `lib/validate.js` | structure checks |
| `lib/geometry.js` | rooms painted on a plane → sectors and walls |
| `lib/blood.js` | things, keys, sounds, Caleb's measurements |
| `lib/textures.js` `lib/tileinfo.js` | texture names and themes, tile sizes (numbers only) |
| `lib/topview.js` | the picture from above |
| `lib/studio.js` | what the command line and MCP server share |
| `bin/msmap.js` `bin/msmap-mcp.js` | command line, MCP server |
| `tests/` | `npm test` |

The `.MAP` reading and writing is `../mapeditor/mapfile.js`.
