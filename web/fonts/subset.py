"""화면에 쓰는 글자만 담아 글꼴 파일을 다시 만든다. 글이나 자료가 바뀌어 build.py가 빠진 글자를 알릴 때만 돌린다.

  pip install fonttools brotli
  python3 build.py && python3 web/fonts/subset.py <Pretendard-Regular.otf> <Pretendard-Medium.otf> <Geist-Variable.woff2>

원본: Pretendard 1.3.9 (github.com/orioncactus/pretendard), Geist 1.3.1 (github.com/vercel/geist-font). 둘 다 SIL OFL 1.1.
Pretendard는 이름이 예약돼 있어(Reserved Font Name) 고친 글꼴에는 다른 이름(Ghost Guests Sans)을 붙인다.
"""
import pathlib, re, sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent.parent
regular, medium, geist = sys.argv[1:4]

# 만든 화면과 스크립트가 써 넣는 글에 나오는 글자, 그리고 숫자와 로마자
# 스크립트의 주석은 화면에 나오지 않으니 뺀다. 주석만 고쳐도 글꼴 파일이 바뀌던 것을 막는다
text = "".join(p.read_text() for p in (ROOT / "dist").rglob("*.html")) + "".join(re.sub(r"(^|\s)//.*", "", p.read_text(), flags=re.M) for p in (ROOT / "web").glob("*.js"))
hangul = "".join(sorted({c for c in text if ord(c) > 126 and not c.isspace()}))
ascii_ = "".join(chr(c) for c in range(32, 127))


def make(source, target, chars, rename=None, weights=None):
    font = TTFont(source)
    options = subset.Options(layout_features=["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum"], name_IDs=[0, 1, 2, 3, 4, 6, 13, 14], notdef_outline=True)
    picker = subset.Subsetter(options)
    picker.populate(text=chars)
    picker.subset(font)
    if weights:  # 쓰는 굵기 범위만 남긴다
        font = instancer.instantiateVariableFont(font, {"wght": weights})
    if rename:
        for record in font["name"].names:
            if record.nameID in (1, 3, 4, 6):
                record.string = rename if record.nameID != 6 else rename.replace(" ", "")
    font.flavor = "woff2"
    font.save(HERE / target)
    print(target, (HERE / target).stat().st_size, "bytes")


make(regular, "ghost-guests-400.woff2", hangul + ascii_, rename="Ghost Guests Sans")
make(medium, "ghost-guests-500.woff2", hangul + ascii_, rename="Ghost Guests Sans Medium")
make(geist, "geist.woff2", ascii_, weights=(400, 600))
(HERE / "glyphs.txt").write_text(hangul)
print("glyphs.txt", len(hangul), "글자")
