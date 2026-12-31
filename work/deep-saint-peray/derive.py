import math,json
def hav(a,b):
    R=6371.0;la1,lo1=map(math.radians,a);la2,lo2=map(math.radians,b)
    d=math.sin((la2-la1)/2)**2+math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 2*R*math.asin(math.sqrt(d))
rom=[52.3,41.8,51.5,72.9,83.7,66.1,59,68.8,104.4,115.8,106,54.4]
lyo=[49.8,41.6,49.4,68.9,80.9,74.1,67.4,65.5,82.5,99.8,87.2,53.7]
centre=(44.93702,4.81765); romans=(45.05,4.9986)
out={"rain_year_romans":round(sum(rom),1),"rain_year_lyon":round(sum(lyo),1),
"romans_son":round(sum(rom[8:11]),1),"romans_son_share_pct":round(100*sum(rom[8:11])/sum(rom),1),
"km_romans_centre":round(hav(centre,romans),1),"bearing_note":"Romans is NE of the centre",
"relief_m":644-124}
print(json.dumps(out)); json.dump(out,open('derived.json','w'))
