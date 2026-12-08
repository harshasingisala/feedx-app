import os
from PIL import Image, ImageDraw

RES_DIR = r"c:\Users\BHANU\Downloads\feedx-main\android\app\src\main\res"
ASSETS_DIR = r"c:\Users\BHANU\Downloads\feedx-main\assets\images"
ICON_PNG = os.path.join(ASSETS_DIR, "icon.png")
SPLASH_PNG = os.path.join(ASSETS_DIR, "splash-icon.png")
FG_PNG = os.path.join(ASSETS_DIR, "android-icon-foreground.png")
BG_PNG = os.path.join(ASSETS_DIR, "android-icon-background.png")
BRAND_DARK_BG = (10, 15, 29, 255)  # #0A0F1D

MIPMAP_ICON_SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

MIPMAP_ADAPTIVE_SIZES = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}

DRAWABLE_SPLASH_SIZES = {
    "drawable-mdpi": 320,
    "drawable-hdpi": 480,
    "drawable-xhdpi": 640,
    "drawable-xxhdpi": 960,
    "drawable-xxxhdpi": 1280,
}


def build_legacy_square_icon(icon_img: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), BRAND_DARK_BG)
    badge_size = max(1, int(round(size * 0.86)))
    badge = icon_img.resize((badge_size, badge_size), Image.Resampling.LANCZOS)
    offset = (size - badge_size) // 2
    canvas.paste(badge, (offset, offset), badge)
    return canvas


def build_legacy_round_icon(icon_img: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), BRAND_DARK_BG)
    badge_size = max(1, int(round(size * 0.94)))
    badge = icon_img.resize((badge_size, badge_size), Image.Resampling.LANCZOS)
    offset = (size - badge_size) // 2
    canvas.paste(badge, (offset, offset), badge)

    # Mask to circle for ic_launcher_round
    ss = 4
    mask_ss = Image.new("L", (size * ss, size * ss), 0)
    ImageDraw.Draw(mask_ss).ellipse((0, 0, size * ss - 1, size * ss - 1), fill=255)
    mask = mask_ss.resize((size, size), Image.Resampling.LANCZOS)
    result = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    result.paste(canvas, (0, 0), mask)
    return result


def main():
    icon_img = Image.open(ICON_PNG).convert("RGBA")
    splash_src = Image.open(SPLASH_PNG if os.path.exists(SPLASH_PNG) else ICON_PNG).convert("RGBA")
    fg_img = Image.open(FG_PNG).convert("RGBA")
    bg_img = Image.open(BG_PNG).convert("RGBA")

    # 1. Update legacy square and round mipmaps
    for folder, size in MIPMAP_ICON_SIZES.items():
        folder_path = os.path.join(RES_DIR, folder)
        os.makedirs(folder_path, exist_ok=True)
        build_legacy_square_icon(icon_img, size).save(os.path.join(folder_path, "ic_launcher.png"), "PNG")
        build_legacy_round_icon(icon_img, size).save(os.path.join(folder_path, "ic_launcher_round.png"), "PNG")

    # 2. Update adaptive icon foreground & background mipmaps
    for folder, size in MIPMAP_ADAPTIVE_SIZES.items():
        folder_path = os.path.join(RES_DIR, folder)
        os.makedirs(folder_path, exist_ok=True)
        fg_img.resize((size, size), Image.Resampling.LANCZOS).save(
            os.path.join(folder_path, "ic_launcher_foreground.png"), "PNG"
        )
        bg_img.resize((size, size), Image.Resampling.LANCZOS).save(
            os.path.join(folder_path, "ic_launcher_background.png"), "PNG"
        )

    # 3. Update splash drawables
    for folder, size in DRAWABLE_SPLASH_SIZES.items():
        folder_path = os.path.join(RES_DIR, folder)
        if os.path.exists(folder_path):
            resized_splash = splash_src.resize((min(size, 480), min(size, 480)), Image.Resampling.LANCZOS)
            for splash_name in ["splashscreen_image.png", "splashscreen_logo.png", "splash_image.png"]:
                target = os.path.join(folder_path, splash_name)
                if os.path.exists(target) or splash_name == "splashscreen_image.png":
                    resized_splash.save(target, "PNG")

    # 4. Update root drawable splash if present
    drawable_root = os.path.join(RES_DIR, "drawable")
    if os.path.exists(drawable_root):
        resized_splash = splash_src.resize((300, 300), Image.Resampling.LANCZOS)
        for splash_name in ["splashscreen_image.png", "splashscreen_logo.png"]:
            target = os.path.join(drawable_root, splash_name)
            if os.path.exists(target) or splash_name == "splashscreen_image.png":
                resized_splash.save(target, "PNG")

    print("Android native drawables and mipmaps synced successfully!")


if __name__ == "__main__":
    main()
