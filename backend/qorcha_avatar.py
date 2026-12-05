"""Render the Qorça brand mark to a static 640px JPEG on stdout.
No network, credentials or filesystem writes. The Bot API accepts JPEG uploads.
"""
import io
import sys
from PIL import Image, ImageDraw

def render_avatar():
    scale=20
    image=Image.new("RGB",(96*scale,96*scale))
    draw=ImageDraw.Draw(image)
    for y in range(image.height):
        t=y/(image.height-1)
        draw.line((0,y,image.width,y),fill=tuple(round(a+(b-a)*t) for a,b in zip((36,90,80),(16,44,40))))
    def box(x0,y0,x1,y1):
        return tuple(round(v*scale) for v in (x0,y0,x1,y1))
    def ellipse(x0,y0,x1,y1,color):
        draw.ellipse(box(x0,y0,x1,y1),fill=color)
    def circle(x,y,r,color):
        ellipse(x-r,y-r,x+r,y+r,color)
    def polygon(points,color):
        draw.polygon([(round(x*scale),round(y*scale)) for x,y in points],fill=color)
    def line(points,color,width=2):
        draw.line([(round(x*scale),round(y*scale)) for x,y in points],fill=color,width=round(width*scale),joint="curve")
    draw.rounded_rectangle(box(4,4,92,92),radius=20*scale,outline="#a7a16b",width=scale)
    for x,y in ((16,24),(77,47),(17,68)):
        line([(x-4,y),(x+4,y)],"#dcefe9")
        line([(x,y-4),(x,y+4)],"#dcefe9")
    polygon([(73,12),(75,16),(79,18),(75,20),(73,24),(71,20),(67,18),(71,16)],"#f4d58e")
    ellipse(23,74,73,84,"#12362e")
    circle(48,64,23,"#dcefea")
    circle(48,37,19,"#fffdf5")
    ellipse(30,10,66,35,"#d8574b")
    draw.rounded_rectangle(box(26,26,70,33),radius=3*scale,fill="#f7f4df")
    circle(48,9,5,"#f7f4df")
    for x in (41,55):circle(x,39,2.7,"#173e36")
    polygon([(47,42),(60,45),(47,49)],"#f1a64c")
    draw.arc(box(38,44,58,54),start=12,end=168,fill="#527570",width=2*scale)
    for x in (35,61):circle(x,46,3,"#efb1a6")
    draw.rounded_rectangle(box(30,53,66,62),radius=4*scale,fill="#d8574b")
    polygon([(58,59),(67,56),(74,73),(65,77)],"#d8574b")
    for y in (69,78):circle(48,y,3,"#cfa86b")
    return image.resize((640,640),Image.Resampling.LANCZOS)

def jpeg_bytes():
    buffer=io.BytesIO()
    render_avatar().save(buffer,"JPEG",quality=92,optimize=True)
    return buffer.getvalue()

if __name__=="__main__":
    sys.stdout.buffer.write(jpeg_bytes())
