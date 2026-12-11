# Snowball Showdown

[![A fox readies a snowball behind a snow fort at Pinecone Pass](assets/showdown.webp)](https://dbbaskette.github.io/snowball/)

Snowball Showdown is a single-player HTML and Three.js game for fourth-, fifth-, and sixth-graders. Players solve a math problem to pack three snowballs, aim at woodland opponents, and duck behind a snow fort when the forest crew throws back.

## Project goals

- **Make math part of play.** Begin each match with an empty mitten. Every correct answer gives the player three throws. Pause the action during questions so a child can think, read a hint, and try again at their own pace.
- **Give each grade its own trail.** Let players enter any of the three levels from the start. Change both the scenery and the math as they move up the mountain.
- **Make the snowball fight feel alive.** Use a real-time Three.js arena with animated woodland opponents, arcing snowballs, snow bursts, and readable cues before incoming throws.
- **Create a winter world worth exploring.** Give each trail its own palette and illustrated landscape. Keep the competition friendly, with short matches and an easy rematch.
- **Make the whole game playable on phones.** Support portrait and landscape layouts, tap-to-throw aiming, and a large duck button. Offer mouse and keyboard controls on desktop.
- **Keep setup simple.** Serve the game as a static site. Ship the artwork, fonts, and Three.js locally so play requires no accounts or third-party requests.

## The three trails

| Grade | Arena | Math practice |
| --- | --- | --- |
| 4 | Pinecone Pass | Whole-number multiplication and division, adding fractions with a common denominator |
| 5 | Glacier Lake | Decimal arithmetic, powers of ten, adding fractions with unlike denominators |
| 6 | Summit Ridge | Equivalent ratios, absolute value, one-step equations |

## Play

[Play Snowball Showdown on GitHub Pages](https://dbbaskette.github.io/snowball/).

Run `npm start` from this directory with Node.js 18 or newer, then open the local address it prints. No dependency installation or build step is needed. Any static HTTP server can also serve this directory.

Choose an arena or use **Play now** to start at Pinecone Pass. Select a math answer to earn snowballs. Click or tap a critter to throw, or use **1**, **2**, or **3** to target the matching trail marker. Press **Space** or tap **Duck** when you see an incoming throw. Use **Escape** to pause or resume a match. The first side to reach the arena's tag goal wins.

## Verification

Run `npm test` for the math and match-rule checks. The browser game supports touch, mouse, and keyboard input. Sound preferences and earned trail wins are saved in the current browser when local storage is available.

## Credits

The title illustration and three trail postcards were created for this game with the built-in image generation tool. The art direction pairs a mittened fox at a snow fort with three screen-printed alpine landscapes. The artwork is in [assets](assets/). The game models and animation are built in code. Three.js r170 is distributed under its [MIT license](vendor/three-LICENSE.txt). Barlow Condensed and Bricolage Grotesque ship with their SIL Open Font Licenses in [assets/fonts](assets/fonts/).

<details>
<summary>Illustration prompts</summary>

**[Title illustration](assets/showdown.webp)**

> Use case: illustration-story. Create the full-bleed panoramic hero artwork for a beautifully illustrated kids' alpine snowball game. Wide 2.6:1 composition for a vintage 1940s national park travel poster crossed with modern indie adventure game key art. NO text, letters, badges, graphics or typography. The left 40% is a naturally dark deep forest-green shadowed hillside with layered near-black evergreen silhouettes, calm and low detail, reserved for cream lettering to be added later. On the RIGHT half, the dynamic hero is a large cute confident red fox with pointy ears, ivory round cheeks, black button nose, moss-green knitted pompom beanie, ochre-yellow scarf streaming behind it, dark teal winter parka and warm mittens. It crouches behind an icy snow-block fort at lower right, holding a chunky round white snowball aloft ready to toss. Expressive character silhouette, three-quarter view, joyful competitive grin. A SMALL white rabbit in a red scarf peeks from a distant little snow fort near center-right. Atmospheric epic jagged alpine peaks with pale yellow highlights, warm peach morning sky, a round pale golden sun, lake-blue glaciers, dense layers of dark pine forest and snow banks. Keep fox face and snowball safely inside frame. Strong graphic silhouettes, lively gouache and screenprinted ink, tactile grain, midcentury shapes with chiseled edges, beautifully art-directed limited pine, teal, apricot, burnt orange, and snow cream palette, cool shadows. This is a complete scene, not a mockup or a poster with borders. High-quality hand-painted adventure game illustration.

**Arena postcards** — [Pinecone Pass](assets/pinecone-pass.webp), [Glacier Lake](assets/glacier-lake.webp), [Summit Ridge](assets/summit-ridge.webp).

> Use case: illustration-story. Wide illustrated travel-poster art contact sheet, EXACTLY THREE equal-width rectangular panels side by side touching edge-to-edge, no gaps, no framing. Whole image has aspect ratio 3:1. Three independent square alpine landscapes forming a triptych. Absolutely NO typography, lettering, figures, symbols, badges or borders. Hand-printed national park poster aesthetic, midcentury graphic angular shapes, tactile screen printed grain and rich gouache color blocks. All primary subjects should fit into a narrow horizontal stripe across the middle of each panel because it will be used as landscape postcard banner with top and bottom cropped away. LEFT THIRD: lush teal-green pine forest of snow-covered layered fir trees, winding snowy path leads to small timber alpine lodge with glowing golden window, sage sunlit sky, mountain. MIDDLE THIRD: blue glacial alpine lake reflecting tall angular cobalt and ice-blue mountains, snowy evergreen in foreground, small rust-orange peaked chalet on right shore, pale glacier blue sky. RIGHT THIRD: warm coral and lavender dusk, jagged deep purple mountain summit, silhouettes of fir trees in indigo, apricot sun in peach sky, little winding trail up the ridge with tiny summit flag. Delightful adventure game level selection landscape thumbnails, beautiful environments that invite exploration, pleasing large forms, textured handmade finish.

</details>
