#!/usr/bin/env python3
"""Better Change workshop photos: soften faces, then grade in the house style ("warm paper").

Usage:
    python3 scripts/workshop-photo-grade.py INPUT.jpg OUTPUT.jpg [--extra x,y,w,h ...] [--skip N ...]

What it does, in order:
  1. Scales the photo to 2400 px on the long edge (HEIC works too).
  2. Finds faces with OpenCV's YuNet detector, in two passes so small, distant faces are caught.
  3. Softens every face with a feathered oval blur, so it reads as out of focus, not censored.
  4. Converts to black and white with soft blacks, bright mid-tones, fine grain and a light
     vignette, then tones it from charcoal (#1e1c1a) to the site's warm paper white (#fbf8f1).
  5. Saves a 2000 px wide JPEG, plus OUTPUT-review.jpg with every softened face boxed in red.

Always open the review file and check every face by eye. The detector sometimes misses a face
(add it with --extra x,y,w,h, in the coordinates of the 2400 px image) or marks a back of a head
or a knee (drop it with --skip N, numbered as printed). Never publish a recognisable face.

Requires: pip install opencv-python numpy pillow pillow-heif
The face model (YuNet, MIT licence, 230 kB) is downloaded on first run to ~/.cache.
"""
import argparse
import os
import sys
import urllib.request

import cv2
import numpy as np
from PIL import Image, ImageOps

try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

MODEL_URL = ("https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/"
             "face_detection_yunet/face_detection_yunet_2023mar.onnx")
MODEL = os.path.expanduser("~/.cache/bc-photos/face_detection_yunet_2023mar.onnx")
WARM_PAPER = [(0.0, "#1e1c1a"), (0.5, "#8b857c"), (1.0, "#fbf8f1")]


def model_path():
    if not os.path.exists(MODEL):
        os.makedirs(os.path.dirname(MODEL), exist_ok=True)
        urllib.request.urlretrieve(MODEL_URL, MODEL)
    return MODEL


def detect_faces(bgr, thresh=0.55):
    h, w = bgr.shape[:2]
    found = []
    for scale in (1.0, 1.6):
        img = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
        det = cv2.FaceDetectorYN.create(model_path(), "", (img.shape[1], img.shape[0]), thresh, 0.3, 5000)
        _, faces = det.detect(img)
        if faces is not None:
            for f in faces:
                found.append([f[0] / scale, f[1] / scale, f[2] / scale, f[3] / scale, float(f[-1])])
    keep = []
    for b in sorted(found, key=lambda b: -b[4]):
        cx, cy = b[0] + b[2] / 2, b[1] + b[3] / 2
        if all(abs(cx - (k[0] + k[2] / 2)) > k[2] / 2 or abs(cy - (k[1] + k[3] / 2)) > k[3] / 2 for k in keep):
            keep.append(b)
    return keep


def soften_faces(rgb, boxes):
    out = rgb.copy()
    h, w = rgb.shape[:2]
    for (x, y, fw, fh, *_) in boxes:
        cx, cy = x + fw / 2, y + fh / 2
        rx, ry = fw * 0.8, fh * 0.85
        sigma = max(2.0, 0.16 * max(fw, fh))
        x0, x1 = int(max(0, cx - rx * 2)), int(min(w, cx + rx * 2))
        y0, y1 = int(max(0, cy - ry * 2)), int(min(h, cy + ry * 2))
        patch = cv2.GaussianBlur(rgb[y0:y1, x0:x1], (0, 0), sigma)
        yy, xx = np.ogrid[y0:y1, x0:x1]
        d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
        m = (np.clip(1.5 - d, 0, 1) ** 0.8)[..., None]
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + patch * m
    return out


def hex2rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255


def warm_paper(rgb, seed=11):
    L = 0.40 * rgb[..., 0] + 0.47 * rgb[..., 1] + 0.13 * rgb[..., 2]
    h, w = L.shape
    blur = cv2.GaussianBlur(L, (0, 0), max(h, w) / 45)
    L = np.clip(L + 0.12 * (L - blur), 0, 1)                           # gentle local contrast
    L = np.clip((L - 0.03) / 0.95, 0, 1) ** 0.88                        # brighter mid-tones
    L = np.clip(L + 0.55 * (L - 0.5) * (1 - np.abs(2 * L - 1)), 0, 1)   # soft S-curve
    L = 0.09 + 0.89 * L                                                 # soft blacks, no harsh whites
    yy, xx = np.ogrid[:h, :w]
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / np.sqrt(2)
    L = L * (1 - 0.14 * np.clip(d - 0.35, 0, 1) ** 1.8)                 # light vignette
    n = np.random.default_rng(seed).normal(0, 1, (h, w)).astype(np.float32)
    L = np.clip(L + cv2.GaussianBlur(n, (0, 0), 0.5) * 0.018 * (0.4 + 4 * L * (1 - L)), 0, 1)  # fine grain
    xs = [s for s, _ in WARM_PAPER]
    cols = np.stack([hex2rgb(c) for _, c in WARM_PAPER])
    return np.stack([np.interp(L, xs, cols[:, c]) for c in range(3)], axis=-1)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--extra", action="append", default=[], help="extra face box x,y,w,h (2400 px image)")
    ap.add_argument("--skip", action="append", type=int, default=[], help="drop detected face number N")
    ap.add_argument("--crop", help="crop fractions x0,y0,x1,y1 before processing, e.g. 0.12,0.12,1,1")
    a = ap.parse_args()

    im = ImageOps.exif_transpose(Image.open(a.input)).convert("RGB")
    im.thumbnail((2400, 2400), Image.LANCZOS)
    if a.crop:
        x0, y0, x1, y1 = [float(v) for v in a.crop.split(",")]
        W, H = im.size
        im = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    rgb = np.asarray(im, dtype=np.float32) / 255
    bgr = cv2.cvtColor((rgb * 255).astype(np.uint8), cv2.COLOR_RGB2BGR)

    faces = detect_faces(bgr)
    for i, f in enumerate(faces):
        print(f"face {i}: x={int(f[0])} y={int(f[1])} w={int(f[2])} h={int(f[3])} score={f[4]:.2f}"
              + ("  (skipped)" if i in a.skip else ""))
    boxes = [f for i, f in enumerate(faces) if i not in a.skip]
    boxes += [[float(v) for v in e.split(",")] + [1.0] for e in a.extra]

    out = warm_paper(soften_faces(rgb, boxes))
    o = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
    if o.width > 2000:
        o = o.resize((2000, round(2000 * o.height / o.width)), Image.LANCZOS)
    o.save(a.output, quality=85, optimize=True, progressive=True)

    review = cv2.cvtColor((np.clip(out, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
    for (x, y, w, h, *_) in boxes:
        cv2.rectangle(review, (int(x), int(y)), (int(x + w), int(y + h)), (0, 0, 255), 3)
    root, ext = os.path.splitext(a.output)
    cv2.imwrite(root + "-review" + ext, review)
    print(f"saved {a.output} ({o.width}x{o.height}), {len(boxes)} faces softened; check {root}-review{ext}")


if __name__ == "__main__":
    sys.exit(main())
