"""Deterministic original illustrated conifers, transparent WebP, 420:388 canvas."""
from pathlib import Path
from PIL import Image, ImageDraw
import math, random

W,H=840,776

def tree_art(theme):
    rng=random.Random(4702 if theme=="newyear" else 7319)
    im=Image.new("RGBA",(W,H))
    d=ImageDraw.Draw(im)
    winter=theme=="newyear"
    # A slender silver spruce on snow, or a broad balsam fir in a crimson planter.
    if winter:
        d.ellipse((137,679,703,744),fill=(143,178,192,110))
        d.ellipse((151,670,689,729),fill=(227,242,249,255))
        d.ellipse((207,678,641,707),fill=(249,253,255,255))
    else:
        d.ellipse((171,708,669,746),fill=(27,23,21,65))
        d.rounded_rectangle((336,650,504,735),radius=22,fill="#742b34",outline="#c28a60",width=4)
        d.rounded_rectangle((323,638,517,675),radius=10,fill="#a44142",outline="#e6ba81",width=3)
        d.rectangle((410,675,430,731),fill="#d7a15a")
        d.line((340,696,500,696),fill="#d7a15a",width=5)
    d.rounded_rectangle((405,133,435,688),radius=11,fill="#654735" if winter else "#775338")
    colors=([(32,68,78),(42,94,103),(69,129,137),(106,164,170),(155,194,200)]
            if winter else [(18,60,40),(24,88,48),(44,117,59),(82,145,64),(132,175,82)])
    # Branches have differently sized tiers, irregular tips and needle sprays.
    levels=([(.82,.38),(.70,.32),(.58,.26),(.46,.20),(.34,.14),(.23,.085),(.13,.04)]
            if winter else [(.81,.43),(.69,.39),(.57,.33),(.45,.26),(.33,.18),(.22,.11),(.12,.045)])
    for y_fraction,width_fraction in levels:
        y=int(y_fraction*H); radius=int(width_fraction*W)
        for side in (-1,1):
            for j in range(6):
                frac=.38+j*.12
                reach=radius*frac*rng.uniform(.89,1.05)
                start=(W//2+side*rng.uniform(-14,14),y-68-j*3)
                end=(W//2+side*reach,y+rng.uniform(-8,26))
                dx=end[0]-start[0];dy=end[1]-start[1]
                d.line([start,end],fill=colors[0],width=15)
                for k in range(48):
                    t=rng.uniform(.06,1)
                    px=start[0]+dx*t;py=start[1]+dy*t
                    length=rng.uniform(13,47)*(1-.42*t)
                    angle=math.atan2(dy,dx)+rng.choice([-1,1])*rng.uniform(.44,1.55)
                    ex=px+math.cos(angle)*length;ey=py+math.sin(angle)*length
                    d.line((px,py,ex,ey),fill=colors[rng.randrange(len(colors))],width=rng.randint(2,5))
                if winter:
                    # Broken snow caps follow branches without looking like ornaments.
                    for k in range(12):
                        t=.12+k*.071;px=start[0]+dx*t;py=start[1]+dy*t-7
                        r=rng.uniform(5,13)*(1-.2*t)
                        d.ellipse((px-r,py-r*.65,px+r,py+r*.4),fill=rng.choice(["#d6e8ef","#e9f4f8","#f8fcfd"]))
        # Front-facing sprays hide the trunk.
        for j in range(130):
            x=W/2+rng.uniform(-radius*.40,radius*.40)
            yy=y+rng.uniform(-55,17)
            length=rng.uniform(12,38)
            d.line((x,yy,x+rng.uniform(-.6,.6)*length,yy+length),fill=colors[rng.randrange(1,len(colors))],width=rng.randint(2,5))
    # Needle leader at the top, no pre-added hanging ornaments.
    for j in range(50):
        yy=37+j*1.7
        length=7+j*.55
        side=(-1 if j%2 else 1)
        d.line((420,yy,420+side*length,yy+length*.65),fill=colors[j%len(colors)],width=3)
    return im.resize((420,388),Image.Resampling.LANCZOS)

if __name__=="__main__":
    here=Path(__file__).parent
    for theme in ("newyear","gifts"):
        tree_art(theme).save(here/f"tree-{theme}.webp","WEBP",quality=86,method=6)
