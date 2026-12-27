# Volle Hütte

A co-op restaurant for the couch, inspired by Overcooked. The crew runs the kitchen **and** the dining room.
Name, places, figures, sounds and tunes are our own.

## Goals

- Everybody has a job of their own, several people can share one. People depend on each other and have to shout.
- Each job sees something different on its phone; the guest's words and the money are seen there only.
- Funny. Three places at the start, more later. Not a goal: playing against each other, unlocking, saving.

## Approaches

- **Fixed jobs (chosen by the user):** the kitchen stays in the kitchen, the service in the dining room, the hatch is between them.
- Everybody may help everywhere and is only quicker at their own job: more flexible, but in the end all do all.

## Rules

- Jobs: **Vorbereitung** (fetch, cut, throw dough, wash up), **Herd** (heat, meat off the spit, plates, hatch),
  **Service** (take orders, serve, clear), **Kasse** (seat guests, give change, calm people down).
- Free jobs are taken by computers („Auto“), or go to whoever works in the same room; with nobody in a room, to everybody.
  Only who has jobs in both rooms may use the door.
- An order is typed in on the phone from what the guest says. The kitchen cooks what was typed. Wrong by one thing: the guest eats it and grumbles,
  no tip. More: the guest sends it back. „Nachfragen“ corrects it.
- Mood falls while guests wait; at zero they leave. Paying: change by hand; too much costs money, too little costs mood.
- A shift is 4 minutes, then no new guests, and at most 45 seconds for the last ones. Up to three stars from the mood of all guests, reviews, an award for everyone.
- Left on the heat: burnt, then fire. Whoever is hit falls over and loses what they carry; plates go to the sink.
- Dönerladen: the spit goes mad and throws meat until someone holds it; at night the disco crowd comes.
  Pizzeria: missed dough sticks to the ceiling and comes down later. Steakhouse: how well done the steak is, and a bull that runs through the dining room.
- Guests: normal, influencer, granny, hurried, critic (counts three times), party people.
- A phone that is away: a computer does its job.

## Our calls

Guests per minute grow with the crew. The leader chooses the place. Steering as in Kutter: stick and two buttons that say what they do.

## Two jobs or four (0.20.0)

After the first evenings: the leader chooses in the lobby between two jobs, kitchen and service, and the four from above. Two is the default. The four roles stay the building blocks of the rules; the kitchen is stove and preparation, the service is service and till. A side of the house without anybody is done by all. Changing the number keeps everybody on their side. Stick and buttons stay the same: at a waiting table an angry guest is calmed down first, otherwise the button asks again. Computers with the same job share it; one beside a person does everything.

## Recipes and signs (0.20.0)

From the sofa many ingredients look alike, and nobody knew how to cook the dishes. So the cooks' phones have a cookbook ("Rezepte"); tapping an order opens the recipe for exactly that order, with its extra wish. The hint line names what is missing. On the big screen every crate has a picture and a name, and everything on a counter or in somebody's hands has a small sign: what it is, then a knife (still has to be cut) or a flame (has to be heated). A plate that fits an order is green. The signs only show what was typed in, never what the guest really wanted.

## Groups of up to four (0.20.0)

Tables have two or four chairs. Three or more only fit at a large one; one or two may sit anywhere, but then block a large one. There are never more large groups in the house than large tables, so whoever waits in vain waits because of the seating. At the door those are taken along first for whom a table is free; led guests can be sent back into the line. After a large group it takes longer until the next one comes, and a table of four waits longer for its food. Alone at most two come together, in twos at most three. Twelve plates instead of nine.

## Career (0.20.0)

A shift alone is over after four minutes. In a career its stars and its money stay: stars open the places one after the other (0, 3, 7, 11 and 16), the money is for the shop between two evenings. Three things are offered; everybody votes on the phone, the majority wins, a tie is decided by lot, and the leader can end the vote. Things work in every place. Each star also pays 25 €, or two people would need thirty evenings for what six buy in ten. After every evening with a star a place gets a little fuller, up to a limit. No evening costs anything, so nobody can get stuck.

The career is one entry in the browser of the big screen, written at the end of a shift and after a purchase. Whoever ends a shift early gets nothing. Another television has its own career.

Imbisswagen: the truck drives. Three seconds after the warning everything that lies on a counter slides one place, three times; off the edge it is gone, unless empty hands stand there. Stoves and boards hold what is on them. Sushi-Bar: a belt runs from the kitchen past the guests. Those beside it take the plate that is theirs, the others have to be served. When the belt goes mad, plates fly until someone holds the motor. Both places can also be chosen for a single shift.

