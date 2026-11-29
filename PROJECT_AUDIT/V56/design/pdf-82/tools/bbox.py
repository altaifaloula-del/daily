import sys, json
from PIL import Image
import numpy as np
res = []
for f in sys.argv[1:]:
    im = np.asarray(Image.open(f).convert('L')); h, w = im.shape
    ink = im < 240
    rows = np.where(ink.any(axis=1))[0]; cols = np.where(ink.any(axis=0))[0]
    mm = 25.4 / 100
    if len(rows) == 0:
        res.append({'blank': True}); continue
    res.append({'top': round(rows[0] * mm, 1), 'bottom': round((h - 1 - rows[-1]) * mm, 1), 'left': round(cols[0] * mm, 1), 'right': round((w - 1 - cols[-1]) * mm, 1), 'contentW_pct': round((cols[-1] - cols[0] + 1) / w * 100, 1)})
print(json.dumps(res))
