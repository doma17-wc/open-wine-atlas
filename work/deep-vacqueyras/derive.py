import json, math
src=json.load(open('/home/claude/rend/facts/deep-chateauneuf.json'))['monthly']
op=src['orange_precip_mm']; pp=src['paris_precip_mm']; tm=src['orange_tmean']
def km(a,b):
    R=6371; la1,lo1,la2,lo2=map(math.radians,[a[1],a[0],b[1],b[0]])
    h=math.sin((la2-la1)/2)**2+math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 2*R*math.asin(math.sqrt(h))
centre=(4.96989,44.12574); orange=(4.860833333333333,44.144444444444446)
d={
 "rain_year": round(sum(op),1),
 "son_rain": round(sum(op[8:11]),1),
 "son_share_pct": round(sum(op[8:11])/sum(op)*100,1),
 "paris_year": round(sum(pp),1),
 "aproct_tmean": round(sum(tm[3:10])/7,2),
 "km_orange_to_centre": round(km(centre,orange),1),
 "alt_ratio_gigondas": round(247/98,2),
}
print(json.dumps(d)); json.dump(d,open('derived.json','w'))
