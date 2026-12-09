import hashlib
import json
import pathlib
from PIL import Image

play_dir = pathlib.Path('scratch/play_final')

SPECS = {
    'FEEDX_APP_ICON_512x512.png': {
        'width': 512,
        'height': 512,
        'aspect': '1:1',
        'allow_alpha': True,
        'max_bytes': 1 * 1024 * 1024,
        'provenance': 'Official FEEDX_Vector_Kit/previews/feedx-icon-blue-fullbleed.png',
    },
    'FEEDX_FEATURE_GRAPHIC_1024x500.png': {
        'width': 1024,
        'height': 500,
        'aspect': '1024:500',
        'allow_alpha': False,
        'max_bytes': 15 * 1024 * 1024,
        'provenance': 'Generated from Official FEEDX_Vector_Kit/previews/feedx-horizontal-primary.png + flat brand palette (#0055FF, #FF8000, #FFFFFF)',
    },
}

manifest = {'assets': [], 'all_passed': True}

for p in sorted(play_dir.glob('*.png')):
    data = p.read_bytes()
    sha256 = hashlib.sha256(data).hexdigest()
    size_bytes = len(data)
    with Image.open(p) as im:
        w, h = im.size
        fmt = im.format
        mode = im.mode
        has_alpha = 'A' in mode or (mode == 'P' and 'transparency' in im.info)

    spec = SPECS.get(p.name)
    checks = {}
    passed = True
    if spec:
        checks['dimensions'] = (w == spec['width'] and h == spec['height'])
        checks['size_ok'] = size_bytes <= spec['max_bytes']
        checks['format_ok'] = fmt in ('PNG', 'JPEG')
        checks['alpha_ok'] = True if spec['allow_alpha'] else (not has_alpha)
        passed = all(checks.values())
    else:
        # Phone screenshot validation (320..3840, max ratio 2.3, no alpha, <= 8MB)
        short_side, long_side = min(w, h), max(w, h)
        checks['dimensions'] = (320 <= short_side <= 3840 and 320 <= long_side <= 3840)
        checks['aspect_ratio_ok'] = (long_side / short_side) <= 2.3 if short_side > 0 else False
        checks['size_ok'] = size_bytes <= 8 * 1024 * 1024
        checks['format_ok'] = fmt in ('PNG', 'JPEG')
        checks['alpha_ok'] = not has_alpha
        passed = all(checks.values())

    if not passed:
        manifest['all_passed'] = False

    entry = {
        'filename': p.name,
        'width': w,
        'height': h,
        'aspect_ratio': round(w / h, 4) if h else 0,
        'format': fmt,
        'color_mode': mode,
        'has_alpha': has_alpha,
        'size_bytes': size_bytes,
        'sha256': sha256,
        'provenance': spec['provenance'] if spec else 'Live Android emulator capture',
        'checks': checks,
        'passed': passed,
    }
    manifest['assets'].append(entry)
    print(f"{p.name}: {w}x{h} {fmt} {mode} alpha={has_alpha} {size_bytes}B -> {'PASS' if passed else 'FAIL'}")

out_json = play_dir / 'asset_manifest.json'
out_json.write_text(json.dumps(manifest, indent=2), encoding='utf-8')
print('Manifest written:', out_json, 'all_passed=', manifest['all_passed'], 'count=', len(manifest['assets']))
if not manifest['all_passed'] or len(manifest['assets']) < 10:
    raise SystemExit(1)
