"""Re-render Chromium A4 evidence and validate content, including long card reading order."""
import json, re, subprocess
from pathlib import Path
import pymupdf as pdf
from PIL import Image,ImageOps,ImageDraw
root=Path("docs/acceptance/evidence")
build=json.loads(Path("dist/version.json").read_text())["version"]
out=root/"print-rendered"
out.mkdir(exist_ok=True)
files=sorted((root/"e2e/chromium").glob("*.pdf"))+[root/"launch/T31-multipage-child.pdf",root/"launch/T43-legacy-support.pdf"]
assert len(files)==8
meta=[]
texts={}
indexes=[]
pages=[]
for f in files:
    info=subprocess.run(["pdfinfo",str(f)],check=True,capture_output=True).stdout.decode(errors="replace")
    assert "A4" in info, f
    with pdf.open(f) as doc:
        meta.append(dict(Name=f.stem,Source=f.relative_to(root).as_posix(),Pages=len(doc),Size=re.search(r'Page size:\s+([^\r\n]+)',info)[1]))
        texts[f.stem]=''
        subprocess.run(["pdftoppm","-r","96","-png",str(f),str(out/f.stem)],check=True)
        for i,p in enumerate(doc,1):
            assert abs(p.rect.width-595)<2 and abs(p.rect.height-842)<2
            text=re.sub(r'\s+','',p.get_text())
            assert text and 'PRIVATE_' not in text and 'SYNTHETIC_HISTORY' not in text
            if f.stem=='T31-multipage-child':
                indexes.append([int(v) for v in re.findall(r'第(\d+)步验证',text)])
            texts[f.stem]+=text
            pages.append((f.stem,i))
assert [n for page in indexes for n in page]==list(range(1,25))
assert len(indexes)>1
recipient=texts["T30-allowlisted-recipient"]
assert "去东侧活动室" in recipient and "回应提示" not in recipient
corrected=texts["T31-a4-short-duplex"]
assert all(w in corrected for w in ["下午","阿姨","看绘本","不是这个"])
assert not any(w in corrected for w in ["外婆","上午","折纸"])
overview=Image.new('RGB',(4*290,433*((len(pages)+3)//4)),'#e1dfd4')
for i,(name,n) in enumerate(pages):
    file=out/(name+"-"+str(n)+".png")
    with Image.open(file) as im:
        thumb=ImageOps.contain(im,(280,400))
        x,y=i%4*290+5,i//4*433+5
        overview.paste(thumb,(x,y))
        ImageDraw.Draw(overview).text((x,y+403),name+" "+str(n),fill="#183427")
overview.save(out/"overview.png")
def save(name,data):
    (out/name).write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
save("metadata.json",meta)
save("content-check.json",dict(allowedRecipientOnly=True,correctedCardPrint=True,multipageSteps=indexes,pdfCount=len(files),build=build))
print(build,len(files),"PDFs",len(pages),"pages",indexes)
