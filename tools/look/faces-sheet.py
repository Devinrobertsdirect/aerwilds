import sys,os; from PIL import Image,ImageDraw
D='.look/'; C=['sword','axe','chain','magic','fangs','fist','spear','bow']; tag=sys.argv[1]; L=sys.argv[2].split(','); cols=int(sys.argv[3]) if len(sys.argv)>3 else 2; o=Image.new('RGB',(cols*960,320*((len(L)+cols-1)//cols)))
for i,s in enumerate(L):
    st,g=map(int,s.split('.')); n=C[st]+('-f' if g else '-m'); x=i%cols*960; y=i//cols*320
    p=Image.open(f'art/cast/{n}.png').convert('RGB'); q=p.width/1024; o.paste(p.crop((int(410*q),int(45*q),int(630*q),int(265*q))).resize((318,320)),(x,y))
    for k in (0,1):
        f=f'{D}{tag}-{s}-{k}.jpg'
        if os.path.exists(f): a=Image.open(f); w,h=a.size; r=h//2; o.paste(a.crop((w//2-r,0,w//2+r,h)).resize((318,320)),(x+320+k*320,y))
    ImageDraw.Draw(o).text((x+5,y+5),n,fill='red')
o.save(D+tag+'-sheet.jpg',quality=90)
