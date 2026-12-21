#!/usr/bin/env python3
"""Remove inactive Shopify commerce integration from the rendered showcase."""
import argparse
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = re.compile(r'<script\b(?P<attrs>[^>]*)>(?P<body>.*?)</script\s*>', re.I | re.S)
META = re.compile(r'<meta\b[^>]*>', re.I)
CONTROLS = re.compile(r'<(?:a|form|button|input)\b[^>]*>', re.I)
ATTR = re.compile(r'''(?P<key>\b(?:href|action|formaction)\s*=\s*)(?P<quote>["'])(?P<value>[^"']*)(?P=quote)''', re.I)
THEME_TAG = re.compile(r'<script\b[^>]*\bsrc=["\'](?P<src>[^"\']*assets/js/themef020\.js(?:\?[^"\']*)?)["\'][^>]*>', re.I)
LOCAL_TAG = re.compile(r'<script\b[^>]*\bsrc=["\'][^"\']*assets/js/local-interactions\.js(?:\?[^"\']*)?["\']', re.I)
REMOVED_IDS = re.compile(r'''\bid=["'](?:platform-features|shop-js-analytics|__st|platform-cfh-end)["']''', re.I)
REMOVED_META = re.compile(r'''\b(?:id|name)=["'](?:platform-digital-wallet|facebook-domain-verification)["']''', re.I)
CART_SCRIPT = re.compile(r'/(?:halo-toolcart4910|cart37cd)\.js(?:[?"\']|$)', re.I)
MARKER = 'data-sottile-disabled-commerce'
REMOVED = '\x00'
COUNTS = Counter()

def is_commerce_url(value):
    try:
        u = urlsplit(value.strip())
    except ValueError:
        return False
    host = (u.hostname or '').lower()
    path = u.path.lower()
    if host in {'paypal.com', 'www.paypal.com', 'shop.app', 'accounts.shopify.com', 'shopify.com', 'www.shopify.com', 'platform.com', 'www.platform.com'}:
        return host.startswith(('paypal.', 'www.paypal.', 'accounts.')) or bool(re.search(r'/(?:pay|checkout|checkouts|account|login|sign-in|authenticate)(?:/|$)', path))
    if host and not (host == 'thesottile.com' or host == 'www.thesottile.com' or host.endswith('.myshopify.com')):
        return False
    return bool(re.search(r'(?:^|/)(?:cart|checkout|checkouts|account|login|sign-in|customer_authentication|digital_wallets|discount)(?:\.html|\.js|\.json|/|$)', path))

def sanitize_control(m):
    tag = m.group()
    changed = False
    def attr(a):
        nonlocal changed
        if not is_commerce_url(a['value']):
            return a.group()
        changed = True
        return a['key'] + a['quote'] + '#' + a['quote']
    tag = ATTR.sub(attr, tag)
    if changed:
        COUNTS['commerce_controls'] += 1
        if MARKER not in tag:
            tag = tag[:-1] + ' ' + MARKER + '>'
    return tag

def clean_html(html):
    def script(m):
        attrs, body = m['attrs'], m['body']
        if (REMOVED_IDS.search(attrs)
                or re.search(r'data-source-attribution=["\']platform\.dynamic_checkout\.', attrs, re.I)
                or CART_SCRIPT.search(attrs)
                or 'window.PlatformPaypalV4VisibilityTracking' in body
                or 'window.Platform.featureAssets' in body
                or ('window.Platform.SignInWithShop' in body and 'assetMetrics' in body)
                or "platform.content_for_header.start" in body):
            COUNTS['removed_scripts'] += 1
            return REMOVED
        if 'Platform.SignInWithShop' in body:
            body = re.sub(r'^\s*Platform\.SignInWithShop[^;]*;[ \t]*$', '', body, flags=re.M)
        if 'Platform.theme = ' in body:
            # Keep the presentation globals used by legacy theme scripts,
            # but remove the old Shopify theme ID from the metadata.
            body = re.sub(r'(Platform\.theme\s*=\s*\{[^\r\n}]*?)"id"\s*:\s*\d+,', r'\1', body)
        if 'window.quick_cart = ' in body:
            body = re.sub(r'(window\.quick_cart\s*=\s*\{\s*show:\s*)true\b', r'\1false', body)
        return '<script' + attrs + '>' + body + '</script>' if body != m['body'] else m.group()

    html = SCRIPT.sub(script, html)
    html = META.sub(lambda m: REMOVED if REMOVED_META.search(m.group()) else m.group(), html)
    # Clear indentation on lines made blank by removing an integration tag.
    html = re.sub(r'(?m)^[ \t]*(?:\x00[ \t]*)+$', '', html)
    html = re.sub(r'[ \t]*\x00[ \t]*(?=\r?$)', '', html, flags=re.M)
    html = html.replace(REMOVED, '')
    html = CONTROLS.sub(sanitize_control, html)
    # The existing local interactions loader was previously added at the end of
    # the theme bundle. Load it directly before the deferred theme script so
    # local handlers are registered before legacy theme initialization.
    if not LOCAL_TAG.search(html):
        def local(m):
            src = m['src'].split('?', 1)[0].replace('themef020.js', 'local-interactions.js')
            COUNTS['local_script_tags'] += 1
            return f'<script src="{src}" defer></script>\n' + m.group()
        html = THEME_TAG.sub(local, html, count=1)
    return html

