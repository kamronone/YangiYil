"""Deterministic raster tree artwork for Telegram chat games."""
import io
import math
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SOURCE=Path(__file__).parent/"share_assets"/"tree.webp"
SLOTS=((.50,.23),(.39,.37),(.61,.37),(.34,.51),(.51,.51),(.66,.51),(.29,.68),(.44,.68),(.61,.68))
COLORS=((224,173,66),(182,46,63),(92,161,198),(184,124,194))

@lru_cache(maxsize=11)
def tree_png(count:int)->bytes:
    if type(count) is not int or not 0<=count<=10:
        raise ValueError("Invalid ornament count")
    w,h=720,760
    canvas=Image.new("RGB",(w,h))
    d=ImageDraw.Draw(canvas)
    for y in range(h):
        t=y/(h-1)
        d.line((0,y,w,y),fill=(round(12+19*t),round(33+29*t),round(35+14*t)))
    for i in range(92):
        x=24+(i*137)%672
        y=20+(i*193)%704
        r=1+i%3
        d.ellipse((x-r,y-r,x+r,y+r),fill=(100+i%40,126+i%36,120+i%40))
    with Image.open(SOURCE) as src:
        art=src.convert("RGBA")
    art.thumbnail((610,640),Image.Resampling.LANCZOS)
    # Scale the same tree artwork up for chat, retaining its aspect ratio.
    scale=min(610/art.width,640/art.height)
    art=art.resize((round(art.width*scale),round(art.height*scale)),Image.Resampling.LANCZOS)
    x=(w-art.width)//2
    y=(h-art.height)//2+25
    canvas.paste(art,(x,y),art)
    d=ImageDraw.Draw(canvas)
    points=[(round(x+sx*art.width),round(y+sy*art.height)) for sx,sy in SLOTS[:min(count,9)]]
    for i,(px,py) in enumerate(points):
        color=COLORS[i%len(COLORS)]
        d.line((px,py-30,px,py-17),fill="#e9cf8f",width=3)
        d.rounded_rectangle((px-6,py-19,px+6,py-11),radius=3,fill="#ddbb77")
        d.ellipse((px-17,py-13,px+17,py+21),fill=tuple(v//2 for v in color),outline="#ead39a",width=2)
        d.ellipse((px-14,py-11,px+14,py+15),fill=color)
        d.ellipse((px-9,py-8,px-3,py-2),fill="#fff2d5")
    if count==10:
        # Star centered on the top of the actual tree silhouette.
        bounds=art.getchannel("A").getbbox()
        top=y+(bounds[1] if bounds else 0)
        cx=w//2;cy=max(42,top+8)
        glow=Image.new("RGBA",(w,h))
        ImageDraw.Draw(glow).ellipse((cx-45,cy-45,cx+45,cy+45),fill=(255,203,67,115))
        canvas=Image.alpha_composite(canvas.convert("RGBA"),glow.filter(ImageFilter.GaussianBlur(17))).convert("RGB")
        d=ImageDraw.Draw(canvas)
        star=[(cx+math.cos(-math.pi/2+i*math.pi/5)*(35 if i%2==0 else 15),
               cy+math.sin(-math.pi/2+i*math.pi/5)*(35 if i%2==0 else 15)) for i in range(10)]
        d.polygon(star,fill="#ffdc75",outline="#fff2bc",width=2)
    d.rounded_rectangle((24,24,w-24,h-24),radius=24,outline="#526e60",width=2)
    out=io.BytesIO()
    canvas.save(out,"PNG",optimize=True)
    return out.getvalue()
