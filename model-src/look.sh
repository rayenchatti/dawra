B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
timeout 400 "$B" -b -P build.py -- build > build/log.txt 2>&1; grep -E "CHECK.*(wrong|triangles)|rror:" build/log.txt
timeout 200 "$B" -b -P render.py -- build/mleoui.glb build > build/render.txt 2>&1; grep -E "rror" build/render.txt
python -c "
from PIL import Image
a,b,c=[Image.open('build/'+n+'.png').convert('RGB') for n in('side','end','pair')]
o=Image.new('RGB',(1800,1340));o.paste(a,(0,0));o.paste(b,(0,640));o.paste(c,(1000,0));o.save('build/look.png')"
