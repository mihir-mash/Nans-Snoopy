"""Produce cropped display copies, icons and the exact-case inventory. Requires Pillow."""
import json
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
ASSETS = PUBLIC / "assets"
OUT = PUBLIC / "display"
OUT.mkdir(exist_ok=True)
sprites = {
    "stand": "snoopy/snoop_stand_1.png", "blink": "snoopy/snoop_stand_2.png",
    "sleep1": "snoopy/Sleep_1.png", "sleep2": "snoopy/sleep_2.png",
    "sit": "snoopy/snoopy_idle.png", "hurt": "snoopy/fall_hurt.png",
    "love": "snoopy/loving.png", "happy": "snoopy/happ.png", "sad": "snoopy/sad.png",
    "give": "snoopy/snoop_lilyyyy.png", "think": "snoopy/thinking.png",
    "heart": "items/heart.png", "lily": "items/liliiesss.png",
    "woodstock": "games/tic-tac-toe/x.png", "snoopy": "games/tic-tac-toe/snoopy_o.png",
    "fly": "games/flappy/fly.png", "crash": "games/flappy/crash.png"
}

def bounds(im):
    # Ignore isolated export specks while preserving disconnected motion lines and Zs.
    alpha = im.getchannel('A')
    pixels = {(x, y) for y in range(im.height) for x in range(im.width) if alpha.getpixel((x,y)) > 32}
    kept = []
    while pixels:
        queue = deque([pixels.pop()])
        part = []
        while queue:
            x, y = queue.popleft()
            part.append((x,y))
            for dx, dy in ((0,1),(1,0),(0,-1),(-1,0),(1,1),(-1,1),(1,-1),(-1,-1)):
                neighbor = (x+dx, y+dy)
                if neighbor in pixels:
                    pixels.remove(neighbor)
                    queue.append(neighbor)
        if len(part) >= 4:
            kept.extend(part)
    xs, ys = zip(*kept)
    return (min(xs),min(ys),max(xs)+1,max(ys)+1)

def url(f):
    return "/" + f.relative_to(PUBLIC).as_posix()

meta = {}
images = {key: Image.open(ASSETS / path).convert("RGBA") for key,path in sprites.items()}
boxes = {key: bounds(im) for key, im in images.items()}
for key in ("sleep1","sleep2"):
    other = "sleep2" if key == "sleep1" else "sleep1"
    a,b=boxes[key],boxes[other]
    boxes[key]=(min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3]))
for key, im in images.items():
    cropped=im.crop(boxes[key])
    dest=OUT/f"{key}.png"
    cropped.save(dest)
    meta[key]={"original":url(ASSETS/sprites[key]),"src":url(dest),"bounds":boxes[key],"size":cropped.size}

for size in (180,192,512):
    icon=Image.new("RGB",(size,size),"#B9DDF1")
    face=Image.open(OUT/"snoopy.png")
    face.thumbnail((int(size*.71),int(size*.71)), Image.Resampling.NEAREST)
    factor=min(size*.71/face.width,size*.71/face.height)
    face=face.resize((int(face.width*factor),int(face.height*factor)),Image.Resampling.NEAREST)
    icon.paste(face,((size-face.width)//2,(size-face.height)//2),face)
    icon.save(OUT/f"icon-{size}.png")

home=ASSETS/"backgrounds/home"
flappy=ASSETS/"games/flappy"
photos=sorted((flappy/"obstacles").glob("*.jpeg"),key=lambda f:int(f.stem))
assert len(photos)==32
audio=ASSETS/"games/audio"
manifest={
    "sprites":meta,
    "home":{"layers":[url(f) for f in sorted(home.glob("layer*.png"))],"preview":url(home/"preview.png")},
    "backgrounds":[{"layers":[url(f) for f in sorted(folder.glob("[0-9]*.png"),key=lambda f:int(f.stem))],
                    "reference":[url(folder/"orig.png"),url(folder/"orig_big.png")]} for folder in sorted((flappy/"backgrounds").iterdir())],
    "photos":[url(f) for f in photos],
    "vases":[url(ASSETS/"items"/f"vase_{state}.png") for state in ("empty",1,2,3,4,5)],
    "audio":{f.stem:url(f) for f in sorted(audio.glob("*.mp3"))}
}
config=ROOT/"src/config"
config.mkdir(parents=True,exist_ok=True)
(config/"assetInventory.json").write_text(json.dumps(manifest,indent=2)+"\n")
print(f"Prepared {len(meta)} sprites, {len(photos)} photographs and four layer sets.")
