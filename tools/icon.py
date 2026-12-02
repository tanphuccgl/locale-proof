from pathlib import Path
from PIL import Image,ImageDraw
r=Path(__file__).resolve().parent.parent;(r/'assets').mkdir(exist_ok=True)
im=Image.new('RGB',(256,256),'#172554');d=ImageDraw.Draw(im)
d.rounded_rectangle((26,22,230,234),radius=36,fill='#EEF2FF')
d.rounded_rectangle((45,42,211,214),radius=24,fill='#312E81')
d.line((73,88,106,121,73,154),fill='#C7D2FE',width=14,joint='curve')
d.line((182,88,149,121,182,154),fill='#C7D2FE',width=14,joint='curve')
d.ellipse((108,96,148,136),fill='#FBBF24')
d.line((128,136,128,171),fill='#FBBF24',width=10)
im.save(r/'assets/icon.png',optimize=True)
