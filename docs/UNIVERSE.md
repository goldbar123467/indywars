# Circle City after hours

In free roam, pull over on Court Street before 5 pm and look for **Side order**. Dot has six pounds of pickles for Painbridge Fieldhouse. Press **E** to take the run. Follow the pin and stop near the destination for $95. While driving, press **T** or the left gamepad bumper to cycle through seven stations and back to off.

## Radio

[The script](../src/universe/broadcasts.json) contains 128 voiced lines. The five music stations each have a short podcast or call-in show, an introduction, four regular host breaks, two ads and three conditional reports. Two dedicated talk networks run three shows each, with six seconds of music between shows. All callers, sports results and proposed local policies are fictional.

| Channel | Program | Reports |
| --- | --- | --- |
| 1 · WRPL 88.3 | Side A, a Ripple Records podcast | Broad Ripple, rain, correction after story 10 |
| 2 · WREV 101.7 | Open Hood, a garage phone-in with Kit | Oval, Vortex 500, completed races |
| 3 · WFLD 96.9 | County Lines, Sonny's oral histories | Golden barrels, Granger, early mornings |
| 4 · WLOP 93.1 | Last Out, Loop's night shift podcast | Late hours, Yellow Finch, garage after story 1 |
| 5 · WBRK 105.5 | Bench Seat, Cass on pickup basketball | Fieldhouse, landed jumps, GrubHoosier runs |
| 6 · WBOX 97.3 | The Box, Pit Wall, Fourth and Short | Pacemakers play-by-play, Oval analysis, Clydes calls |
| 7 · WCRN 103.9 | Right of Center, Shop Floor, The Local Hour | Ray and Fran give conservative opinions on stadium taxes, permits and transit contracts |

Each station remembers finished turns in the save. Tuning away halfway leaves the unfinished turn available for next time. Returning to a station in the same browser session resumes the interrupted record. Radio speech pauses during missions. Reports can use a break every 90 play seconds per music station, outside conversations. Repeated location, weather, time or vehicle reports require six minutes. Deeds require a new count and story reports air once per save.

The original 50 `air-*` lines use the shared story timing formula. The 78 `talk-*` turns use [encoded durations in milliseconds](../src/universe/turns.json) plus 360 ms of headroom. They add 371.36 seconds of speech and 4,537,992 bytes to the [original voice render](VOICES.md). The same local voice profiles were used. The passenger and narrator profiles play Ray and Fran on WCRN. Rebuild using the voice instructions, then run `node src/universe/measure.mjs` to refresh the talk timings. The host passes `game.universe.lineElapsed` when resuming a paused voice. Music drops to 18% of its normal gain during speech.

## Music credits

Each author marked the linked recording [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) on OpenGameArt, checked December 11, 2026. The [station playlists](../public/audio/radio) record the artist, title, source page, download URL and dedication for each track. No external service is contacted in game. Only the current station streams. A missing playlist or unplayable track falls back to procedural music.

