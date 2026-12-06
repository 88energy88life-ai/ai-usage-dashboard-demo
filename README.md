# AI Usage Dashboard (Public Demo)

A static portfolio demo of a personal AI usage dashboard. It shows a usage overview, remaining-quota gauges, reset timing, sample plan cards, and a simulated connector board.

**Every plan, price, date, payment label, and usage figure in this demo is fictional.** There is no login, no billing connection, and no backend. The page does not call an external service.

This folder is self-contained. Copy it into a new repository and it runs on its own. It does not need files, environment variables, or secrets from anywhere else.

## Features

- Remaining-quota rings, with warning and “needs refresh” states
- Summary of sample monthly charges and a yearly plan converted to a monthly equivalent
- Per-service sample plan cards (name, cycle, next date, payment label)
- Detail sheet with a reset countdown
- Press-and-hold to reorder the gauges
- Edits stay in the open page only. Reload, or press **サンプルリセット**, to restore the original sample
- Static hosting on Cloudflare Pages or GitHub Pages, with no secrets

## Tech stack

- HTML, CSS, and vanilla JavaScript (ES modules)
- No build step and no server-side data
- Optional [Cloudflare Pages](https://developers.cloudflare.com/pages/) static deploy
- Optional installable web app manifest

## Run locally

From this directory:

```bash
npm start
```

Open http://127.0.0.1:4173

The same server without npm:

```bash
python3 -m http.server 4173
```

No install step and no `.env` file are required. Check the sample logic with:

```bash
npm test
```

## Deploy

Cloudflare Pages: set the project root to this folder, leave the build command empty, and set the output directory to the folder root. Do not add environment variables or secrets. `wrangler.jsonc` only names a static Pages output. It has no database or account binding.

```bash
npx wrangler pages deploy . --project-name=ai-usage-dashboard-demo
```

GitHub Pages: publish this folder as the site root. No build command.

## Sample data

The built-in snapshot uses names such as “Sample AI Service A/B/C” and “Sample Music Bench”, with obviously fake amounts. Reset dates are calculated from the day you open the page, so the demo does not go stale. Local edits are not saved.

## Author

Shimpei Fukasawa (KotobayaJP)

## License

MIT. See [LICENSE](LICENSE).

## 日本語

個人用AI利用量ダッシュボードの公開デモです。残量メーター、契約サマリー、リセット時期、模擬的な接続ステータスを、静的なサンプルデータだけで表示します。

プラン名・金額・更新日・支払い表示・使用率はすべて架空です。ログインも秘密情報も不要で、このフォルダ単体を Cloudflare Pages や GitHub Pages に置けます。ローカルではこのディレクトリで `npm start` を実行し、http://127.0.0.1:4173 を開いてください。

作者: Shimpei Fukasawa（KotobayaJP）
