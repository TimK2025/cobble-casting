import re, sys, os, json, base64, hashlib
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
i1 = s.find('<style>'); e1 = s.find('</style>', i1)
i2 = s.find('<style>', e1); e2 = s.find('</style>', i2)
i3 = s.find('<script>', e2); e3 = s.rfind('</script>')
def w(p, t):
    p = os.path.join(out, p); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8', newline='').write(t)
# page shell: everything outside the two styles and the script, with markers
w('web/page/head.html', s[:i1])
w('web/styles/main.css', s[i1+7:e1])
w('web/page/body.html', s[e1+8:i2])
w('web/page/tail.html', s[e3+9:])
# assets: each data URL becomes a file; the css keeps a placeholder {{asset:path}}
css = s[i2+7:e2]
names = {}
def rep(m):
    sel, mime, data = m.group(1), m.group(2), m.group(3)
    ext = mime.split('/')[1]
    key = re.sub(r'[^A-Za-z0-9_-]+', '-', sel).strip('-') or 'asset'
    n = key; k = 2
    while n in names: n = f'{key}-{k}'; k += 1
    names[n] = 1
    path = f'assets/img/{n}.{ext}'
    p = os.path.join(out, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'wb').write(base64.b64decode(data))
    assert base64.b64encode(base64.b64decode(data)).decode() == data
    return '{{asset:' + mime + ':' + path + '}}'
# selector context: the nearest ".ix-xxx" or "--tex-xxx" before the url
pat = re.compile(r'((?:\.ix-[A-Za-z0-9_-]+|--tex-[A-Za-z0-9_-]+|[A-Za-z0-9_.#-]+))[^{};(]*?[{:][^{};]*?url\(data:([a-z]+/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)\)')
def rep2(m):
    full = m.group(0); start = full.find('url(data:')
    return full[:start] + 'url(' + rep(m) + ')'
css2 = pat.sub(rep2, css)
assert 'base64,' not in css2, 'unmatched data url'
w('web/styles/assets.css', css2)
js = s[i3+8:e3]
lines = js.split('\n')
ranges = json.load(open(sys.argv[3]))
got = []
for path, a, b in ranges:
    b = len(lines) if b == -1 else b
    w(path, '\n'.join(lines[a-1:b]) + ('\n' if b < len(lines) else ''))
    got.append((a, b))
for (a, b), (c, d) in zip(got, got[1:]): assert c == b + 1, (b, c)
assert got[0][0] == 1 and got[-1][1] == len(lines)
w('build/order.json', json.dumps([p for p, _, _ in ranges], indent=1) + '\n')
print('ok', len(names), 'assets')
