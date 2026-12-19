# Program Lab: run the program before you analyse it

This is a static site for BTEC Level 3 IT, Unit 4 (Programming), Learning Aim A. It simulates three programs so students can use them before they read the source code:

- `restaurant.html`: Restaurant Order and Inventory Management System
- `clinic.html`: Medical Clinic Management and Patient Billing System
- `rental.html`: Car Rental Fleet Management System (console and desktop-window modes)

There is no build step and nothing is loaded from the internet.

## Run it

- **Local:** double-click `index.html`. The site uses plain `<script>` files, not ES modules, so it also works from `file://`.
- **Local server (optional):** `python -m http.server 8000`, then open `http://localhost:8000`.

## Tests

You need Node.js 18 or later.

```
npm test
```

or:

```
node --test "tests/*.test.mjs"
```

The tests replay typed inputs against each engine (`assets/js/engines/*.js`) and compare the output with the expected transcript. They need no browser.

## Deploy to GitHub Pages

1. Create a public repository, for example `unit4-program-lab`, and push this folder's contents to the `main` branch.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*, **Branch** to `main`, and the folder to `/ (root)`. Save.
4. After about a minute the site is at `https://<user>.github.io/unit4-program-lab/`.

## Structure

```
index.html, restaurant.html, clinic.html, rental.html
assets/css/site.css
assets/js/engines/common.js       shared helpers (input rules, number formats)
assets/js/engines/restaurant.js   program logic, no DOM
assets/js/engines/clinic.js       program logic, no DOM
assets/js/engines/rental.js       program logic for both modes, no DOM
assets/js/storage.js              localStorage "data file" with an in-memory fallback
assets/js/terminal.js             terminal window component
assets/js/page.js                 page shell: run area, side panel, quick scenarios
assets/js/desktop.js              desktop-window version of the rental program
assets/js/pages/*.js              per-page text, scenarios and sample files
tests/*.test.mjs                  Node tests
```

Each engine has `start()` and `input(line)`. Both return `{ lines, prompt }`, and `engine.ended` is true once the program has finished. The desktop rental engine is event driven: `open`, `addModel`, `rent`, `giveBack`, `report`, `lastReturned`, `close`. Each returns `{ lines, message }`, where `message` is shown in a message box.

## Hints

An Arabic hint bar under each program shows what the current question needs, with an example. Under the main menu it explains each option. In the desktop window, it describes the field or button under focus or the pointer. The hint text is page help, never program output, so the terminal text stays exact. Hint text is in `assets/js/pages/*.js` (`HINTS`) and `assets/js/desktop.js`. The show/hide choice is stored in `lab.hints`.

## Stored data (localStorage keys)

| Key | Content |
|---|---|
| `lab.restaurant.file` | `ID|Name|Price|Portions|Sold` |
| `lab.clinic.file` | `ID|Name|True/False|Service1,Service2` |
| `lab.rental.file` | `ID|Model|TotalCars|Available|DailyRate` (console mode) |
| `lab.rentalgui.file` | same format (desktop-window mode) |
| `lab.<program>.notes` | the student's notes |

## Behaviour choices where the brief was silent

Each choice is in one place, so it is easy to change.

1. Every typed line is trimmed, including menu numbers, so ` 3 ` means `3`. A number must be digits only, so `+3`, `-3`, `3.5` and `3abc` are rejected (`parseIntInRange` in `common.js`).
2. In IDs, "letters" means the ASCII letters A-Z and a-z, and IDs are case-sensitive (`isValidId`).
3. A restaurant price, typed or loaded, may have a sign, a decimal point and an exponent, as a C++ stream reads it. It must be greater than 0 (`parseNumber`). A daily rate in the rental program is plain digits with an optional decimal point. A sign or an exponent is rejected (`parseDecimal` in `rental.js`).
4. Restaurant restock asks `Portions to add:` and the error is `Please enter a number between 1 and 1000.` (same pattern as the other ranges).
5. A waiting restaurant order served by a restock counts as a completed order, so Undo can cancel it.
6. When a data file holds the same ID twice, the first line is kept and the later ones are skipped (all three programs).
7. When loading the clinic file, the insured field is true when it is `True` (any case).
8. Restaurant money uses binary floating point. Exact ties round to even, as `printf` does (`fixed2`). Rental cost is exact decimal and rounds half away from zero, as .NET `decimal` formatting does (`rentalCost`).
9. The usage percentage rounds .5 up. For example, 1 of 8 rented is 13% (`usagePercent`, tested).
10. A rental daily rate is saved with the digits as typed: `25.50` stays `25.50`, and `007.5` becomes `7.5`.
11. Quick scenarios start the program with no data file. If a file exists, the page asks first and then deletes it. "Sample file" replaces the current file, also after asking.
12. The lines `Starting program...` and `Ready.` before a run, and `Program ended.` after it, are page messages shown in grey. They are not program output.
13. Ctrl+L clears the terminal display only. The program state does not change.

All rights reserved, سناء البنا (Sana Al-Banna)
