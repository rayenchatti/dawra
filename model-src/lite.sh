# bash lite.sh salami olive_ cheese tuna mechouia mlewi : light models, then compressed into public/models
timeout 590 "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b -P lite.py -- "$@" > build/lite_log.txt 2>&1; grep -E "rror|CHECK|line [0-9]+" build/lite_log.txt | grep -v HIP
cd ../../..; S="own work, made in Blender from code (projects/mleoui/model-src)"; L=projects/mleoui/model-src/build/lite
m(){ npm run -s model -- $L/$1.glb --project mleoui --name $2 --source "$S" --licence "own work" --texture $3 --normal-quality ${4:-60} --max-triangles 30000 2>&1 | grep -E "KB|rror|limit"; }
m salami salami 512; m olive olive 256; m cheese cheese 512; m tuna tuna 512; m mechouia mechouia 1024; m mlewi mlewi 2048 45
m fries fries 512; m harissa harissa 512; m omelette omelette 1536 60; m escalope escalope 1536 60; m onion onion 512
python - <<'P'
from PIL import Image
D='projects/mleoui/model-src/build/lite/'; n=['salami','olive','tuna','mechouia','filling','bread','fries','harissa','omelette','escalope','onion']; o=Image.new('RGB',(3300,900))
for i,x in enumerate(n):
    for j,k in enumerate(['color','normal','orm']): o.paste(Image.open(f'{D}{x}_{k}.png').convert('RGB').resize((298,298)),(i*300,j*300))
o.save(D+'sheet.jpg')
P
