import argparse
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

TARGETS = {
    "sock": 256,
    "foam": 256,
    "gel": 256,
    "drill": 256,
    "console": 256,
    "heli": 384,
    "ps5": 384,
    "face_meh": 256,
    "face_happy": 256,
}


def sample_corner_bg_rgb(rgb: np.ndarray, patch: int = 16) -> np.ndarray:
    """Estimate flat background RGB color from median of 4 outer corner patches."""
    h, w, _ = rgb.shape
    p = min(patch, max(4, h // 10), max(4, w // 10))
    corners = np.concatenate([
        rgb[:p, :p].reshape(-1, 3),
        rgb[:p, w - p :].reshape(-1, 3),
        rgb[h - p :, :p].reshape(-1, 3),
        rgb[h - p :, w - p :].reshape(-1, 3),
    ], axis=0)
    return np.median(corners, axis=0).astype(np.float32)


def border_flood_fill(
    rgb: np.ndarray,
    thresh: float,
    allow_interior_white: bool = False,
    bg_rgb: np.ndarray | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    """BFS from all 4 outer edges; marks near-background reachable pixels as background."""
    h, w, _ = rgb.shape
    ref = np.array([255.0, 255.0, 255.0], dtype=np.float32) if bg_rgb is None else bg_rgb.astype(np.float32)
    diff = ref[None, None, :] - rgb.astype(np.float32)
    dist = np.sqrt(np.sum(diff * diff, axis=2))
    candidate = dist <= thresh

    is_bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if candidate[0, x] and not is_bg[0, x]:
            is_bg[0, x] = True
            q.append((0, x))
        if candidate[h - 1, x] and not is_bg[h - 1, x]:
            is_bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if candidate[y, 0] and not is_bg[y, 0]:
            is_bg[y, 0] = True
            q.append((y, 0))
        if candidate[y, w - 1] and not is_bg[y, w - 1]:
            is_bg[y, w - 1] = True
            q.append((y, w - 1))

    if allow_interior_white:
        # Seed enclosed pure-background gaps (e.g. between helicopter body and landing skids)
        ys, xs = np.where(dist <= min(thresh, 16.0))
        for y, x in zip(ys.tolist(), xs.tolist()):
            if not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not is_bg[ny, nx] and candidate[ny, nx]:
                is_bg[ny, nx] = True
                q.append((ny, nx))

    return is_bg, dist


def clean_sprite(
    src_path: str,
    dst_path: str,
    target_size: int,
    bg_thresh: float = 24.0,
    soft_band: float = 22.0,
    pad_px: int = 4,
    allow_interior_white: bool = False,
    sample_border_bg: bool = False,
) -> None:
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img, dtype=np.uint8)
    rgb = arr[:, :, :3].astype(np.float32)
    orig_alpha = arr[:, :, 3].astype(np.float32) / 255.0
    h, w, _ = rgb.shape

    bg_rgb = sample_corner_bg_rgb(rgb) if sample_border_bg else np.array([255.0, 255.0, 255.0], dtype=np.float32)
    is_bg, dist = border_flood_fill(
        rgb,
        bg_thresh,
        allow_interior_white=allow_interior_white,
        bg_rgb=bg_rgb,
    )

    # Identify 1px foreground edge adjacent (8-connected) to background
    bg_dilated = is_bg.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            shifted = np.zeros_like(is_bg)
            y0_s, y1_s = max(0, -dy), h - max(0, dy)
            x0_s, x1_s = max(0, -dx), w - max(0, dx)
            y0_d, y1_d = max(0, dy), h - max(0, -dy)
            x0_d, x1_d = max(0, dx), w - max(0, -dx)
            shifted[y0_d:y1_d, x0_d:x1_d] = is_bg[y0_s:y1_s, x0_s:x1_s]
            bg_dilated |= shifted

    edge_fg = (~is_bg) & bg_dilated

    alpha = np.where(is_bg, 0.0, 1.0) * orig_alpha

    # Soft 1px anti-aliased feathering on edge foreground pixels near background color
    soft_max = bg_thresh + soft_band
    edge_alpha = np.clip((dist - bg_thresh) / max(soft_band, 1e-5), 0.0, 1.0)
    alpha = np.where(edge_fg & (dist < soft_max), alpha * edge_alpha, alpha)

    # RGB color decontamination on semi-transparent edge pixels (remove background halo)
    decontam_rgb = rgb.copy()
    semi = (alpha > 0.02) & (alpha < 0.99)
    a_safe = np.where(semi, alpha, 1.0)[:, :, None]
    unmatted = (rgb - (1.0 - a_safe) * bg_rgb[None, None, :]) / np.maximum(a_safe, 0.08)
    decontam_rgb = np.where(semi[:, :, None], np.clip(unmatted, 0.0, 255.0), decontam_rgb)

    # Bleed foreground RGB 2px into transparent background so LANCZOS never samples white
    fg_mask = alpha > 0.25
    bleed_rgb = decontam_rgb.copy()
    filled = fg_mask.copy()
    for _ in range(2):
        new_rgb = bleed_rgb.copy()
        new_filled = filled.copy()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            y0_s, y1_s = max(0, -dy), h - max(0, dy)
            x0_s, x1_s = max(0, -dx), w - max(0, dx)
            y0_d, y1_d = max(0, dy), h - max(0, -dy)
            x0_d, x1_d = max(0, dx), w - max(0, -dx)
            take = (~new_filled[y0_d:y1_d, x0_d:x1_d]) & filled[y0_s:y1_s, x0_s:x1_s]
            new_rgb[y0_d:y1_d, x0_d:x1_d] = np.where(
                take[:, :, None], bleed_rgb[y0_s:y1_s, x0_s:x1_s], new_rgb[y0_d:y1_d, x0_d:x1_d]
            )
            new_filled[y0_d:y1_d, x0_d:x1_d] |= take
        bleed_rgb = new_rgb
        filled = new_filled

    out_rgba = np.dstack([
        np.clip(bleed_rgb, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ])
    cleaned = Image.fromarray(out_rgba, mode="RGBA")

    # Trim to opaque bounding box
    alpha_mask = out_rgba[:, :, 3] > 8
    ys, xs = np.where(alpha_mask)
    if len(ys) == 0:
        raise RuntimeError(f"Sprite {src_path} became completely transparent!")
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    cropped = cleaned.crop((x0, y0, x1, y1))

    # Center inside a square canvas with symmetric 4px padding at target resolution
    cw, ch = cropped.size
    inner = target_size - 2 * pad_px
    scale = inner / max(cw, ch)
    new_w = max(1, int(round(cw * scale)))
    new_h = max(1, int(round(ch * scale)))
    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    ox = (target_size - new_w) // 2
    oy = (target_size - new_h) // 2
    canvas.paste(resized, (ox, oy), resized)

    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    canvas.save(dst_path, format="PNG", optimize=True)
    print(f"Cleaned {os.path.basename(dst_path)}: crop=({cw}x{ch}) -> {target_size}x{target_size}")


def build_qa_grid(output_dir: str, qa_path: str) -> None:
    cols, rows = 3, 2
    cell_w, cell_h = 320, 340
    bg_color = (0x8E, 0x8A, 0x82, 255)
    grid = Image.new("RGBA", (cols * cell_w, rows * cell_h), bg_color)
    draw = ImageDraw.Draw(grid)

    names = list(TARGETS.keys())
    for idx, name in enumerate(names):
        p = os.path.join(output_dir, f"{name}.png")
        if not os.path.exists(p):
            continue
        sp = Image.open(p).convert("RGBA")
        # Fit into 260x260 preview box inside cell
        preview = sp.copy()
        preview.thumbnail((260, 260), Image.Resampling.LANCZOS)
        r, c = divmod(idx, cols)
        cx = c * cell_w + (cell_w - preview.width) // 2
        cy = r * cell_h + (cell_h - 30 - preview.height) // 2
        grid.paste(preview, (cx, cy), preview)
        draw.text((c * cell_w + 16, r * cell_h + cell_h - 28), f"{name} ({sp.width}x{sp.height})", fill=(255, 255, 255, 255))

    os.makedirs(os.path.dirname(qa_path), exist_ok=True)
    grid.convert("RGB").save(qa_path, format="PNG")
    print(f"Saved QA grid: {qa_path}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-dir", default="")
    parser.add_argument("--output-dir", default="")
    parser.add_argument("--qa-grid", default="")
    parser.add_argument("--thresh", type=float, default=24.0)
    parser.add_argument("--only", default="")
    parser.add_argument("--src", default="")
    parser.add_argument("--dst", default="")
    parser.add_argument("--qa-single", default="")
    args = parser.parse_args()

    if args.only:
        name = args.only
        if name not in TARGETS:
            raise ValueError(f"Unknown sprite target: {name}")
        if not args.src or not args.dst:
            raise ValueError("--src and --dst are required when using --only")
        clean_sprite(
            args.src,
            args.dst,
            TARGETS[name],
            bg_thresh=args.thresh,
            allow_interior_white=(name == "heli"),
            sample_border_bg=(name == "ps5"),
        )
        if args.qa_single:
            sp = Image.open(args.dst).convert("RGBA")
            bg = Image.new("RGBA", (sp.width + 64, sp.height + 64), (0x8E, 0x8A, 0x82, 255))
            bg.paste(sp, (32, 32), sp)
            os.makedirs(os.path.dirname(args.qa_single), exist_ok=True)
            bg.convert("RGB").save(args.qa_single, format="PNG")
            print(f"Saved single QA preview: {args.qa_single}")
        return

    if not args.input_dir or not args.output_dir:
        raise ValueError("--input-dir and --output-dir are required unless --only is set")

    for name, size in TARGETS.items():
        candidates = [
            os.path.join(args.input_dir, f"{name}.png"),
            os.path.join(args.input_dir, f"{name}.jpg"),
            os.path.join(args.input_dir, f"{name}.jpeg"),
            os.path.join(args.input_dir, f"raw_{name}.png"),
            os.path.join(args.input_dir, f"raw_{name}.jpg"),
        ]
        src = next((p for p in candidates if os.path.exists(p)), None)
        if src is None:
            raise FileNotFoundError(f"Missing raw sprite for {name} in {args.input_dir}")
        dst = os.path.join(args.output_dir, f"{name}.png")
        clean_sprite(
            src,
            dst,
            size,
            bg_thresh=args.thresh,
            allow_interior_white=(name == "heli"),
            sample_border_bg=(name == "ps5"),
        )

    if args.qa_grid:
        build_qa_grid(args.output_dir, args.qa_grid)


if __name__ == "__main__":
    main()
