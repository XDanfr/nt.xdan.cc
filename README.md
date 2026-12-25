<p align="center">
  <img src="docs/readme/banner.svg" width="800" alt="nt.xdan.cc: A customisable M3 Expressive new tab page" />
</p>

<div align="center">

[![Sponsor XDan](https://emblem.xdan.cc/s/github/sponsors/XDanfr?palette=green&logo=github&label=Sponsor&font=outfit&theme=light&color=%232E6B38&textColor=%23FFFFFF&labelColor=%239CF29C&labelTextColor=%230E2A12)](https://github.com/sponsors/XDanfr)
[![Axis Discord](https://emblem.xdan.cc/s/discord/1525645205720662117?palette=green&logo=discord&label=Discord&font=outfit&theme=dark&color=%239CF29C&textColor=%230E2A12&labelColor=%231F4426&labelTextColor=%23D8F8D8)](https://discord.gg/fuxMAVBccK)
[![nt.xdan.cc Stars](https://emblem.xdan.cc/s/github/stars/XDanfr/nt.xdan.cc?palette=green&logo=github&label=Stars&font=outfit&theme=light&color=%231F4426&textColor=%23FFFFFF&labelColor=%23D8F8D8&labelTextColor=%230E2A12)](https://github.com/XDanfr/nt.xdan.cc/stargazers)
<br>
<a href="https://nt.xdan.cc"><img src="docs/readme/badges/website.svg" alt="Open nt.xdan.cc" /></a>
<a href="https://instagram.com/axis.eco"><img src="docs/readme/badges/instagram.svg" alt="Instagram: axis.eco" /></a>

</div>

<p align="center">
  A clean, customisable Material 3 Expressive new tab page, served at <a href="https://nt.xdan.cc">nt.xdan.cc</a>.
</p>

## <img src="docs/readme/icons/h-features.svg" width="36" height="36" align="absmiddle" alt="" /> Features

<img src="docs/readme/icons/b-continue.svg" width="24" height="24" align="absmiddle" alt="" /> A clock (digital or analogue) inside a morphing shape, with a greeting and the date

<img src="docs/readme/icons/b-search.svg" width="24" height="24" align="absmiddle" alt="" /> Search with Google, DuckDuckGo, Bing or Brave, plus optional suggestions and voice input

<img src="docs/readme/icons/b-layout.svg" width="24" height="24" align="absmiddle" alt="" /> Shortcuts with favicons, an edit mode and drag to reorder

<img src="docs/readme/icons/b-palette.svg" width="24" height="24" align="absmiddle" alt="" /> A "Make it yours" sheet for colour, colour style, theme, font, wallpaper, page elements and motion

<img src="docs/readme/icons/b-privacy.svg" width="24" height="24" align="absmiddle" alt="" /> Settings export, import and reset

Settings and the wallpaper stay in the browser's `localStorage`. Search suggestions are off by default; when on, what you type goes to Google's suggestion service. Shortcut icons load from DuckDuckGo's icon service.

## <img src="docs/readme/icons/h-start.svg" width="36" height="36" align="absmiddle" alt="" /> Development

```bash
npm install
npm run dev
```

## <img src="docs/readme/icons/h-tech.svg" width="36" height="36" align="absmiddle" alt="" /> Production build

```bash
npm run build
```

Cloudflare Pages settings:

```text
Build command: npm run build
Build output directory: dist
Production branch: main
```

## Notes

- Built with [M3E](https://github.com/matraic/m3e) web components. `m3e-theme` 2.5.14 ignores its `variant` when building palettes, so `src/main.js` generates the Calm / Vibrant / Expressive schemes itself with `@material/material-color-utilities` (2025 spec) and sets the colour roles on the theme element.
- Outfit is self-hosted from `public/fonts/` under the SIL Open Font License (`Outfit-OFL.txt`). Other fonts load from Google Fonts only when chosen or when the settings sheet is opened.
