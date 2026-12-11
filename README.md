# Snowball Showdown

[![A winter athlete lines up a snowball throw on an alpine course](assets/alpine-circuit.webp)](https://dbbaskette.github.io/snowball/)

**[Play the Alpine Math League](https://dbbaskette.github.io/snowball/)**

A first-person HTML and Three.js snowball tournament for grades 4–6. Solve a math problem on the sideline to earn three throws. Pick a runner, read the crosswind, and reach the course score before the alpine team tags you three times.

## Project goals

- **Give older elementary players decisions to master.** Quick throws catch exposed runners. High lobs can clear a berm but travel more slowly and drift farther in the wind. Tag an opponent during their windup to interrupt the throw and score two points.
- **Make each course a different match.** Three courses change the mountain, opponent spacing, cover, pace, wind strength, score goal, and math. Players can enter any course immediately.
- **Keep math central and unhurried.** A correct answer earns three snowballs. Missed answers offer a hint and another try. The game clock and all incoming throws freeze while the player thinks.
- **Give the sport a convincing mountain setting.** Photographic panoramas, textured snow, soft shadows, moving pennants, powder bursts, and athletes changing stance bring each court to life.
- **Make the whole game playable on phones.** Tap to aim, switch throws, or move between lanes. The same match rules work with mouse and keyboard, in portrait and landscape, and in the Canvas fallback.
- **Reward a rematch.** The scorecard tracks accuracy, longest tag streak, counters, and dodges. Win a course to earn a medal. Gold requires at least 75% accuracy and a windup counter. Each course keeps the best medal earned on the device.

## Courses

| Grade | Course | Score goal | Math |
| --- | --- | --- | --- |
| 4 | Timberline Pass | 7 | Multiplication, division, like-denominator fractions, multi-step operations, perimeter |
| 5 | Glacier Lake | 9 | Decimal addition and multiplication, powers of ten, unlike-denominator fractions, volume |
| 6 | Summit Ridge | 11 | Equivalent ratios, absolute value, one-step equations, percents, unit rates |

## Controls

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Throw | Tap or click a player, their marker, or a point ahead of their run | 1, 2, or 3 aims at the matching player |
| Switch between quick throw and lob | Throw selector | Q |
| Sidestep between three lanes | Left and right arrows beside Duck | A / D or left / right arrow |
| Take cover | Duck | Space |
| Pause or resume | Pause, then Resume | Escape |

The opposing player commits to your position when their windup starts. Interrupt them for a counter, duck, or move to a different lane before the snowball arrives. A throw that strikes a bank spends one snowball. Reloading pauses the current play, including any incoming throw.

## Run locally

With Node.js 18 or newer, run `npm start` and open the local URL it prints. No install or build step is needed. Any static HTTP server can serve the project. The graphics, fonts, and Three.js runtime are hosted with the game.

Run `npm test` for math generation, flight, collision, scoring, medals, defensive timing, and match-end checks.

## Artwork and libraries

The built-in image generation tool produced the [title artwork](assets/alpine-circuit.webp), the [forest](assets/course-4.webp), [glacier](assets/course-5.webp), and [summit](assets/course-6.webp) panoramas, the [ready and windup poses](assets/players.webp), [stride and release poses](assets/player-motion.webp), the [packed-snow surface](assets/packed-snow.webp), and the [first-person glove](assets/glove.webp). The athletes use textured, camera-facing surfaces in a three-dimensional court. Cover, projectiles, movement, and collisions run in world space.

Three.js r170 ships under its [MIT license](vendor/three-LICENSE.txt). Barlow Condensed and Bricolage Grotesque ship with [their SIL Open Font Licenses](assets/fonts/).

<details>
<summary>Production artwork prompts</summary>

**Title artwork**

> Cinematic winter sports videogame title artwork, panoramic 2.65:1 landscape, no words lettering logos borders or layout. Shot like premium mountain-sport editorial photography from a snowball tournament on an alpine competition course. Dark navy shadowed spruce slope occupying the left 40% for white title lettering to be added later. On the RIGHT is a dynamic medium-close waist-up youth snowboard athlete boy around age 13, realistic proportions, saturated burnt orange technical shell with black panels, matte dark navy ski helmet, large reflective mirrored amber goggles, charcoal gaiter, black winter sports gloves, body coiled to throw a chalky white snowball, spray of individual snow crystals backlit in golden light. A smaller competitor in teal skiing gear is ducking behind an organic compacted snow berm in the midground. Staggered alpine race gates with thin orange pennants, a wall of dramatic silver glaciated peaks, hazy low winter sun and a blue sky with crisp cold shadows. Tonally rich photographic realism, optical depth, technical fabric texture and seams, dynamic diagonals, candid action, physically convincing light, high-end sports magazine cover. Athlete's full face and throwing action inside safe right half. Composition landscape edge-to-edge. No cartoon characters, weapons, masks with imagery, typography, numbers, symbols or commercial logos.

**Course panoramas**

> Three different photoreal alpine winter landscapes, arranged in THREE equal HORIZONTAL strips stacked vertically, one horizontal panoramic landscape per row. Output overall image square approx 1800x1800. Each panorama roughly 3:1, all three clearly separated by natural horizontal cuts with NO borders or blank gutters. Intended as cinematic sky and distant background plates for a first-person 3D winter sports video game. Eye level view up mountain valley from the edge of a small snowy clearing. Lower quarter of each panorama calm snow-covered ground; mountain and tree line about halfway down, atmospheric sharp peaks in upper half; matching natural perspective. Row 1: pine valley at clear morning daylight, snow-laden dark conifers framing left and right, detailed sunlit pine branch shapes, very distant alpine timber hut on the side, frosted mountains in the center. Row 2: expansive turquoise frozen alpine lake and snowy shoreline, striated pale-blue glacier in the distance, ice-blue rocky peaks, fascinating ice cracks, blue midday full sun. Row 3: dramatic high alpine rocky snow ridge in a clearing at purple-gold sunset, windswept spindrift, sunlit coral mountain peaks, strong navy and lavender shadows. Premium ultra realistic action videogame landscape art, textured snowy foreground, cinematic photography, beautiful restrained atmospheric color with crisp midrange values. All three images must be edge-to-edge landscape photographs. No typography, no graphics, no people, no labels, no UI, no postcard borders.

**Ready and windup poses**

> Transparent game character sprite atlas. Landscape sheet 3 columns by 2 rows exactly, six isolated full-body winter sports athletes with generous transparent margin separating them and no touching. Each cell contains one single whole human with boots, facing camera in a natural athletic 3/4 stance, camera chest-height. All six are the same realistic scale. COLUMN 1: a young teen athlete in burnt orange and charcoal technical snowboarding jacket, dark grey ski pants, dark matte helmet, amber mirrored goggles. COLUMN 2: teen athlete in teal and navy technical jacket, tan snow trousers, off-white helmet, blue mirrored goggles. COLUMN 3: athlete in vermilion and burgundy jacket, slate pants, navy helmet, pink mirrored goggles. TOP ROW: each athlete leaning forward ready for a snowball match, knees bent, balanced feet planted apart, gloved hands holding a small compact white snowball. BOTTOM ROW: the EXACT same three respectively, each in a strong wind-up half turned toward the camera, gloved arm with a white snowball clearly visible lifted behind shoulder and ready to toss, back knee bent. Realistic human proportions, faces partly covered by neutral winter gaiters, friendly competitive energy. Cinematic sports photography / premium realistic videogame character textures, realistic folds, powder on boots, consistent soft daylight from upper left. Transparent background, no cast ground shadow, no skis or snowboards, no weapons, no letters or numbers, no borders or labels, no logos, no scenery. Make sure all six figures fit fully in their own cell, boots aligned on the same baseline in each row.

**Stride and release poses**

> Use the supplied transparent atlas as the reference for the exact same three winter sports athletes, outfits, lighting, helmets, goggles, build and true photo-real detail. Generate a NEW transparent atlas with 3 columns and 2 rows, each figure isolated fully in its own 512x512 cell on a 1536x1024 sheet, boots aligned at bottom of each cell. Column identities unchanged: orange jacket, teal jacket with tan pants, burgundy jacket. TOP ROW: all three now taking an energetic lateral skating step across the snow towards screen right, shown from front 3/4, torso leaning right, knees flexed, one leg pushing off and both arms bent, holding a small packed snowball. BOTTOM ROW: all three in the follow-through immediately AFTER a friendly snowball toss, leading gloved hand extended forward toward camera, athletic twist, on front foot with back heel lifted, empty hands. Dynamic realistic sport photography freeze frames. Similar full body size and perspective to reference figures. Keep all feet and fingers in frame, left and right gaps between poses. No typography, labels, reference grid, ground, ground shadows, snow particles or background. True transparent alpha.

**Snow surface**

> Photoreal game terrain color texture, square seamless tile. Close overhead orthographic photograph looking straight down at natural packed alpine powder across a 2 meter square patch. Pearly white snow, small subtle wind ripples, granular ice crystals, shallow soft ridges, scattered compressed chunks and fine natural surface irregularity, cool blue-grey cavities. Broadly even neutral lighting suitable for use as a repeating material in a 3D winter sports game under a directional sun. Natural spatial variation of scale. Mostly fine powder covering the entire frame. No horizon, no shadows of objects, no prints, no rocks, people, lettering, strong tracks, borders or seams.

**First-person glove**

> Transparent PNG game foreground asset. Ultra-realistic first-person view of ONE right hand wearing a matte black and charcoal technical insulated ski glove, fingers curled around a rough fist-sized bright white powder snowball in an open upward-facing palm. An orange technical snowboard shell sleeve comes into the frame cleanly from the lower RIGHT corner toward the glove in the center, glove viewed from the side and above, from the wearer's eyes, ready to toss the ball forward LEFT. Detailed stitching, patches and grip texture, tiny snow crystals adhering to the glove, bluish white shaded snow, realistic anatomy with four fingers grouped naturally and thumb distinct, moderately soft low winter daylight coming from upper left. Studio videogame texture asset, square frame, centered whole snowball above fingers, wrist and diagonal forearm extend off the bottom right. Isolate the glove sleeve and snowball cleanly against full TRANSPARENCY. No body, extra hands, eyes, text, logos, snow drifting in background, environment or shadow on floor.

</details>
