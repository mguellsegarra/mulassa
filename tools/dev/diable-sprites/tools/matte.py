import numpy as np, cv2, sys
from scipy import ndimage as ndi
W=sys.argv[1]
im=cv2.imread(W+'/sheet4x.png')   # BGR 6400x3200
H,Wd=im.shape[:2]
lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32)
bg=np.median(lab[3000:3150,3000:3150].reshape(-1,3),axis=0) if False else np.median(lab[40:200,2500:2700].reshape(-1,3),axis=0)
d=np.linalg.norm(lab-bg,axis=2)
print('bg lab',bg)
# background = connected region (from the sheet's border) of low colour distance
bgmask=d<30
lbl,n=ndi.label(bgmask)
edge=set(np.unique(np.r_[lbl[0],lbl[-1],lbl[:,0],lbl[:,-1]]))-{0}
bgm=np.isin(lbl,list(edge))|(d<9)   # also the pockets the floor line closes off (between the legs)
fg=~bgm
fg=ndi.binary_opening(fg,iterations=2)
cv2.imwrite(W+'/fg.png',(fg*255).astype(np.uint8))
# crops: x ranges in 1x coords
views={'front':(228,512,0,525),'q34':(510,790,0,525),'side':(780,1035,0,525),'back':(1050,1325,0,525)}
for k,(x0,x1,y0,y1) in views.items():
    c=im[y0*4:y1*4,x0*4:x1*4].copy()
    m=fg[y0*4:y1*4,x0*4:x1*4]
    c[~m]=(255,0,255)
    cv2.imwrite(f'{W}/crop_{k}.png',c)