def clean_theme(js):
    js = js.replace('this.initAddToCart(),this.initQuickShop(),this.initQuickCart(),', '')
    loader = ';(function(){var src=document.currentScript&&document.currentScript.src;if(!src)return;var s=document.createElement("script");s.src=new URL("../../../../../assets/js/local-interactions.js",src).href;document.head.appendChild(s)})();'
    if loader in js:
        js = js.replace(loader, '').rstrip('\r\n') + '\n'
    return js

def clean_local(js):
    js = js.replace('control.matches(\'[data-cart-sidebar]', 'control.matches(\'[data-sottile-disabled-commerce],[data-cart-sidebar]')
    js = js.replace('} else if (/\\/cart(?:\\/add|\\/update|\\/change)?(?:\\?|$)/.test(action)) {', '} else if (form.hasAttribute(\'data-sottile-disabled-commerce\') || /\\/cart(?:\\/add|\\/update|\\/change)?(?:\\?|$)/.test(action)) {')
    if 'form.hasAttribute(\'data-sottile-disabled-commerce\')' not in js or '[data-sottile-disabled-commerce],[data-cart-sidebar]' not in js:
        raise ValueError('Local notice hooks could not be updated')
    return js

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Verify that no further changes are needed')
    args = parser.parse_args()
    pages = sorted(ROOT.glob('*.html')) + [p for d in ('collections','products','pages','en','es') for p in (ROOT / d).rglob('*.html')]
    if len(pages) < 800:
        raise SystemExit(f'Expected the complete static catalog; found {len(pages)} HTML pages')
    changed = []
    issues = []
    for path in pages:
        original = path.read_bytes().decode('utf-8')
        updated = clean_html(original)
        if 'document.addEventListener("dragstart"' in original and 'document.addEventListener("dragstart"' not in updated:
            issues.append(f'Interaction blocker changed: {path.relative_to(ROOT)}')
        if THEME_TAG.search(updated) and not LOCAL_TAG.search(updated):
            issues.append(f'Missing local interactions: {path.relative_to(ROOT)}')
        if re.search(r'\b(?:accessToken|PlatformPaypalV4VisibilityTracking|Platform\.SignInWithShop|platform\.dynamic_checkout|platform-digital-wallet)\b', updated, re.I):
            issues.append(f'Residual integration metadata: {path.relative_to(ROOT)}')
        for tag in CONTROLS.finditer(updated):
            if any(is_commerce_url(a['value']) for a in ATTR.finditer(tag.group())):
                issues.append(f'Residual commerce control: {path.relative_to(ROOT)}')
                break
        if updated != original:
            changed.append(path)
            if not args.check:
                path.write_bytes(updated.encode('utf-8'))
    for relative, transform in [('assets/js/themef020.js', clean_theme), ('assets/js/local-interactions.js', clean_local)]:
        path = ROOT / relative
        original = path.read_bytes().decode('utf-8')
        updated = transform(original)
        if updated != original:
            changed.append(path)
            if not args.check:
                path.write_bytes(updated.encode('utf-8'))
    print(f'Checked {len(pages)} HTML pages; {len(changed)} files need changes.')
    print(dict(COUNTS))
    if issues:
        print('\n'.join(issues[:80]))
        raise SystemExit(f'Found {len(issues)} unresolved issues.')
    if args.check and changed:
        raise SystemExit('Cleanup is not idempotent or is incomplete.')

if __name__ == '__main__':
    main()
