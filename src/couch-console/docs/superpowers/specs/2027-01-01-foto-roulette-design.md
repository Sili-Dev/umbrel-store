# Foto-Roulette

Everybody picks photos and videos on their own phone. The big screen shows them one by one, in random order, and everybody guesses whose it is. 3 to 8 people, no computers.
It is for laughs and the stories behind the pictures, not for a serious quiz.

## Rules (approved by the user)

- **Setting:** whoever leads the menu chooses 10, 15, 20 or 30 rounds.
- **Picking (changed by the user while building):** everybody uploads lots of photos and videos, in any mix; one is drawn at random each round. At least 3, at most 100 each (first 50). The phone shows the own selection and can change it; the big screen only shows who is ready. It starts when everybody is.
- **Round:** a roulette rattles and stops at a random picture. Videos play with sound for at most 15 seconds. 20 seconds to tap a name.
- **The owner bluffs:** they tap a name for show, so they do not stand out.
- **Solution:** first who tapped whom, then the owner. The leader goes on with a button, so there is time for the story.
- **Points:** 100 for the right name, up to 50 more for speed. The owner gets 50 for each wrong tip.
- **End:** podium and awards such as "Bester Bluff" and "Beste Spürnase". Then the leader can start another game with the same pictures (changed by the user after the first release); what was not shown yet comes first. All pictures are deleted when the game is left for the menu, also when it is stopped early.

## Approaches for the pictures

- **In a folder on the Umbrel (chosen):** room for lots of videos, survives a reload of the big screen and of a phone. Deleted after the game, and when the server starts, in case it crashed.
- In the server's memory: nothing could stay behind, but lots of videos do not fit.
- Only in the big screen's browser: nothing on the server, but a reload of the big screen loses everything.

## Our calls

- Photos are made smaller on the phone (longest side 1920, JPEG), which also removes place and camera data.
- A video has at most 200 MB, all together 8 GB, and 1 GB of the disk stays free. MP4, MOV and WebM.
- The big screen tries every file as soon as it arrives. What it cannot play is marked on the phone and does not count.
- Uploading needs a seat. Files have random names that only the big screen and the owner's phone are told, never the guessers.
- The server deletes: when the game is left for the menu, when another screen takes over, when the big screen stays away for five minutes, and for one person when they give up their seat.
- If someone dawdles or their phone is away, the leader can start without them once two people are ready. They can still guess.
- First a person is drawn, then one of their pictures, so everybody comes about equally often. Nothing comes twice.
- A tip can be changed until everybody has tapped. Nobody sees themselves in the list.
- No tip is neither right nor wrong. Whoever joins late can guess, but has no pictures.
- A picture that does not load is skipped.