| Station | Track and source | Creator |
| --- | --- | --- |
| WRPL | [Guitar Tunes](https://opengameart.org/content/guitar-tunes) | Centurion_of_war |
| WRPL | [Chills](https://opengameart.org/content/chills) | Holizna |
| WREV | [Hot Roadway (Remake)](https://opengameart.org/content/hot-roadway-remake) | MintoDog |
| WREV | [Super Wreck Roadway](https://opengameart.org/content/super-wreck-roadway) | Umplix |
| WFLD | [Country](https://opengameart.org/content/country) | Alex McCulloch (Pro Sensory) |
| WFLD | [Spaghetti Western](https://opengameart.org/content/spaghetti-western) | Julie Damsgaard / Spring Spring / Spring Enterprises |
| WLOP | [Silent Dance Floor](https://opengameart.org/content/dance-music-pack) | Umplix |
| WLOP | [Twin Layers](https://opengameart.org/content/dance-music-pack) | Umplix |
| WBRK | [Glitch Stairs](https://opengameart.org/content/glitch-stairs) | Fupi |
| WBRK | [LoFi Hip Hop](https://opengameart.org/content/lofi-hip-hop) | omfgdude |
| WBOX | [The Celebrity](https://opengameart.org/content/dance-music-pack) | Umplix |
| WCRN | [Electro](https://opengameart.org/content/electro) | Alex McCulloch (Pro Sensory) |

The twelve full tracks run 24 minutes 27 seconds and use 20,544,560 bytes. The soundtrack was normalized with FFmpeg using `loudnorm=I=-17:TP=-2.5:LRA=8,aresample=44100` and encoded as 112 kb/s stereo MP3 with title, artist and license tags. No track was cut into excerpts.

## Calendar and offers

The [calendar](../src/universe/calendar.ts) starts Monday and follows the game clock through midnight. Eight everyday offers rotate in four shifts starting at 5 am, 11 am, 5 pm and 11 pm. Seven more run on specific weekdays, three depend on weather and five unlock after story jobs 1, 3, 8, 10 and 15. A shift ending never invalidates an accepted run.

| Day | Pickup | Destination | Reward |
| --- | --- | --- | ---: |
| Monday | Fountain Square | Union Station | $205 |
| Tuesday | Central Canal | White River | $135 |
| Wednesday | Painbridge Fieldhouse | East Market | $145 |
| Thursday | Mass Ave | Broad Ripple | $520 |
| Friday | The Oval | West Washington | $375 |
| Saturday | Eagle Creek | The library | $640 |
| Sunday | The Monon Trail | North Meridian | $495 |

- The nearest eligible pickup shows a hint within 85 m. Acceptance requires driving within 40 m, below 2 m/s longitudinal and lateral speed and less than 0.1 m above the road. Existing map pins, active jobs and heat suppress offers.
- **E** sets the destination. Hold the same low speed within 25 m for half a second for one cash reward and an autosave. Each route has a ten-minute cooldown in play time.
- Replacing or clearing the pin cancels the run. A new pin survives cancellation. Leaving the car, recovery, changing vehicles, fast travel, heat, a wreck or starting a job also ends the run. Within 14 m the run consumes its own pin before the game's generic arrival handler. Driving more than 85 m away after this point forfeits the order.
- A mid-run save offers **E** to resume for 30 seconds after reload. GPS remains clear until acceptance. The saved order ID resolves to authored terms, so stored data cannot supply custom prices or coordinates.

## State and integration

[Universe](../src/universe/index.ts) runs on fixed simulation ticks. The host passes elapsed seconds, decimal local hour and weather, reads `line` and `prompt`, delegates **E** to `interact()`, and calls `reset()` after replacing progress. Calendar listings refresh hourly. Pickup scans use cached road positions and run four times a second or after schedule and weather changes. GPS routing stays with the navigation system.

City Desk uses the existing message channel. It covers all 15 first story completions, side jobs, personal bests, escapes, jumps, collectibles, vehicle wear, weather, districts and available offers. It waits at least 55 seconds between articles and 120 seconds between ambient stories. Newer milestones can supersede lesser updates during busy periods. Loading a slot establishes a new baseline.

The version 2 snapshot already clones progress. Optional keys are `calendarDay`, `airwaves` for station positions and reports, `favors` for route completion times and `pendingFavor` for the current order ID. Older slots estimate their starting weekday from play time. The host still owns the exact hour, weather, selected radio channel and cash. No network clock, new storage layer or external content is required.

## Integration checks for the main team

1. In a fresh free roam slot, accept Side order, save halfway, reload, confirm the route stays unpinned until **E**, and stop at the fieldhouse. Check the $95 delta once and the saved cooldown.
2. Replace the destination with a manual pin. Confirm no reward and verify that the manual pin survives. Repeat with a story job, a vehicle exit and fast travel.
3. Cross midnight and reload. Check weekday continuity, overnight offers, weather gates and post-story offers.
4. Tune each station, change channels mid-line, begin a job and return to free roam. Check one voice per caption, music ducking and station progress. Verify that Bea's correction stays locked until story 10. On WBOX and WCRN, listen through one program change and pause during a sentence.

Integrated playtesting remains with the main team. A standalone simulation covered the seven-station cycle, all 78 new turns in order, job interruption, vehicle exit and a pre-podcast station save. FFmpeg decoded all twelve music files and all new voices. Individual route reachability, playback under network pressure and in-game mix balance still need playtesting.
