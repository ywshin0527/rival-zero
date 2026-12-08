# 사용자가 준 사진(흙·소나무·활엽수·바위 2장)을 타일 텍스처 512px로 가공한다: 거울 타일링으로 이음매 제거, 하늘색 제거, 밝기 보정.
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
def load(n):
    im = Image.open(f'{src}/{n}').convert('RGB'); w, h = im.size; s = min(w, h)
    return im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((512, 512), Image.LANCZOS)
def mirror(im):  # 이음매 없는 타일: 가운데를 반사해 4장 붙인 뒤 다시 512로(대칭이 티 나지 않게 살짝 블렌드)
    a = np.asarray(im).astype(np.float32); big = np.concatenate([np.concatenate([a, a[:, ::-1]], 1), np.concatenate([a[::-1], a[::-1, ::-1]], 1)], 0)
    return Image.fromarray(big.astype(np.uint8)).resize((512, 512), Image.LANCZOS)
def levels(im, mean=0.5, gain=1.0):
    a = np.asarray(im).astype(np.float32) / 255; l = a.mean(); a = np.clip(a * (mean / max(l, 1e-3)) * gain, 0, 1); return Image.fromarray((a * 255).astype(np.uint8))
dirt = mirror(load('20.webp')); levels(dirt, 0.42).save(f'{out}/dirt.jpg', quality=88)
pine = load('21.webp').filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(0.8)); pine = levels(mirror(pine), 0.58); pine.save(f'{out}/pine.jpg', quality=88)
# 활엽수: 하늘(파란색) 픽셀을 주변 주황으로 메운다
b = np.asarray(load('22.webp')).astype(np.float32); sky = (b[..., 2] > b[..., 0] * 0.75) | (b.sum(-1) > 690)
fill = np.array([196, 120, 36], np.float32); b[sky] = b[sky] * 0.15 + fill * 0.85
broad = Image.fromarray(b.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)); levels(mirror(broad), 0.5).save(f'{out}/broad.jpg', quality=88)
# 바위: 회색 석회암(23)과 갈색 결(24)을 저주파 마스크로 섞는다
r1 = np.asarray(levels(mirror(load('23.webp')), 0.5)).astype(np.float32)
im2 = Image.open(f'{src}/24.png').convert('RGB').resize((512, 512), Image.LANCZOS); r2 = np.asarray(levels(mirror(im2), 0.42)).astype(np.float32)
rng = np.random.default_rng(4); m = rng.random((8, 8)).astype(np.float32); m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((512, 512), Image.BICUBIC)).astype(np.float32) / 255
m = np.clip((m - 0.35) * 2.4, 0, 1)[..., None]; rock = r1 * (1 - m * 0.55) + (r2 * 1.1) * (m * 0.55) + 0; Image.fromarray(np.clip(rock, 0, 255).astype(np.uint8)).save(f'{out}/rock.jpg', quality=88)
# 동굴: 줄무늬 지층·종유석 사진(25.webp). 지층이 가로 띠라 좌우만 거울 반복(1024x512)하고 위아래는 가장자리를 섞어 이음매를 없앤다.
im = Image.open(f'{src}/25.webp').convert('RGB').resize((512, 512), Image.LANCZOS); a = np.asarray(im).astype(np.float32)
a = np.concatenate([a, a[:, ::-1]], 1); a = np.asarray(levels(Image.fromarray(a.astype(np.uint8)), 0.36)).astype(np.float32)
n = 64; w = np.linspace(0, 1, n)[:, None, None]; top = a[:n].copy(); bot = a[-n:].copy()
a[:n] = top * w + bot * (1 - w)  # 위쪽 n행을 아래쪽 n행과 섞어 위→아래로 이어지게 한다
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{out}/cave.jpg', quality=88)
