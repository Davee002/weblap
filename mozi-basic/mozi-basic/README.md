# CineDavid (minimal, kovetelmeny-kompatibilis)

Egyszeru full stack filmezes es ulesfoglalas projekt Node.js + Express + JSON alapokon.

## Mit tud
- Frontend + backend rendszer
- Node.js routeres oldalak:
  - /
  - /auth
  - /seats
- Auth:
  - regisztracio
  - jelszo hash (bcrypt)
  - token (JWT)
- Adatbazis (JSON):
  - ulesek GET
  - ulesfoglalas POST
  - szavazas GET/POST (fakultativ resz)
- Reszponziv, sajat CSS (Bootstrap nelkul)
- Kliens oldali 3+ kulonbozo esemeny:
  - submit
  - click
  - mouseover

## Inditas
1. Nyisd meg ezt a mappat VS Code-ban.
2. Terminalban:
   npm install
   npm start
3. Bongeszoben:
   http://localhost:3000

## Gyors demo lepesek
1. Menj az /auth oldalra, regisztralj, majd lepj be.
2. Menj a /seats oldalra, valassz ulest, kuldd be a foglalast.
3. Menj vissza a fooldalra, kuldj szavazatot a mini pollban.

## Megjegyzes
- A JWT titok fejlesztoi default, erdemes cserelni:
  - Windows PowerShell: $env:JWT_SECRET="egy_eros_titok"
