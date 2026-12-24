# razadev

The website of [Mukarram Raza](https://github.com/BSSE23029), software engineer: **[razadev.pages.dev](https://razadev.pages.dev)**

It is a set of plain pages built by a small Go program that uses only the standard library. The pages can be read without JavaScript.

- [Services](https://razadev.pages.dev/services/), [work](https://razadev.pages.dev/work/) and [research](https://razadev.pages.dev/research/)
- [See your app](https://razadev.pages.dev/your-app/), a small restaurant, shop or salon where the customer's phone and the office screen share the same data
- [Play chess-go](https://razadev.pages.dev/chess/), my chess engine, compiled to WebAssembly. The code is in [chess-go](https://github.com/BSSE23029/chess-go). There is a new mate-in-two puzzle every day, found by the same engine
- [Break my login](https://razadev.pages.dev/break-my-login/), five login tricks against a careless login and a careful one
- [Teach a tiny AI](https://razadev.pages.dev/teach-ai/), a small neural network that learns from your drawings
- [Plan your project](https://razadev.pages.dev/plan/), a cost calculator and a one-page brief
- Look inside [a web request](https://razadev.pages.dev/web-request/), read by [netscope](https://github.com/BSSE23029/netscope), or [a torrent file](https://razadev.pages.dev/torrent/), read by the parser in [Portunus](https://github.com/BSSE23029/portunus)
- [A year on GitHub](https://razadev.pages.dev/year/), drawn as a city from my public contributions
- A SQL console on every page. Press `/` and ask it something

## Run it

```sh
go run . -serve :8080
```

| Path | What is in it |
| --- | --- |
| `main.go` | Builds the pages, sitemap and headers into `dist` |
| `year.go` | Reads the GitHub calendar and draws the city |
| `facts.go` | Structured data that ties the site to GitHub, ORCID and Google Scholar |
| `functions/` | Sends the contact form. Needs the `RESEND_API_KEY` secret on Cloudflare |
| `pages/` | The words |
| `static/` | Styles, script, fonts and pictures |
| `data/` | Projects, tools and the last saved calendar |
