# WC Meta Debugger

**Version:** 1.0.0
**Requires WordPress:** 6.3+
**Requires PHP:** 8.1+
**Requires WooCommerce:** 7.0+
**License:** GPL-2.0-or-later

---

## Overview

A production-grade WooCommerce product meta inspector for administrators. Shopify-style nested tree with connector lines, ACF support, real-time search — zero frontend impact for regular visitors.

---

## Features

- **Recursive tree viewer** — Shopify file-tree style with SVG connector lines, infinite depth (max 8 levels), lazy-builds branches on expand
- **Real-time product search** — by name, ID, or SKU with keyboard navigation
- **Five view modes** — All, WooCommerce (`_` prefixed), ACF fields, Post Meta, None
- **ACF group detection** — requires ACF Pro or Free; groups keys under their field group label
- **Full-value modal** — click any truncated value to see the full JSON with copy
- **Meta filter** — live filter across all visible keys and values
- **Expand / Collapse all** categories in one click
- **Auto-detect current product** — opens pre-loaded on WooCommerce single product pages
- **Admin only** — no markup, no CSS, no JS ever loads for non-administrators
- **Security** — nonce-verified AJAX, capability checks, blocked key list (transients, session tokens, passwords)
- **Keyboard shortcut** — `Ctrl+Shift+D` (Windows/Linux) or `Cmd+Shift+D` (Mac) to toggle
- **Accessible** — ARIA roles, `aria-expanded`, `aria-live`, focus management, keyboard nav in dropdowns

---

## Installation

1. Upload the `wc-meta-debugger` folder to `/wp-content/plugins/`
2. Activate through **Plugins → Installed Plugins**
3. Visit any frontend page — the orange bug icon appears bottom-right for admins

No settings page needed — it just works.

---

## Folder Structure

```
wc-meta-debugger/
├── wc-meta-debugger.php          # Plugin entry point (headers, constants, bootstrap)
├── includes/
│   ├── class-plugin.php          # Singleton bootstrap — wires all modules
│   ├── class-assets.php          # wp_enqueue_scripts — CSS + JS + wp_localize_script
│   ├── class-frontend.php        # wp_footer HTML output (panel, modal, toggle)
│   └── class-ajax.php            # wp_ajax_wcmd_search + wp_ajax_wcmd_fetch
├── assets/
│   ├── css/
│   │   └── panel.css             # All styles — CSS tokens, BEM-ish naming, responsive
│   └── js/
│       └── panel.js              # Vanilla JS IIFE module — zero globals
└── languages/                    # .pot / .po / .mo files go here
```

---

## AJAX Endpoints

| Action | Description |
|---|---|
| `wcmd_search` | Search products by name, ID, SKU. Returns array of `{id, title, sku, type, status}`. |
| `wcmd_fetch`  | Fetch product info + meta for a product ID + mode. Returns product card data + full meta map. |

Both endpoints require a valid `wcmd_nonce` and `administrator` capability.

---

## Blocked Keys

The following key fragments are **always** stripped from output for security:

- `_transient_`
- `_site_transient_`
- `session_tokens`
- `_user_meta`
- `auth_cookie`
- `_password`
- `secret_key`

To add more blocked fragments, filter `wcmd_blocked_keys` (planned for 1.1.0).

---

## ACF Integration

If ACF (free or Pro) is active, the plugin:
- Uses `get_fields()` to overlay ACF field values in "All" and "ACF" modes
- Uses `acf_get_field_groups()` + `acf_get_fields()` to map field names to group titles for categorisation
- All ACF calls are wrapped in `function_exists()` guards — safe when ACF is inactive

---

## Coding Standards

- WordPress Coding Standards (WPCS) — snake_case, tabs, Yoda conditions
- PHP 8.1 — `declare(strict_types=1)`, named constants, `str_starts_with()`, `str_contains()`
- No jQuery — vanilla JS IIFE, no global pollution
- All user-facing output escaped with `esc_html()` / `esc_attr()` / `wp_kses_post()`
- Nonce verification on every AJAX request
- `sanitize_text_field()` + `absint()` on all `$_POST` inputs

---

## Development

This repository includes a local development scaffold around the existing `1.0.0` plugin codebase:

- `composer.json` for WPCS and PHP compatibility tooling
- `package.json` with WordPress-standard npm scripts via `@wordpress/scripts`
- `phpcs.xml.dist` for project lint rules
- `scripts/package-plugin.ps1` for building `dist/wc-meta-debugger.zip`
- `.editorconfig` and `.gitignore` for local consistency

See [DEVELOPMENT.md](DEVELOPMENT.md) for setup and commands.

---

## Changelog

### 1.0.0
- Initial release
- Recursive Shopify-style tree with SVG connector lines
- Real-time product search (name, ID, SKU)
- Five view modes
- ACF field group detection
- Full-value modal
- Auto-detect current product page
- Keyboard shortcut toggle
