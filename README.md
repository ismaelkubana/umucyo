# Umucyo Service Hub (starter site)

A static, multi-page website: Home, Services, About, Contact (booking form that opens WhatsApp).
No build step needed. Open `index.html` in a browser, or upload the folder to Vercel / Netlify / any host.

## Rename it and add your details
Open `js/main.js` and edit the `SITE` block at the top:

```js
const SITE = {
  name: "Umucyo",            // your brand name
  tagline: "Service Hub",
  phone: "+250 782 877 247",
  whatsapp: "250782877247",  // digits only, with country code
  email: "ismaelkubana@gmail.com",
  city: "Kigali, Rwanda",
};
```
The header, footer, contact page and booking form all update automatically.

## Edit services
The same file has a `SERVICES` list. Change titles, descriptions and bullet points there.

## Change colors and fonts
Top of `css/styles.css` (`:root` variables). Fonts are loaded from Google Fonts in each page's `<head>`.

## Replace the illustrations
Files in `assets/` are simple original SVG illustrations. Replace them with your own photos
(keep the same file names, or update the `img` paths in `js/main.js`).

## Deploy on Vercel
Push the folder to GitHub, import it in Vercel, framework preset "Other". Done.
