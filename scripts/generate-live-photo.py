"""Generate original short LivePhoto from the project's existing raster tree.
Run with Pillow and FFmpeg; output files are public generic holiday art."""
from pathlib import Path
import io, math, random, subprocess, shutil
from PIL import Image, ImageDraw, ImageFont
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"backend"/"share_assets"
W,H,FPS,SECONDS=360,450,15,3
with Image.open(OUT/"tree.webp") as src:
    tree=src.convert("RGBA")
    tree.thumbnail((300,335),Image.Resampling.LANCZOS)
    tree=tree.crop(tree.getbbox())
bg=Image.new("RGB",(W,H))
d=ImageDraw.Draw(bg)
for y in range(H):
    a=y/(H-1)
    d.line((0,y,W,y),fill=(int(12+14*a),int(35+20*a),int(43+8*a)))
rng=random.Random(2027)
flakes=[(rng.randrange(W),rng.randrange(H),rng.uniform(10,38),rng.choice((1,1,2,3))) for _ in range(75)]
try:
    title=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",25)
except OSError:
    title=ImageFont.load_default(size=25)
def frame(i):
    im=bg.copy(); d=ImageDraw.Draw(im)
    d.rounded_rectangle((9,9,W-10,H-10),radius=18,outline="#bfa66d",width=1)
    d.text((W//2,38),"YangiYil 2027",font=title,anchor="mm",fill="#fff0bf")
    x=(W-tree.width)//2;y=68+(315-tree.height)//2
    im.paste(tree,(x,y),tree)
    d=ImageDraw.Draw(im)
    for k,(fx,fy,speed,r) in enumerate(flakes):
        px=(fx+5*math.sin(i/FPS+k))%W;py=(fy+i*speed/FPS)%H
        d.ellipse((px-r,py-r,px+r,py+r),fill=(195,218,227) if r>1 else (147,180,188))
    d.text((W//2,H-36),"2027",font=title,anchor="mm",fill="#ffe7a0")
    return im
frame(0).save(OUT/"holiday-live.jpg","JPEG",quality=88,optimize=True)
ffmpeg=shutil.which("ffmpeg")
if not ffmpeg:
    from imageio_ffmpeg import get_ffmpeg_exe
    ffmpeg=get_ffmpeg_exe()
cmd=[ffmpeg,"-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-an","-c:v","libx264","-pix_fmt","yuv420p","-crf","28","-movflags","+faststart",str(OUT/"holiday-live.mp4")]
subprocess.run(cmd,input=b"".join(frame(i).tobytes() for i in range(FPS*SECONDS)),check=True)
subprocess.run([ffmpeg,"-hide_banner","-i",str(OUT/"holiday-live.mp4"),"-f","null","-"],check=True)
for name in ("holiday-live.jpg","holiday-live.mp4"):
    assert 0<(OUT/name).stat().st_size<1_000_000
