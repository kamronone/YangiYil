import io
from PIL import Image
from backend.qorcha_avatar import jpeg_bytes

def test_avatar_is_bounded_square_jpeg():
    data=jpeg_bytes()
    assert len(data)<1024*1024
    with Image.open(io.BytesIO(data)) as image:
        assert image.format=="JPEG" and image.size==(640,640) and image.mode=="RGB"
        image.verify()
