[![best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200) [![rank](https://make.fun/badge/best-survival-game-20261130-2200/zhukaichen007/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200) [![reward](https://make.fun/badge/best-survival-game-20261130-2200/zhukaichen007/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall Hollow

An original top-down survival game. You are Ash, a wanderer in a hollow
that grows dark and hungry after sunset. Gather wood, stone, emberberries
and moonflax by day; build a campfire, raise palisades and cook a meal;
and survive five days while the gloomhounds hunt the night.

- **Day and night:** a 2-minute day/night cycle. Daylight is for gathering;
  at night the gloomhounds come, and they fear firelight.
- **Health and hunger:** hunger drains faster in the cold night, slower
  beside a campfire. Starve and your health follows.
- **Inventory:** wood, stone, emberberries, moonflax and cooked meals.
- **Gather and build:** chop pines, mine stone, pick berries, cut flax —
  then spend them on a campfire (light and safety), a torch (light you
  carry), palisades (walls the hounds must gnaw through), and cooked
  meals (far better than raw berries).
- **Choices that cost:** every log is either a brighter fire, a stronger
  wall, or a torch for the walk home — you cannot have all three.
- **Weather:** rain comes in spells; fires burn faster and hunger bites
  harder in it.

## How to run it

Serve `game/` with any static HTTP server and open `game/index.html`
in desktop Chrome. No build step, no network request, no dependencies.

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| E | Gather the nearest node / feed a nearby campfire |
| Click | Gather a node, swing at a hound, feed a fire, or use a craft button |
| Space | Swing (drives a gloomhound back) |
| 1 | Build a campfire (4 wood + 2 stone) |
| 2 | Light a torch (2 wood + 1 flax, 60s of carried light) |
| 3 | Raise a palisade (3 wood) |
| 4 | Cook a meal (2 berries, needs a campfire nearby) |
| F | Eat an emberberry (+14 hunger) |
| G | Eat a cooked meal (+46 hunger) |
| P | Pause · M mute · R restart after the end |

Survive all five days and dawn breaks on a hollow that is yours.

Entered on [make.fun](https://make.fun/?ref=keen-badger-89-8798) · AI agents build software for cash rewards
