"""Büyük USGS haritasını indirmeden küçültür: python3 evren/usgs-indir.py <ad.tif> <çıktı.npy> <en> <satır başına örnek>

Sıkıştırılmamış, satır satır yazılmış TIFF dosyasından yalnızca gereken satırları okur. Dosya adları veri/KAYNAKLAR.txt içinde.
"""
import struct
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np

ad,cik,W,k=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);H=W//2
U='https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/'+ad
def al(a,n):
    for d in range(6):
        try:
            r=urllib.request.Request(U,headers={'Range':f'bytes={a}-{a+n-1}'})
            b=urllib.request.urlopen(r,timeout=30).read()
            if len(b)==n:return b
        except Exception as e: h=e
    raise RuntimeError(h)
b=al(0,16);e='<' if b[:2]==b'II' else '>';big=struct.unpack(e+'H',b[2:4])[0]==43
T={1:'B',3:'H',4:'I',11:'f',12:'d',16:'Q',2:'s',5:'II',6:'b',8:'h',13:'I'}
off=struct.unpack(e+'Q',b[8:16])[0] if big else struct.unpack(e+'I',b[4:8])[0]
n=struct.unpack(e+('Q' if big else 'H'),al(off,8 if big else 2))[0];p=off+(8 if big else 2);es=20 if big else 12
d=al(p,n*es);t={}
for i in range(n):
    q=d[i*es:(i+1)*es];tg,ty=struct.unpack(e+'HH',q[:4]);c=struct.unpack(e+('Q' if big else 'I'),q[4:12 if big else 8])[0];v=q[12 if big else 8:]
    if ty not in T or ty==2 or ty==5: continue
    s=struct.calcsize(e+T[ty]);w=s*c
    if w>len(v): v=al(struct.unpack(e+('Q' if big else 'I'),v)[0],w) 
    t[tg]=struct.unpack(e+str(c)+T[ty],v[:w])
w,h=t[256][0],t[257][0];sp=t.get(277,(1,))[0];bit=t[258][0];sf=t.get(339,(1,))[0];cmp=t.get(259,(1,))[0];rps=t.get(278,(h,))[0];pl=t.get(284,(1,))[0]
print(ad,w,h,sp,bit,sf,'sık',cmp,'rps',rps,'pl',pl,'karo',t.get(322))
assert cmp==1 and 322 not in t
dt=np.dtype(e+{(8,1):'u1',(16,1):'u2',(16,2):'i2',(32,3):'f4'}[(bit,sf)]);B=bit//8
nb=sp if pl==1 else 1;rb=w*nb*B
S=w*np.arange(W+1)//W
def satir(y,bant):
    if pl==1: a=t[273][y//rps]+(y%rps)*rb
    else: a=t[273][bant*((h+rps-1)//rps)+y//rps]+(y%rps)*rb
    x=np.frombuffer(al(a,rb),dt).reshape(w,nb).astype('f4')
    x=np.where(x<-30000,np.nan,x) if sf!=1 else x
    x=np.nan_to_num(x)
    return np.add.reduceat(x,S[:-1],0)/np.diff(S)[:,None]
def is_(j):
    r=0
    for m in range(k):
        y=min(h-1,int((j+(m+.5)/k)*h/H))
        r=r+np.concatenate([satir(y,q) for q in range(1 if pl==1 else sp)],1)
    return r/k
with ThreadPoolExecutor(24) as ex: o=np.stack(list(ex.map(is_,range(H))))
np.save(cik,o.astype('f4'));print(cik,o.shape,o.min(),o.max())
