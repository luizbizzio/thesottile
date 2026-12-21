# The Sottile

[![Live showcase](https://img.shields.io/badge/Website-thesottile.com-111111)](https://thesottile.com/)
[![Languages](https://img.shields.io/badge/Languages-PT%20%7C%20EN%20%7C%20ES-blue)](#languages)
[![Architecture](https://img.shields.io/badge/Architecture-Static-success)](#architecture)

The Sottile is a multilingual eyewear catalog and brand showcase. It started as a Shopify store and was later adapted into a static website to preserve the original brand, product catalog and browsing experience without an active e-commerce backend.

**[Visit The Sottile](https://thesottile.com/)**

## Overview

The project preserves 222 product pages in the original Portuguese catalog, with English and Spanish versions. It includes sunglasses, blue light glasses, photochromic lenses and clip-on glasses.

The original storefront was captured using HTTrack. The generated HTML, CSS, JavaScript and media were then adapted for static hosting. This repository contains the rendered website, not the original Shopify Liquid theme.

## Features

- Multilingual navigation and product pages
- Client-side product search and collection filtering
- Catalog sorting and pagination using local JSON data
- Product image galleries and color variants
- Responsive desktop and mobile layouts
- Static hosting without a Shopify backend or database

## Architecture

The website uses HTML, CSS and JavaScript. Product and collection data are stored locally in JSON files and loaded by the browser.

| Path | Purpose |
| --- | --- |
| `index.html` | Portuguese home page |
| `products/` | Original product pages |
| `collections/` | Product collections |
| `pages/` | Brand and informational pages |
| `en/`, `es/` | English and Spanish versions |
| `assets/data/` | Local catalog and collection data |
| `assets/js/` | Browser-side interactions and theme scripts |
| `assets/css/` | Stylesheets |
| `assets/images/` | Product and brand media |

There is no application build step. The rendered files can be served directly by a static web server.

## Languages

- [Português (Brasil)](https://thesottile.com/)
- [English](https://thesottile.com/en/)
- [Español](https://thesottile.com/es/)

## Run locally

Clone the repository if you have access, then start a local HTTP server from the project root:

```bash
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser. Use an HTTP server rather than opening the HTML files directly, since the local catalog uses Fetch requests.

## Project scope

The website is a showcase of a former commercial storefront. It is not an active online shop. Purchases, payments, customer accounts and order processing are not supported. The project is not a new Shopify theme and is not intended for installation as one.

## Credits and rights

The original storefront used a commercial Shopify theme purchased through ThemeForest. The theme and third-party libraries, fonts and other materials remain subject to their respective licenses.

The static conversion and site-specific adaptations are part of The Sottile project. The original Shopify Liquid theme files are not included. No open-source license is granted for the entire repository, and the inclusion of third-party assets does not grant permission to reuse or redistribute them.

The Sottile brand and its original content remain subject to their applicable rights.

---

Maintained by [Luiz Bizzio](https://github.com/luizbizzio).
