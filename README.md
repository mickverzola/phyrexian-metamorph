# Metamorph

Turn a Magic: The Gathering card into a looping video, with your own clip playing in the art box.

Pick a card, pick a printing, drop in a video, choose the part you want to loop, and get back an MP4 of the card with your clip as its art.

**Try it:** https://metamorph.mickverzola.com

## How it works

1. **Search** for a card by name (suggestions come from [Scryfall](https://scryfall.com)).
2. **Pick a printing.** Every paper printing of the card is listed, newest first.
3. **Add your clip.** Choose a loop of 1 to 30 seconds, then zoom and position the clip inside the art box.
4. **Make the loop.** The video is built frame by frame, with a progress bar and a time estimate.
5. **Save it.** Download the MP4, or on iPhone and iPad, share it straight to Photos.

### Options

- **Quality:** Standard (745 × 1040) or HD (1490 × 2080)
- **Frame rate:** 24, 30 or 60 fps
- **Smooth loop:** crossfades the end of the clip into its start so the loop has no visible jump; or use a hard cut
- **Art box nudges:** move any edge of the art box by up to 20 px for cards whose frame is a little off
- **Background color** behind the clip

### Everything stays on your device

There is no server-side processing. Your clip is decoded, composited and encoded to H.264 entirely in the browser using [Mediabunny](https://mediabunny.dev) and the WebCodecs API. The only network requests are to Scryfall, for card data and card images.

This needs a recent browser with WebCodecs support. If a browser can't encode HD video, the app suggests switching to Standard.

## Running it locally

Built and tested with Node.js 24.

```sh
npm install
npm run dev
```

Then open http://127.0.0.1:5173. Set the `PORT` environment variable to use a different port.

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks and builds the site into `dist/` |
| `npm run serve` | Serves the existing `dist/` build |
| `npm run typecheck` | Type-checks without building |

## Project layout

```
index.html          Page shell
src/
  main.ts, app.ts   Start-up and screen navigation
  state.ts          App state shared between screens
  scryfall.ts       Scryfall API client (rate-limited)
  core/             Card geometry, loop timing, clip placement, formatting
  render/           Clip loading, compositing, live preview, MP4 export
  ui/               One file per screen: search, printing, video, progress, save
  styles.css
scripts/            Build script and local server
public/_headers     Security headers for the hosted site
```

There is no framework or bundler: TypeScript compiles straight to ES modules, and the build script copies in Mediabunny and the fonts.

## Deploying

The site is fully static, so `dist/` can be hosted anywhere that serves files. It's set up to deploy to Cloudflare Workers as static assets:

1. Copy `wrangler.example.jsonc` to `wrangler.jsonc` and fill in your Cloudflare account ID and domain. `wrangler.jsonc` is git-ignored, so your details stay out of the repo.
2. Run `npm run deploy`. It type-checks, builds, and deploys with Wrangler (you'll need to be logged in with `npx wrangler login`).

`public/_headers` sets the site's security headers, including a Content Security Policy that only allows requests to Scryfall. If you host somewhere other than Cloudflare, set the same headers there.

## Credits

Card data and images are provided by [Scryfall](https://scryfall.com). Video processing uses [Mediabunny](https://mediabunny.dev). Fonts are Inter and Space Grotesk via [Fontsource](https://fontsource.org).

## License

[MIT](LICENSE)

## Disclaimer

Metamorph is unofficial fan content. It is not approved or endorsed by Wizards of the Coast. Magic: The Gathering and its card images are property of Wizards of the Coast.
