# Circle City

Dez Calloway can diagnose a bad bearing by ear. Two years ago, a rival crew pinned a parts theft on them and ended their career in the Crossroads 500 pits. Now their cousin Kit has eight days to make rent on a Fountain Square garage. The first job back in town puts one of the missing gearboxes in Dez’s hands.

**Tone.** Teen. Give a serious moment room to land. Save the jokes for the cost of parking, the size of the tenderloin and the orange barrels that have outlasted three city administrations. No gore, slurs, borrowed dialogue or impressions of real people.

## Cast and performance

| Character | What to play |
| --- | --- |
| Dez Calloway (they/them) | Former pit mechanic. Lead with what the part tells them. Let the joke arrive a beat later. Dez knows exactly what the six apprentices stand to lose. |
| Kit | Dez’s cousin, usually in teal coveralls. She can quote a customer down to the penny. An apology takes longer. |
| Eleanor “Nell” Bell | Runs Hoosier Detail & Respray. Happy to talk about a paint job. Admitting who drove the cars could cost her half her business. Save the full name for the broadcast. |
| Mags | Race announcer and rock DJ. Fast on the mic, exact about times. A suspicious result makes Mags slow down. |
| Bea | Broad Ripple presenter. People who call in about a lost bicycle end up telling Bea what else they saw that night. Leave space for the answer. |
| Cass | Sports host. Tracks the bench, the floor crew and the halftime act as closely as the starters. That attention gives six people an alibi. |
| Victor | Rival crew chief. Believes keeping forty people employed justifies sacrificing six. Make his offers sound like favors he could still take back. |
| Chief Steward Pike | Sells places on the grid to buyers of Victor’s stolen gearboxes. Keep Pike off camera. The timing board and pit radio tell the story. |

## Campaign · spoilers

[Mission steps](../src/gameplay/missions.ts) set the route and objectives. The [scene script](../src/story/scenes.json) gives each job one conversation at a stop along the route. The eight days to make rent are story time. Only explicit timed objectives count down during play.

### Act I · Back Home Again

1. **Home stretch.** Take the gearbox from Monument Circle to Kit’s Garage. Three dots under the paint identify the part Victor accused Dez of stealing.
2. **A loose thread.** Meet Nell at the fountain and follow one of six identical silver sedans to Market Street.
3. **Paint it over.** Catch the courier, shake the patrols and get the manifest to Nell. Someone signed for yesterday’s shipment as Dez.
4. **Brick by brick.** Carry a benefit poster from Mass Ave to Bea’s canal studio for a scan. A tiny trombone drawn over the Y gives away the copied autograph.
5. **Under the lights.** Confront Victor at the Circle. Beat the downtown clock to earn a spare Oval entry from Mags.

### Act II · Month of May

6. **Quiet hours.** Kit admits cashing Victor’s check. Keep watch while she copies the serial numbers, then deliver them to Cass at Painbridge Fieldhouse.
7. **Wrong side of the river.** Track the shipment west from the stadium. Victor’s chop shop has the old team stock and Dez’s favorite stool.
8. **Qualifying trim.** Qualify at the Oval. Pike drops Dez from the grid in favor of a driver who bought six gearboxes.
9. **Dead radio.** Follow Bea’s lead from Broad Ripple to Eagle Creek. The recording catches Pike selling the spot. Dez recognizes the squeak of the stool behind Victor. Make a backup by the White River before the timed run home.
10. **Checkered flag.** Deliver the evidence to race control. Pike is suspended and Dez is cleared. Victor claims his six apprentices signed confessions.

### Act III · Checkered Flag

11. **Box score.** Collect shift cards from Cass and halftime footage from the library. All six were changing tires on a basketball court during the theft. Bring the proof to Nell.
12. **Undercoat.** Nell admits she drove the cars back after the respray. Victor loaded the trunks himself. While Nell heads to the studio, catch Victor’s courier and bring the signed paint order to Kit.
13. **Open mic.** Get Kit to the canal before airtime. She follows Nell on air and reveals she returned the money. Listeners start booking repairs. Take the appeal to the Statehouse.
14. **Last offer.** In pit lane, Victor offers the whole operation for a settlement. Dez asks for the stool. The board ousts Victor and Pike, clears all six and restores Dez’s entry. Run a lap for the night shift.
15. **Room for six.** Pick up six tool rolls and seven tenderloins. Double back for the eighth sandwich at the Circle. Back home, rent is paid and Kit can take three apprentices per shift. She fixed the squeak. Dez finally updates the voicemail.

## Staging and pacing

Every conversation starts at a stop. Three meetings require getting out, at Fountain Square, Kit’s Garage and Eagle Creek. The step list tracks handoffs, so evidence and supplies need no separate inventory. The [shot helper](../src/story/shots.ts) uses the same line lengths as the director and voice track. Keep scene identifiers and zero-based line order stable when changing the script.

The first pickup is 69 metres ahead of the Meridian start. Give players time to learn the brakes and turn onto the Circle. The two long stretches of **Dead radio** are untimed, with a checkpoint after each pickup. Time pressure returns on the last leg. The qualifying clock stops at the last gate so the driver can pull up for the result. In **Checkered flag** the car must keep at least 35% condition through the handoff.

## Neighborhoods and regulars

Use [the city anchors](../src/gameplay/locations.ts) for staging. Streets follow Indianapolis at 1:1 scale. The people, businesses, teams and race are fictional.

- **Mile Square.** Head north on South Meridian for Monument Circle. Find SalesFarce Tower to the northeast and the limestone Statehouse to the west. CircleGo buses share the grid with CCPD patrols.
- **Mass Ave and Fountain Square.** Red brick, theater marquees and patios to the northeast. Follow Virginia Avenue southeast for the fountain, duckpin bowling and Kit’s Garage. Summer thunderstorms roll in fast. Road work lasts all four seasons.
- **Stadium and Canal.** The Circle City Clydes play at Lugnut Oil Dome. The Pacemakers play at Painbridge Fieldhouse. Game traffic backs up to Union Station. The canal walk offers a quiet place to talk.
- **Speedway.** Head west across the White River for the Oval, the timing tower and the warehouse row behind the pits. In May, even the corner stores fly checkered flags.
- **North side.** Broad Ripple and the Monon Trail sit well north of downtown. Eagle Creek lies a long drive west of the trail. Beyond the beltway, cornfields run to the horizon.

The Greasy Noodle books blues and country soul. St. Ember’s takes reservations. Pork Authority sells plate-sized tenderloins and Pie Squared guarantees a corner slice. Switchyard Savings gets first crack at everyone’s paycheck.

## Off the clock

Yellow Finch’s **Night shift** runs a fare from Union Station to the fieldhouse before tip-off. GrubHoosier’s **Extra crispy** sends a hot tenderloin from Court Street to Mass Ave. Club 317 times **Six blocks out** downtown. The Oval club offers a **Crossroads 500** lap. A golden construction barrel marks the city’s rarest sight, an unobstructed parking spot.

## Car radio

| Station | Sound | Host |
| --- | --- | --- |
| WRPL 88.3 | Broad Ripple indie | Bea reads missed connections from the trail |
| WREV 101.7 | garage rock | Mags calls traffic like a race |
| WFLD 96.9 | country soul | Sonny keeps a running count of road closures |
| WLOP 93.1 | house | Loop Long mixes late shifts |
| WBRK 105.5 | instrumental hip-hop | Cass hosts the pickup court report |

Use rights-cleared local playlists or seeded procedural music. Keep [station breaks](../src/universe/broadcasts.json) short enough to hear between turns. Reserve Bea’s public correction and Loop’s garage tribute for their story cues.
