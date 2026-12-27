#!/usr/bin/env python3
"""Produce a minimal ODbL-licensed map snapshot from an OSM XML file."""
import argparse
import datetime
import gzip
import json
import xml.etree.ElementTree as ET

def convert(source, dest):
    root=ET.parse(source).getroot()
    nodes={n.get('id'):(round(float(n.get('lat')),6),round(float(n.get('lon')),6)) for n in root.findall('node')}
    exclude={'footway','path','steps','cycleway','pedestrian','bridleway','construction','proposed','track','platform','corridor'}
    elements=[]
    for w in root.findall('way'):
        t={x.get('k'):x.get('v') for x in w.findall('tag')}
        kind='road' if t.get('highway') and t['highway'] not in exclude else 'building' if 'building' in t else 'water' if t.get('natural')=='water' else 'coast' if t.get('natural')=='coastline' else None
        if not kind: continue
        refs=[n.get('ref') for n in w.findall('nd')]
        if not all(r in nodes for r in refs): continue
        pts=[nodes[r] for r in refs]
        if len(pts)<2 or (kind in {'building','water'} and (len(pts)<4 or pts[0]!=pts[-1])):continue
        keys=['highway','width','name','building','height','building:levels','building:colour','natural']
        tags={k:t[k] for k in keys if k in t}
        elements.append({'type':'way','id':int(w.get('id')),'tags':tags,'geometry':[{'lat':a,'lon':b} for a,b in pts]})
    b=root.find('bounds')
    bounds=[float(b.get(k)) for k in ['minlat','minlon','maxlat','maxlon']] if b is not None else None
    out={'source':'OpenStreetMap contributors, ODbL 1.0','bbox':bounds,'retrieved':str(datetime.date.today()),'elements':elements}
    data=json.dumps(out,ensure_ascii=False,separators=(',',':')).encode()
    with open(dest,'wb') as f:f.write(gzip.compress(data,compresslevel=9,mtime=0))
    print(f'Wrote {len(elements)} ways to {dest}')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('input_xml');p.add_argument('output_gzip');args=p.parse_args();convert(args.input_xml,args.output_gzip)
