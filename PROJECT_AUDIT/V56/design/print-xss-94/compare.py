import json, subprocess, sys, os, re
S, OUT = sys.argv[1], sys.argv[2]
R = json.load(open(os.path.join(S, 'results.json')))
idx = {(r['name'], r['lang'], r['vp'], r['ver']): r for r in R}
norm = lambda t: re.sub(r'v56\.9[34]', 'vX', t or '')
def ae(a, b, d):
    if not (os.path.exists(a) and os.path.exists(b)): return 'missing'
    sa = subprocess.run(['identify', '-format', '%wx%h', a], capture_output=True, text=True).stdout
    sb = subprocess.run(['identify', '-format', '%wx%h', b], capture_output=True, text=True).stdout
    if sa != sb: return f'size {sa} vs {sb}'
    p = subprocess.run(['compare', '-metric', 'AE', a, b, d], capture_output=True, text=True)
    n = p.stderr.strip().split()[0]
    if n in ('0',): os.remove(d); return f'0 px ({sa})'
    bb = subprocess.run(['compare', a, b, '-compose', 'src', '-highlight-color', 'red', '-lowlight-color', 'none', 'miff:-'], capture_output=True)
    box = subprocess.run(['convert', '-', '-alpha', 'extract', '-trim', '-format', '%@', 'info:'], input=bb.stdout, capture_output=True).stdout.decode()
    return f'{n} px ({sa}) bbox {box}'
rows = []
for (name, lang, vp, ver), r in sorted(idx.items()):
    if ver != 'before': continue
    a = idx.get((name, lang, vp, 'after'))
    if not a: continue
    tag = f'{name}_{lang}_{vp}'
    o = {'doc': tag, 'fail': (r.get('fail'), a.get('fail')),
         'sandbox': (r.get('sandbox'), a.get('sandbox')),
         'viewDims': ((r.get('sw'), r.get('sh')), (a.get('sw'), a.get('sh'))),
         'printDims': ((r.get('pW'), r.get('pH'), r.get('over')), (a.get('pW'), a.get('pH'), a.get('over'))),
         'viewTextEq': norm(r.get('text')) == norm(a.get('text')), 'printTextEq': norm(r.get('ptext')) == norm(a.get('ptext')),
         'imgs_svgs': ((r.get('imgs'), r.get('svgs')), (a.get('imgs'), a.get('svgs'))), 'printed': (r.get('printed'), a.get('printed')),
         'title': (r.get('title'), a.get('title')), 'errs': (r.get('errs'), a.get('errs')), 'cons_after': a.get('cons')[:3]}
    o['viewPx'] = ae(f'{OUT}/view_{tag}_before.png', f'{OUT}/view_{tag}_after.png', f'{OUT}/diff_view_{tag}.png')
    o['printPx'] = ae(f'{OUT}/print_{tag}_before.png', f'{OUT}/print_{tag}_after.png', f'{OUT}/diff_print_{tag}.png')
    if r.get('pdf') and a.get('pdf'):
        pg = lambda f: re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', f], capture_output=True, text=True).stdout).group(1)
        tx = lambda f: norm(subprocess.run(['pdftotext', '-layout', f, '-'], capture_output=True, text=True).stdout)
        o['pdfPages'] = (pg(r['pdf']), pg(a['pdf'])); o['pdfTextEq'] = tx(r['pdf']) == tx(a['pdf'])
        for v, f in (('before', r['pdf']), ('after', a['pdf'])):
            subprocess.run(['pdftoppm', '-r', '60', '-png', '-f', '1', '-l', '1', f, f'{S}/pdf/{tag}_{v}'])
        import glob
        pb = sorted(glob.glob(f'{S}/pdf/{tag}_before*.png')); pa = sorted(glob.glob(f'{S}/pdf/{tag}_after*.png'))
        if pb and pa: o['pdfP1Px'] = ae(pb[0], pa[0], f'{S}/pdf/diff_{tag}.png')
        if not o['pdfTextEq']:
            import difflib
            o['pdfTextDiff'] = [l for l in difflib.unified_diff(tx(r['pdf']).splitlines(), tx(a['pdf']).splitlines(), lineterm='', n=0)][:12]
    if not o['viewTextEq']:
        import difflib
        o['viewTextDiff'] = [l for l in difflib.unified_diff(norm(r.get('text')).splitlines(), norm(a.get('text')).splitlines(), lineterm='', n=0)][:12]
    rows.append(o)
json.dump(rows, open(os.path.join(S, 'compare.json'), 'w'), ensure_ascii=False, indent=1)
for o in rows:
    flag = 'SAME' if o['viewTextEq'] and o['printTextEq'] and o['viewDims'][0] == o['viewDims'][1] and o['printDims'][0] == o['printDims'][1] and o.get('pdfTextEq', True) else 'DIFF'
    print(flag, o['doc'], '| view', o['viewDims'][1], o['viewPx'], '| print', o['printDims'][1], o['printPx'], '| pdf', o.get('pdfPages'), o.get('pdfTextEq'), o.get('pdfP1Px', ''), '| fail', o['fail'] if any(o['fail']) else '', '| errs', o['errs'] if any(o['errs']) else '')
