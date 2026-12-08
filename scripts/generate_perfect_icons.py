import os
from PIL import Image, ImageDraw
import numpy as np

SRC_PATH = r"C:\Users\BHANU\.gemini\antigravity\brain\45ae1d5d-249b-47e3-a1ad-1748dfa991a7\.user_uploaded\media_1796300380299_8a06999e.png"
ASSETS_DIR = r"c:\Users\BHANU\Downloads\feedx-main\assets\images"
BRAND_DARK_BG = (10, 15, 29, 255)  # #0A0F1D


def extract_circular_badge(src_path: str, target_diameter: int = 1000) -> Image.Image:
    """Crop the circular emblem to its outer navy rim and apply a smooth anti-aliased circle mask."""
    raw = Image.open(src_path).convert("RGBA")
    arr = np.array(raw)

    # Locate the outer navy/colored boundary so we crop tightly around the emblem
    mask = (arr[:, :, 0] > 12) | (arr[:, :, 1] > 12) | (arr[:, :, 2] > 12)
    ys, xs = np.where(mask)
    x_min, x_max = int(xs.min()), int(xs.max())
    y_min, y_max = int(ys.min()), int(ys.max())

    # Expand horizontally slightly if needed so the outer navy border isn't clipped on the sides
    # Measured cream ring was 981x999 with ~11.5px navy rim -> ~1004x1024
    crop_box = (max(0, x_min - 2), max(0, y_min), min(raw.width, x_max + 4), min(raw.height, y_max + 1))
    cropped = raw.crop(crop_box)

    # Normalize gently (~1.8% width adjustment) to a true 1:1 circle
    badge = cropped.resize((target_diameter, target_diameter), Image.Resampling.LANCZOS)

    # 4x supersampled circular alpha mask for crisp anti-aliased edges
    ss = 4
    ss_size = target_diameter * ss
    alpha_ss = Image.new("L", (ss_size, ss_size), 0)
    draw = ImageDraw.Draw(alpha_ss)
    inset = 2 * ss
    draw.ellipse((inset, inset, ss_size - inset - 1, ss_size - inset - 1), fill=255)
    alpha = alpha_ss.resize((target_diameter, target_diameter), Image.Resampling.LANCZOS)

    badge.putalpha(alpha)
    return badge


def make_monochrome_badge(badge: Image.Image, size: int = 432) -> Image.Image:
    """Create a clean white-on-transparent silhouette for Android 13+ monochrome themed icons."""
    scaled = badge.resize((int(size * 0.66), int(size * 0.66)), Image.Resampling.LANCZOS)
    arr = np.array(scaled)
    # Use luminance inverted slightly so bright areas (cream/light-blue) become solid white, dark lines stay cut out
    lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]).astype(np.uint8)
    alpha_src = arr[:, :, 3]
    mono = np.zeros_like(arr)
    # Keep bright emblem shapes opaque black; Android tints the alpha channel automatically
    detail_alpha = np.where(lum > 90, alpha_src, 0).astype(np.uint8)
    mono[:, :, 3] = detail_alpha

    mono_badge = Image.fromarray(mono, mode="RGBA")
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    offset = (size - mono_badge.width) // 2
    canvas.paste(mono_badge, (offset, offset), mono_badge)
    return canvas


def main():
    if not os.path.exists(SRC_PATH):
        raise FileNotFoundError(f"Uploaded logo not found at: {SRC_PATH}")

    os.makedirs(ASSETS_DIR, exist_ok=True)
    badge = extract_circular_badge(SRC_PATH, target_diameter=1000)

    SIZE = 1024

    # 1. icon.png & splash-icon.png (1024x1024 RGBA, transparent outer corners, 980px badge)
    icon_canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    main_badge = badge.resize((980, 980), Image.Resampling.LANCZOS)
    icon_canvas.paste(main_badge, ((SIZE - 980) // 2, (SIZE - 980) // 2), main_badge)
    icon_canvas.save(os.path.join(ASSETS_DIR, "icon.png"), "PNG")
    icon_canvas.save(os.path.join(ASSETS_DIR, "splash-icon.png"), "PNG")

    # 2. android-icon-foreground.png (1024x1024 RGBA, badge within 66% safe zone = 680px)
    fg_canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    fg_badge = badge.resize((680, 680), Image.Resampling.LANCZOS)
    fg_canvas.paste(fg_badge, ((SIZE - 680) // 2, (SIZE - 680) // 2), fg_badge)
    fg_canvas.save(os.path.join(ASSETS_DIR, "android-icon-foreground.png"), "PNG")

    # 3. android-icon-background.png (1024x1024 RGBA, solid #0A0F1D)
    bg_canvas = Image.new("RGBA", (SIZE, SIZE), BRAND_DARK_BG)
    bg_canvas.save(os.path.join(ASSETS_DIR, "android-icon-background.png"), "PNG")

    # 4. android-icon-monochrome.png (432x432 RGBA)
    mono_canvas = make_monochrome_badge(badge, size=432)
    mono_canvas.save(os.path.join(ASSETS_DIR, "android-icon-monochrome.png"), "PNG")

    # 5. favicon.png (512x512 RGBA, transparent outer corners)
    fav_canvas = icon_canvas.resize((512, 512), Image.Resampling.LANCZOS)
    fav_canvas.save(os.path.join(ASSETS_DIR, "favicon.png"), "PNG")

    # 6. logo.jpg (1024x1024 RGB on #0A0F1D for JPEG fallback slots)
    jpg_canvas = Image.new("RGBA", (SIZE, SIZE), BRAND_DARK_BG)
    jpg_badge = badge.resize((860, 860), Image.Resampling.LANCZOS)
    jpg_canvas.paste(jpg_badge, ((SIZE - 860) // 2, (SIZE - 860) // 2), jpg_badge)
    jpg_canvas.convert("RGB").save(os.path.join(ASSETS_DIR, "logo.jpg"), "JPEG", quality=96)

    print("Successfully generated all new circular FEEDX logo assets in:", ASSETS_DIR)


if __name__ == "__main__":
    main()