## Special evenings and goals (0.21.0)

A special evening has to be recognised at first sight, from the sofa. So each has its own room, light, guests, tune, noises and card at the beginning (the clock waits while they read), and one thing that goes differently:

- Hochzeit: arch of flowers, red carpet, cake, hearts and petals. Bride and groom come first and count four times; afterwards they dance until the end. Two in three guests want the same dish. The bouquet lands in a pink circle; empty hands there earn 10 € and good moods. The tune begins with the bridal chorus everybody knows (Wagner, long in the public domain).
- Stromausfall: night outside, candles on the tables, a lamp on every head. The fuse blows again and again; without power stoves are slow, belt and dish washer stand still. Someone has to hold the button at the yellow box. The phones still tell everything, the signs on the big screen only show near somebody.
- Fußballabend: the dining room is a pitch, the match runs on a screen. Fans in red and blue do not want to sit next to each other. After the whistle red circles show who is about to jump up; whoever stands there falls.
- Kontrolle vom Ordnungsamt: grey, tape, cones, a van. The clerk walks everywhere and names one of five rules; after fifteen seconds it has to be true. How many were passed counts for the stars.

The mishaps of the place come less often on such evenings. In a career every third evening is special, beginning with the third, in a fixed order; it is announced in the lobby before it. In a single shift the leader chooses, and may take a surprise.

Every shift has one of nine goals. It pays 30 € if the evening is worth a star at all, or doing nothing would be the best way to break nothing. Goals that need more grow with the crew. One about the critic makes sure that a critic comes.

## Two more places: a mountain hut and a castle (0.22.0)

Each place needs a mishap that asks for something new from the crew, so these two were taken from six ideas. A space station and a leaking boat were left out because things slide about there as in the truck; a ghost house and a beach bar can still come.

- Both have a fire of their own that has to be looked after all evening: a bar above it, 0 to 1. Below a quarter everything cooks slowly, at nothing hardly at all. A power cut does not matter to it.
- Berghütte „Zur letzten Lawine“, 22 stars: the stove eats wood, which the preparation fetches from the other end of the kitchen. After a warning an avalanche closes the entrance and knocks over whoever stands there. Nobody comes or goes until it is shovelled away (it also melts, slowly); then everybody who waited outside comes at once.
- Burgschänke „Zum satten Drachen“, 30 stars: a dragon heats grill and pots. He eats anything from the kitchen, burnt things fill him most. Fed too much he sneezes: red circles, then whoever stands there falls and a pan is on fire. Now and then he sneezes anyway, or, if he is hungry, takes what lies about. The dining room goes around the kitchen on three sides.
- Computers fetch wood, feed him before he is hungry, never too much, and shovel.

## A fifth special evening: the birthday (0.23.0)

Works in all seven places. The first group is always children; two in three tables are children, the rest mostly their parents.

- Two or three children run between the tables, with a red circle under them while they run. Whoever walks into one falls. Whoever stands still, or is caught up from behind, does not: the child turns around. So nobody can be knocked over while typing an order.
- A child that waits changes its mind, at most twice. The ticket changes by itself, blinks on the big screen and is announced to the kitchen. A plate that is already complete for its ticket is safe.
- 58 seconds before the doors close the cake appears at the far end of the dining room from the pink circle. It is carried in both hands, slowly, without dashing, and may be put down. In one piece it is worth 20 €, good moods and weight for the stars; dropped, the children eat it off the floor, and nothing is lost but the bonus. Either way they stop running.
- The cake is no item of the kitchen: counters, bins, belt, bends and dragon know nothing of it.
- Computers wait for children to turn around. If a person could fetch the cake, they leave it for twenty seconds.

## An eighth place: a bar (0.24.0)

„Zur klebrigen Theke“, 38 stars. Drinks only, no tables and no hatch: six seats for two or four in a row along the counter. The work is divided differently here, so jobs, hints and texts have words of their own (`bar.ts`).

