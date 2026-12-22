# bash mlewi.sh : rebuild only the mlewi, rebuild the page, photograph it beside the reference
bash lite.sh mlewi | grep -E "mlewi|rror|limit|line"
cd .. && npm run -s build 2>&1 | grep -iE " error"; cd "C:/Users/rayen/AppData/Local/Temp/claude/s/958102576246/scratchpad" && node food.mjs . mlewi coupe && python - <<'P'
from PIL import Image
R='C:/Users/rayen/web3d-studio/projects/mleoui/'; o=Image.new('RGB',(1600,1180))
def put(im,box,at,w):
    x=im.convert('RGB').crop(box); o.paste(x.resize((w,round(x.height*w/x.width)),3),at)
put(Image.open('f_mlewi.png'),(0,570,780,1130),(0,0),900); put(Image.open('f_coupe.png'),(0,560,780,1250),(900,0),700); put(Image.open(R+'private/rayen/5.webp'),(40,10,560,390),(0,650),700); put(Image.open(R+'model-src/build/lite/filling_color.png'),(0,0,1024,1024),(700,650),440); put(Image.open(R+'model-src/build/lite/bread_color.png'),(0,0,2048,2048),(1150,650),440)
o.save('m.jpg',quality=93)
P
