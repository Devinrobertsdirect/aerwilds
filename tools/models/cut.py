# python cut.py in.png out.png : lifts a painted figure off its flat grey background, holes included
import sys, cv2, numpy as np
im=cv2.imread(sys.argv[1]).astype(np.float32); h,w=im.shape[:2]; rim=np.r_[im[:20].reshape(-1,3),im[:,:20].reshape(-1,3),im[:,-20:].reshape(-1,3)]
# the backdrop may shade gently from edge to edge: fit a plane to it
yy,xx=np.mgrid[:h,:w]; m=np.zeros((h,w),bool); m[:20]=m[:,:20]=m[:,-20:]=1; A=np.c_[xx[m],yy[m],np.ones(m.sum())]; bg=np.stack([np.c_[xx.ravel(),yy.ravel(),np.ones(h*w)]@np.linalg.lstsq(A,im[m][:,k],rcond=None)[0] for k in range(3)],1).reshape(h,w,3)
d=np.abs(im-bg).max(2); flat=(d<14).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(flat,connectivity=4); tex=cv2.blur(np.abs(cv2.Laplacian(im.mean(2),cv2.CV_32F)),(5,5)); back=np.zeros((h,w),bool)
edge=set(np.unique(np.r_[l[0],l[-1],l[:,0],l[:,-1]]))-{0}
for i in range(1,n):
    if i in edge or st[i,4]>260 and np.median(d[l==i])<9 and np.median(tex[l==i])<2.6: back|=l==i
fig=(~back).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(fig); fig=(l==1+np.argmax(st[1:,4])).astype(np.uint8); a=cv2.erode(fig,np.ones((3,3),np.uint8)); a=cv2.GaussianBlur(a.astype(np.float32)*255,(3,3),0)
cv2.imwrite(sys.argv[2],np.dstack([im,a]).astype(np.uint8)); ys,xs=np.where(a>128); print(sys.argv[1].split('/')[-1],'box',xs.min(),ys.min(),xs.max(),ys.max())
