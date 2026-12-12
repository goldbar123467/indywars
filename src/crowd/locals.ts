import type { Context } from './types'

// Names and little two-beat stories stay with the pedestrian across district boundaries.
const names = [
  'Gus', 'Ruth', 'Ellis', 'Jo', 'Lou', 'Paz', 'Curtis', 'Minnie',
  'Nico', 'Avis', 'Walt', 'Etta', 'Imani', 'Vern', 'Ray', 'Lark',
  'Alma', 'Ed', 'Carmen', 'Toby', 'Ira', 'Max', 'Dot', 'Shay',
  'Lin', 'Rory', 'Mabel', 'Rae', 'Quinn', 'Abel', 'Izzy', 'Val',
  'Perry', 'Rosa', 'Em', 'Gwen', 'Syd', 'Tess', 'Drew', 'Malik',
  'Jules', 'Nia', 'Cal', 'Opal', 'Levon', 'Fran', 'Ari', 'Omar',
  'Morgan', 'Frankie', 'Noor', 'Ana', 'Dev', 'Jess', 'Della', 'Hal',
  'Mel', 'Dana', 'Ollie', 'Ada', 'Oz', 'Toni', 'Pip', 'Jada',
  'Pearl', 'Kris', 'Dean', 'Benny', 'Ren', 'Greta', 'Pat', 'Zuri',
  'Ty', 'Garrett', 'Flo', 'Andy', 'Casey', 'Sage', 'Nat', 'Kai',
]

export const localName: (id: number, context: Context) => string = id => names[id % names.length]

const stories = [
  ['I sew patches on pit jackets. You in the trade?', 'I know those hands. Black under the nails till July.'],
  ['My kid called a game on WBRK last week.', 'Just the last free throw. We saved it on three phones.'],
  ['Used to drive the night bus. I still count heads.', 'Fourteen years. Never once got to finish a song.'],
  ['My sister drew the pig on the Pork Authority bags.', 'See the curly tail? That’s her signature.'],
  ['I told Bea on WRPL I missed someone on the trail.', 'She read it out. Now I’ve got two dates and a walking club.'],
  ['Know anybody who needs a drummer?', 'I come with a van. That usually seals it.'],
  ['Kit once paid me in spare tires.', 'They fit. Best summer I ever had.'],
  ['My dad scored every lap of the Five Hundred by hand.', 'I keep his pencil in the glove box. Still sharp.'],
  ['I paint the letters on theater doors.', 'The trick is spelling it backwards from inside.'],
  ['My first car had a floor you could see through.', 'Dropped my house key on Meridian doing thirty.'],
  ['I bake sugar cream pies for the second shift.', 'Always save a heel of crust for the dishwasher.'],
  ['I record street sounds for Loop Long.', 'That snare on the late show? A loose drain cover.'],
  ['Ever tried duckpin bowling with a bad wrist?', 'I bowl lefty now. My average went up eleven.'],
  ['My uncle calls every orange barrel by name.', 'He’s on his fourth Steve this block.'],
  ['I used to work the visitors’ bench at the Fieldhouse.', 'Best seat in the house if you like laundry.'],
  ['I’m learning to drive stick. Got any advice?', 'My brother just keeps yelling “feel it.” I feel plenty.'],
  ['I dress the windows at Switchyard Savings.', 'They let me put a little train in at Christmas.'],
  ['My folks met in a line for tenderloins.', 'They still split one on their anniversary.'],
  ['I pick up loose change on my walk to work.', 'Bought a whole muffler that way. Took six years.'],
  ['I can tell a car by the sound of its door.', 'Coupes go clunk. My truck goes clunk, then clunk again.'],
]

const directions: Record<Context['place'], string> = {
  circle: 'Club 317 runs a time trial from the Circle. Six blocks, if you’re good.',
  court: 'GrubHoosier drivers pick up on Court. Keep that bag upright.',
  shop: 'Need a fresh coat? Nell runs Hoosier Detail southwest of the Circle.',
  garage: 'Kit keeps the lifts in Fountain Square, just northwest of the plaza.',
  steps: 'From the fountain, head northwest for Kit’s garage.',
  tower: 'SalesFarce is northeast of the Circle. Handy when you’re turned around.',
  mass: 'The GrubHoosier run ends at the theaters on Mass Ave.',
  state: 'The Statehouse and the Circle line up. Head east for the monument.',
  rail: 'Yellow Finch picks up at Union Station. Ask for the night shift.',
  stadium: 'The Dome’s west of Union Station. The Fieldhouse is east.',
  hoops: 'That Yellow Finch fare from Union Station wants the Fieldhouse by tip-off.',
  canal: 'The library’s east of the canal. I walk it on my lunch break.',
  police: 'If you’re meeting somebody at the station, ask which station.',
  hospital: 'Give the hospital doors some room. Shift change gets busy.',
  speedway: 'Want a lap time? The Oval club runs the Crossroads 500 course.',
  pit: 'Pit lane’s on the north side. Ask any of the crew.',
  ripple: 'Walk east from Broad Ripple to pick up the Monon.',
  monon: 'Broad Ripple’s just west of the trail. You can hear the sound checks.',
  lake: 'Eagle Creek’s well northwest of the Oval. Pack a lunch.',
  bridge: 'Cross the White River going east for downtown.',
  belt: 'Looking for the Circle? Follow Meridian south from the north belt.',
  east: 'Stick to Market going west. The monument’s hard to miss.',
  north: 'Follow Meridian south. You’ll pass the library before the Circle.',
  south: 'On South Meridian the Dome’s to the west, the Fieldhouse east.',
  west: 'Washington takes you over the White River into town.',
  market: 'Market meets the Circle on the east side. That’s where I get off.',
  indy: 'Keep going west past the Circle for the Statehouse.',
  library: 'I return my books on the way downtown. Straight south to the Circle.',
  viaduct: 'The Dome’s west of the viaduct. You’ll hear the crowd first.',
  ramp: 'Heading to the theaters? Mass Ave cuts southwest from the loop.',
}

