# Circle City after hours

In free roam, pull over on Court Street before 5 pm and look for **Side order**. Dot has six pounds of pickles for Painbridge Fieldhouse. Press **E** to take the run. Follow the pin and stop near the destination for $95. Tune with **T** while driving. The sixth position turns the radio off.

## Radio

[The script](../src/universe/broadcasts.json) contains 50 original lines, with stable voice keys from `air-0` through `air-49`. Each station has an introduction, four installments, two ads and three conditional reports.

| Channel | Program | Reports |
| --- | --- | --- |
| 1 · WRPL 88.3 | Bea reads Monon missed connections | Broad Ripple, rain, correction after story 10 |
| 2 · WREV 101.7 | Mags calls the bus versus the wedding cake | Oval, Vortex 500, completed races |
| 3 · WFLD 96.9 | Sonny counts road closures | Golden barrels, Granger, early mornings |
| 4 · WLOP 93.1 | Loop builds a beat from night shift sounds | Late hours, Yellow Finch, garage after story 1 |
| 5 · WBRK 105.5 | Cass covers the north court pickup game | Fieldhouse, landed jumps, GrubHoosier runs |

The station remembers each finished installment. Tuning away halfway leaves it available for next time. Reports can use a break every 90 play seconds per station. Repeat location, weather, time or vehicle reports require six minutes. Deeds require a new count and story reports air once per save. Radio speech pauses during missions. The main loop owns voice playback, subtitles, music and the switch disabling legacy DJ lines. Radio captions follow the shared story timing formula. The host can pass `game.universe.lineElapsed` to `voices.play` to resume at the correct offset after pausing.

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
4. Tune each station, change channels mid-line, begin a job and return to free roam. Check one voice per caption, the normal music gaps and station progress. Verify that Bea's correction stays locked until story 10.

These checks are pending integrated QA. Authoring and source review covered the simulation interfaces, story gates and script handoff. Pickup and drop positions use the nearest mapped road. Individual route reachability, audio timing and browser performance still need playtesting.
