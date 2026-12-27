#!/usr/bin/env python3
"""Convert the local WGS84 GeoTIFF to the game's 10 m elevation grid.
Requires GDAL CLI, Pillow and NumPy; no web access is needed for conversion.
"""
import argparse
import gzip
import json
import math
import subprocess
import numpy as np
from PIL import Image

CENTER_LAT, CENTER_LON=63.112, 7.727
M=111319.49

def convert(src,out,retrieved):
    info=json.loads(subprocess.check_output(['gdalinfo','-json',src]))
    a=np.asarray(Image.open(src),dtype=float)
    if a.ndim != 2: raise ValueError('Expected one elevation band')
    x0,pix_x,rot_x,y0,rot_y,pix_y=info['geoTransform']
    if rot_x != 0 or rot_y != 0 or pix_x<=0 or pix_y>=0:
        raise ValueError('Expected a north-up unrotated WGS84 GeoTIFF')
    scale_x=M*math.cos(math.radians(CENTER_LAT))
    origin_x=(x0+pix_x/2-CENTER_LON)*scale_x
    origin_z=(CENTER_LAT-y0-pix_y/2)*M
    dx=pix_x*scale_x
    dz=-pix_y*M
    if not np.all(np.isfinite(a)) or np.min(a)<-100 or np.max(a)>1000:
        raise ValueError('Unexpected elevation range or nodata; inspect input')
    a=np.maximum(a,0)
    data={'source':'Kartverket, Nasjonal detaljert høydemodell DTM, WCS','license':'See data/README.md','retrieved':retrieved,'width':int(a.shape[1]),'height':int(a.shape[0]),'originX':round(origin_x,6),'originZ':round(origin_z,6),'stepX':round(dx,6),'stepZ':round(dz,6),'unit':'metre','values':np.round(a,2).ravel().tolist()}
    raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
    with open(out,'wb') as f:f.write(gzip.compress(raw,compresslevel=9,mtime=0))
    print(f"{a.shape[1]}x{a.shape[0]} samples at {dx:.3f} x {dz:.3f} m, range {a.min():.2f}–{a.max():.2f} m")

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source');p.add_argument('output');p.add_argument('--retrieved',required=True);args=p.parse_args();convert(args.source,args.output,args.retrieved)