const districts: Partial<Record<Context['district'], [string, string]>> = {
  circle: ['The lunch crowd does one lap of the Circle and calls it a hike.', 'The last bus sounds so loud between those towers.'],
  mass: ['They rehearse with the doors open on Mass. Free matinee.', 'Wait till the curtain call. Everybody spills onto Mass at once.'],
  canal: ['First one under the bridge gets the best echo.', 'My date tried to sing down by the canal. The ducks left.'],
  stadium: ['I can tell who’s playing by the price of parking.', 'The Clydes win, everybody honks. They lose, everybody honks.'],
  steps: ['We settle bets with a game of duckpins in Fountain Square.', 'My feet hurt just thinking about those dance lessons at the Square.'],
  ramp: ['I take the long way. I like knowing which lane I’m in.', 'All I hear from my apartment is tires on the loop.'],
  speedway: ['When they practice at the Oval, the spoons in my drawer rattle.', 'The first quiet night after race week, nobody can sleep.'],
  ripple: ['They sweep up guitar picks by the handful in Broad Ripple.', 'Two bands playing next door to each other. Same key for once.'],
  monon: ['A bicycle bell on the Monon means keep right.', 'On the trail after dark, every twig sounds like a deer.'],
  lake: ['The herons at Eagle Creek stand taller than my nephew.', 'Hear those frogs? That’s why I leave the radio off out here.'],
  belt: ['You can smell the corn before you see the beltway.', 'Out by the belt you can count the stars between the trucks.'],
}

const weather = {
  wet: ['Mind that curb. The puddle goes clear up to my sock.', 'I left my windows down. Both of them.', 'Got a spare bag? I’m trying to keep this pie dry.', 'My umbrella’s halfway to Ohio by now.'],
  morning: ['First bus in and the coffee’s already cold.', 'That bakery smells good enough to miss a bus for.', 'I hear WREV through my neighbor’s wall every morning.', 'You up early too? I’ve got the opening shift.'],
  day: ['I get twenty minutes for lunch. Ten if I hit every light.', 'The pie at Pie Squared counts as lunch, right?', 'Wish I’d taken the shady side of the street.', 'All that walking and my bus just passed me.'],
  evening: ['Everybody clocks out at five and tries the same shortcut.', 'I promised I’d bring home dinner. Any votes?', 'One more block and my work shoes come off.', 'Cass has the pickup scores before I even get home.'],
  night: ['Loop Long keeps me awake on the way home.', 'I love this shift. All the parking I want.', 'A hot tenderloin tastes better after dark.', 'My porch light’s on a timer. It gave up hours ago.'],
}

export function talkLine(id: number, context: Context, visit: number): string {
  const { district, place, wet, night, hour } = context
  const story = stories[id % stories.length]
  const period = wet ? 'wet' : night ? 'night' : hour < 11 ? 'morning' : hour >= 17 ? 'evening' : 'day'
  const remarks = weather[period]
  const local = districts[district] ?? ['I take the bus to work and walk home.', 'I know the way home by the porch lights.']
  // Stagger introductions so a group doesn't all give the same directions.
  const turn = visit % 5
  const start = id % 2 === 0 ? 0 : 1 + Math.floor(id / 2) % 3
  if (turn === start || turn === start + 1) return story[turn - start]
  const aside = turn < start ? turn : turn - 2
  switch ((aside + Math.floor(id / 2)) % 3) {
    case 0: return directions[place]
    case 1: return local[night ? 1 : 0]
    default: return remarks[(id + Math.floor(visit / 5)) % remarks.length]
  }
}

export type Reaction = 'horn' | 'nearMiss' | 'crash' | 'siren' | 'flee' | 'rain'

const reactions: Record<Reaction, string[]> = {
  horn: ['I hear you!', 'Go around!', 'Is that for me?', 'Try it in tune!', 'You know me or something?'],
  nearMiss: ['Hey! My toes!', 'There’s a curb for a reason!', 'Easy, champ!', 'Whoa, back up!', 'You owe me a coffee!'],
  crash: ['Everybody okay?', 'Did you see that?', 'Call a tow!', 'Watch the glass!', 'Give ’em some room!'],
  siren: ['Let ’em through!', 'Here they come!', 'Clear the corner!', 'Pull over already!', 'Get off the street!'],
  flee: ['This way!', 'Come on, move!', 'Back up!', 'Get inside!', 'Keep going!'],
  rain: ['There goes my hair.', 'Quick, under here!', 'So much for clear skies.', 'Who left the top down?', 'And I just washed it!'],
}

export function reactionLine(kind: Reaction, id: number, sequence: number): string {
  const lines = reactions[kind]
  return lines[(id * 3 + sequence) % lines.length]
}
