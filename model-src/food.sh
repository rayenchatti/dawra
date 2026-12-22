# bash food.sh salami cheese ... : renders them and puts them under Rayen's photos
timeout 560 "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b -P food.py -- "$@" > build/food/log.txt 2>&1; grep -E "rror|DONE|line [0-9]+" build/food/log.txt | grep -v HIP
python - <<'P'
from PIL import Image;import os
R={'salami':'2.webp','cheese':'6.webp','mechouia':'3.webp','mlewi':'5.webp'}
R={k:v for k,v in R.items() if os.path.exists('build/food/'+k+'.png')}
o=Image.new('RGB',(520*len(R),960),'#141210')
for i,n in enumerate(R):
    for j,p in enumerate(['../private/rayen/'+R[n],'build/food/'+n+'.png']):
        a=Image.open(p).convert('RGB'); s=min(510/a.width,475/a.height); a=a.resize((round(a.width*s),round(a.height*s)),3); o.paste(a,(i*520+5,j*480+3))
o.save('build/food/compare.jpg',quality=92)
P
