// The story: used by the player guide and the fighter screen. Places, bosses and people already in the game keep their names from world.mjs.
export const WORLD = [
  'The wind on the Windward Isle is alive. It carries seeds, rain and voices, and for longer than anyone can count, people called Windkeepers have shown it where to go. They did it with three beacons and a rule: nobody keeps the wind for themselves.',
  'One of them broke the rule. They were the best of them all, and when the storms grew worse they took all the wind into their own hands to stop it. It worked for a day. Then the wind would not leave, and neither would its keeper. The isle calls them the Tempest Sovereign now.',
  'The other keepers could not win. They shut the Sovereign on the northern summit behind four storm seals and gave the seals to the four strongest creatures on the isle. That held for generations. But a storm leaks. It got into the creatures that guard the seals, then into the small ones, and one by one the beacons went dark.',
  'You wake at the overlook with a weapon in your hands and no memory of picking it up. That is how it has always gone. A keeper does not choose a path. The path chooses them, and then they find out whether they can choose it back.'];
export const PEOPLE = {
  Mara: 'Keeps the hearth at Hearthwick and has fed every traveler for thirty years. She will not say how many came back.',
  Ivo: 'Listens to the wind chimes in Fernhollow and writes down what they say. Most of it is weather.',
  Suri: 'Trades out of Saffron Rest on the edge of the dunes. She has seen all four great creatures and only ran from three.' };
export const PLACES = [
  ['The beacons', 'Dawnspire by the lake, Emberwatch on the eastern ridge, and Cloudrest above the falls. Wake one and it teaches you something.'],
  ['The Listening Arch', 'Stand under it on a still day and you can hear tomorrow’s wind.'],
  ['Firefly Garden', 'Planted by nobody. The lights go out when someone lies.'],
  ['The Fallen Observatory', 'The keepers watched the storm from here until the storm watched back.'],
  ['Pilgrim Steps', 'Keepers climbed them to give up their names. Some of the names are still there.'],
  ['The Sand Cathedral', 'The bones of something larger than any creature alive.'],
  ['Stillwater Hollow', 'The one place on the isle where the wind never goes.']];
export const FOES = {
  briarhorn: 'Once led the herds to water. The forest grew into it, and now it charges at anything that moves.',
  tidecaller: 'It sang the fishing boats home through the snow. It still sings. There are no boats.',
  glasswing: 'Every dragonfly on the isle is her child. She guards the dunes as if they were all still small.',
  basalt: 'It slept under the ash for a thousand years. The storm was the first thing rude enough to wake it.',
  sovereign: 'The last Windkeeper to hold all the wind. Does not feel like the villain. Thinks you are weather.' };
export const MODES = {
  duel: 'Keepers settled arguments in the old ring. The storm around it was added later, to keep arguments short.',
  war: 'Dawn says the beacons belong to everyone. Dusk says that is how the last storm started.',
  raid: 'In a lean season even friends hide what they have, and go looking for what you have.',
  hearth: 'The storm hates a fire someone else lit.' };
/** One entry for each fighter, in the order of STYLES: the path, then the man and the woman who walk it. */
export const FIGHTERS = [
  { path: 'The Dawnguard', lore: 'The oldest path. Dawnguards stood at the beacon doors and learned to wait: let the blow come, turn it, answer once.', who: [['Rowan', 'A stable hand who picked up a sword to save a horse. Still slightly surprised that it worked.'], ['Kestrel', 'The youngest guard ever sworn in at Dawnspire. She was on duty the night it went dark.']] },
  { path: 'The Hillbreakers', lore: 'Quarry folk from the eastern ridge. They do not dodge, because a mountain does not dodge.', who: [['Torvald', 'Built half of Hearthwick. Knocked down the other half while showing someone how.'], ['Brenna', 'Won her axe by arm-wrestling its owner. Has never lost it, or let anyone forget.']] },
  { path: 'The Reapers of Stillwater', lore: 'Marsh harvesters who worked with a blade on a chain so they never had to step into the water. Then something began stepping out.', who: [['Corvin', 'Speaks so little that people thank him for conversations he did not have.'], ['Vesper', 'Collects debts for people too frightened to ask. Keeps ten percent and all the good stories.']] },
  { path: 'The Stormtouched', lore: 'Struck by lightning and not killed. The wind argues with them, and sometimes they win.', who: [['Idris', 'A scholar of the Observatory. He was taking notes when it fell, and he finished the page.'], ['Selene', 'Hears the Sovereign in every storm. Has not told the others that she understands the words.']] },
  { path: 'The Fernhollow Fangs', lore: 'Messengers who ran the forest roads at night with two short blades and no lamp.', who: [['Finch', 'Has never been caught. Has also never been on time.'], ['Poppy', 'Smiles, waves, and is behind you.']] },
  { path: 'The Bell Ring', lore: 'Boxers of Saffron Rest, who fight to the beat of the market bell. The longer the bell rings, the harder they hit.', who: [['Dez', 'Nine years unbeaten. He retired to sell fruit. It lasted a week.'], ['Sunny', 'The reigning champion, and everybody’s friend. Apologizes before the fight, not after.']] },
  { path: 'The Long Hunt', lore: 'Snow hunters who follow one animal for a season and thank it at the end.', who: [['Garrick', 'Has tracked Briarhorn for three winters. He is no longer sure who is following whom.'], ['Maren', 'Fed her whole village through the dark year. Hates being called a hero, and hates being late for dinner more.']] },
  { path: 'The Farsight', lore: 'Watchers on the cliffs. They sent arrows with news tied to them, long before they sent any without.', who: [['Tobin', 'Never misses. Will tell you so. Has missed twice.'], ['Lark', 'Can name any bird by its shadow. Shoots first and names it afterwards.']] }];
