# Attract mode video

Sources of `media/ops-floor-attract.mp4` (27.0 s, 1920x1080, 30 frames a second) and its poster. The video is a loop, like the demo of an arcade machine that nobody plays.

    sh media/source/make.sh /some/empty/folder

It needs node 22 or later, ffmpeg with libx264 and Google Chrome on a Mac. It uses no network and no instance, and it starts a headless Chrome of its own. It takes about 40 seconds. A second argument is another folder for the result.

| File | Job |
|---|---|
| `play.mjs` | Runs the real client scripts of the game on a virtual clock, with the test page of `test/native/page.mjs`. Holds the player of Live Queue. |
| `takes.mjs` | Plays one Runbook run (seed 666) and one whole Live Queue shift (seed 364), and cuts out the moments of the video. Holds the plan in beats. |
| `page.html`, `draw.js` | Draw the frame of any moment `t`. No clock runs: the css animations of the game are held and set to their time. |
| `sound.mjs` | The tones of the game from `src/client/game/sound.js`, and a bass, drums and a lead made from pulse waves and noise. No samples. |
| `render.mjs` | Takes the frames over the DevTools protocol, in three pages. |
| `make.sh` | All of it, then ffmpeg. |

One beat is a third of a second (180 a minute), which is ten frames. One step of the first runbook is 660 ms, so it takes two beats.

**Real:** the css of the squares, the time bars, the meters, the banner and the choice cards comes from `floor-view.js` as it is, in the colors of the dark theme. So do the words, points, streaks, and each time inside a cut. Nothing runs faster or slower than in the game.

**Staged:** the title, the captions, the big score, the hand and the camera. In the first card each square lights up once. The panels LIVE QUEUE and HOUR 7 OF 8 cover the change of game and the jump in time. There are cuts between moments of the same run: of the rounds with four and five steps, not every part is shown. The choice cards slide in 185 ms late, and they are left out after the round with five steps. The player is a script, so it is the CPU of the table. In hour 2 it lets the first two tickets wait, so that their bars can be seen to run down. The initials in the table are invented, the shifts of the rivals were chosen so that the CPU is first, but each score is the end of a whole shift that the engine has played.

The last card has no web address, because the address of the public page holds a name. To show one, change the text of `#where` in `page.html`.
