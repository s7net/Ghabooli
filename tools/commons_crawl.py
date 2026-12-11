import json,sys,urllib.request,urllib.parse
UA={"User-Agent":"driving-app-research/0.1"}
import time
def api(**p):
    p.update(format="json")
    for i in range(6):
        try:
            time.sleep(1)
            return json.load(urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(p),headers=UA)))
        except urllib.error.HTTPError as e:
            if e.code!=429: raise
            time.sleep(10*(i+1))
    raise SystemExit("rate limited")
seen=set();files={}
def walk(cat,depth=0):
    if cat in seen or depth>3: return
    seen.add(cat);cont={}
    while True:
        d=api(action="query",list="categorymembers",cmtitle=cat,cmlimit=500,**cont)
        for m in d["query"]["categorymembers"]:
            if m["ns"]==14: walk(m["title"],depth+1)
            elif m["title"].lower().endswith(".svg"): files.setdefault(m["title"],cat)
        if "continue" not in d: break
        cont={"cmcontinue":d["continue"]["cmcontinue"]}
walk(sys.argv[1])
print(len(seen),"cats",len(files),"svgs",file=sys.stderr)
json.dump(files,open(sys.argv[2],"w"),ensure_ascii=False,indent=0)
