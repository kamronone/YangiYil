"""Photo-textured themed tree assets derived from the existing original evergreen.
Preserve the natural branches and snow; no synthetic needle-line drawing.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import math

SIZE=(420,388)
SOURCE=Path(__file__).with_name("tree.webp")

def recolor(source,winter):
    # Keep the luminance/detail of every original needle, while tuning only foliage.
    out=source.copy()
    pixels=[]
    for r,g,b,a in (out.get_flattened_data() if hasattr(out,'get_flattened_data') else out.getdata()):
        green=max(0,min(1,(g-b)/48))*max(0,min(1,(g-r+16)/28))
        if winter:
            rr=r*.88+g*.035
            gg=g*.98+9
            bb=b*.85+g*.32+11
        else:
            rr=r*1.05+g*.12+3
            gg=g*.94+5
            bb=b*.9+2
        pixels.append((round(max(0,min(255,r+(rr-r)*green))),
                       round(max(0,min(255,g+(gg-g)*green))),
                       round(max(0,min(255,b+(bb-b)*green))),a))
    out.putdata(pixels)
    return out

def shape(source,winter):
    # Crop transparent margins and change the silhouette, preserving photographic detail.
    source=source.crop(source.getbbox())
    if winter:
        target=(318,371)
        source=source.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    else:
        target=(346,323)
    source=source.resize(target,Image.Resampling.LANCZOS)
    w,h=source.size
    out=Image.new("RGBA",source.size)
    # Broad, gently tapering lower tiers on the gift tree; graceful narrow spruce in winter.
    for y in range(h):
        t=y/max(1,h-1)
        scale=(.90+.10*t if winter else .88+.12*math.sin(math.pi*t/2))
        width=max(1,round(w*scale))
        line=source.crop((0,y,w,y+1)).resize((width,1),Image.Resampling.BICUBIC)
        out.paste(line,((w-width)//2,y))
    return out

def planter(canvas):
    # Softly lit, dimensional ceramic planter, behind the natural bottom branches.
    big=Image.new("RGBA",(840,776))
    d=ImageDraw.Draw(big)
    shadow=Image.new("RGBA",big.size)
    ImageDraw.Draw(shadow).ellipse((252,702,588,752),fill=(15,8,9,120))
    big.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(13)))
    for y in range(628,741):
        t=(y-628)/113
        half=round(126-25*t)
        for x in range(420-half,421+half):
            u=(x-420)/half
            shine=math.exp(-((u+.39)/.38)**2)
            edge=max(0,1-abs(u)**3)
            r=round(72+65*edge+59*shine);g=round(14+21*edge+28*shine);b=round(25+22*edge+22*shine)
            big.putpixel((x,y),(r,g,b,255))
    d=ImageDraw.Draw(big)
    d.ellipse((294,720,546,743),fill="#702334")
    d.ellipse((289,613,551,650),fill="#b36b45")
    d.ellipse((299,619,541,644),fill="#4c291c")
    d.rounded_rectangle((285,630,555,653),radius=9,fill="#aa3f46",outline="#e1ad72",width=3)
    d.line((303,718,537,718),fill="#dcab70",width=4)
    canvas.alpha_composite(big.resize(SIZE,Image.Resampling.LANCZOS))

def tree_art(theme):
    if theme not in ("newyear","gifts"):
        raise ValueError("Unsupported tree theme")
    winter=theme=="newyear"
    with Image.open(SOURCE) as im:
        src=im.convert("RGBA")
    tree=shape(recolor(src,winter),winter)
    canvas=Image.new("RGBA",SIZE)
    if not winter:
        planter(canvas)
    x=(SIZE[0]-tree.width)//2
    y=8 if winter else 15
    canvas.alpha_composite(tree,(x,y))
    return canvas

if __name__=="__main__":
    here=Path(__file__).parent
    for theme in ("newyear","gifts"):
        tree_art(theme).save(here/f"tree-{theme}.webp","WEBP",quality=90,method=6)
