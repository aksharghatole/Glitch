# Glitch Runner: Overdrive

A browser-based arcade driving game with free roam, checkpoint time trials, street races, police pursuit, traffic, drifting, nitro, and persistent cash and records. The game uses Canvas and vanilla JavaScript; it has no runtime dependencies.

## Run locally

Serve the repository root over HTTP so the browser can load JavaScript modules:

```sh
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). The game can also be deployed as a static site.

## Controls

- **Drive:** WASD or the on-screen joystick
- **Nitro:** hold Shift or press the Nitro touch button
- **Drift:** Space or the Drift touch button
- **Mouse:** steer when the WASD + Mouse control mode is selected
- **Garage:** buy and equip vehicles or one-time upgrades between runs from the start screen
- **Settings:** select a control mode, adjust sound volume, or mute audio

The garage lists vehicle acceleration, top speed, momentum, and nitro recovery before purchase; owned upgrades show their one-time price and modifier. Equipped loadouts apply when a new run starts. The HUD tracks speed, heat, cash, and nitro. Time trials require passing checkpoints in order; completed trials award cash and save a personal best. Police pursuit escalates with heat, while collisions and drifting are handled by the driving simulation.

## Tests

Use Node.js 22 or later:

```sh
npm test
```

The test suite covers activities, audio, collisions, drifting, impacts, pursuit, races, traffic, and vehicle rendering. GitHub Actions also checks JavaScript syntax before running the tests.