- Behind the counter drinks are mixed, orders are taken and glasses are served, all across the counter. Beer comes from the tap, with a glass in hand. The shaker is thrown like dough, coffee has to be watched like meat.
- In front somebody checks papers, clears glasses, takes money and calms people down. Nobody is led to a seat: a group sits down by itself as soon as all of them are checked.
- Papers: the phone shows the card, the face of whoever stands there, today's date and the rule. One in four is no good: too young, run out, no identity card at all, or somebody else's picture. What is wrong can always be seen; `flawOf` reads a card as a person would, and a test holds it against what was dealt. A fraud caught is worth 2 €, one let in costs 5 € and is thrown out. Whoever is sent away with good papers is insulted; alone, they go. First names go with every face, so that a name never looks like a reason.
- On a birthday children come in up to twelve, and grown-ups who only want the bouncy castle do not.
- Klaus, a regular, is the mishap. He sings, spoils the mood around him and hugs whoever comes too near. Talk to him for a moment and he leaves; otherwise he stays half a minute.
- Kalle, the bouncer, is no player: he stands at the door and goes along when somebody has to leave. The job at the door is the crew's own security.
- Computers check papers, too, and are fooled one time in twenty.

## Drunk guests and brawls (0.25.0)

Only in the bar.

- The menu has three drinks with alcohol (Helles, Tropensturm, Rosa Nilpferd) and three without (Wachmacher, Limo Mimose, Beerenwolke). Three in four grown-ups order something strong; children only ever get lemonade or berries.
- Everybody has a level from 0 to 3: tipsy, drunk, plastered. A strong drink adds 1 or 1.5, one without takes 1 away. After a drink a group that has had some may order another round instead of paying, up to three, and nobody who is plastered gets one more. The later the evening, the more guests arrive with a head start.
- Drunks sway, have red noses and hiccup. On the phone their orders are slurred, always in the same way for the same sentence, and names of drinks stay recognisable. They leave bigger tips.
- From time to time two groups fall out, one of them drunk. First they square up at their seats: whoever calms one of them down ends it. Some fights hardly give a warning.
- Then fists fly: a cloud of dust wanders about, knocks over whoever touches it, spoils moods nearby and breaks a chair (2 €) every five seconds. Two ways out. Anybody in front may step in (hold, 2.2 s): both sides stay, as friends. Whoever does security may also hit (tap, six blows): faster, but both groups fly out. They pay what they had, without a tip, and are not amused.
- Kalle joins in with his fists, unless somebody is just talking. Alone he needs about twelve seconds. Computers who only do security fight; the others talk.
- Brides, grooms and children never fight, and at a birthday nobody is drunk at all. Never while Klaus is there, and never against somebody with a form open.
- The job at the door is called Security now, so that it is clear that one of the players is the bouncer; Kalle only helps.

## Practice evening (0.26.0)

For evenings with somebody who has never played. So far everything was explained as text in the lobby, and then the clock ran.

- **Approaches:** an evening of its own to practise (chosen by the user: everybody can wait for each other), or hints in the first real shift (starts at once, but one learns in a hurry, and those who know it see the hints, too).
- A third way to play next to "Eine Schicht" and "Karriere": "Übungsabend". Always the kebab shop. Alone or with up to eight.
- No clock, no mishaps, nothing burns, nobody gets angry. Guests come alone, one after the other, and all want a plain Döner.
- Each phone shows one thing to do now, and what it belongs to. Something counts as learnt only once it was done. Above the place on the big screen is an arrow in the colour of whoever has to go there.
- Kitchen: fetch, cut, meat from the spit, put it together, hatch, wash up. Service: seat, order, serve, change, clear. With four jobs everybody learns their part of that.
- Whoever can do something already leaves it to those who cannot. Whoever has to wait reads for what.
- What is typed in wrongly is said at once and can be put right, change as well; otherwise a wrong order would block the kitchen.
- Computers take the jobs nobody has, never more, or they would do what people should practise.
- The big screen shows how far everybody is. When all are done: "Ihr seid bereit!", and the leader begins a real shift. The leader can stop at any time. Career and money are not touched.
- What is special in the other places stays text in the lobby, and so do stoves.

How: the computers already know what makes sense next. `bots.ts` tells it for people, too, and `lesson.ts` puts it into words. A test follows only these words, with every size of crew.

## Without roles (0.27.0)

Asked for by the user: nobody should have to choose a role, everybody can do everything during the game.

- A third way to divide the work, next to "2 Rollen" and "4 Rollen": "Alle machen alles". The leader chooses it, two stay the default. The phones then have no jobs to choose from.
- Everybody has all four roles, may use the door and sees all three lines on the phone. The rules did not have to change: whoever plays alone without computers has always worked like that.
- No job is left over, so "Auto" means no computers. Whoever wants some chooses how many, and they share the work among themselves.
- Everybody wears the cook's hat, as it does not tell anything here.
