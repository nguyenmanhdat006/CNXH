"""Sinh web/data.js từ data/*.json. Chạy lại mỗi khi sửa câu hỏi hoặc đáp án."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

# Câu đã sửa nhưng giáo trình 2019 không nói tới
UNSURE = {"301", "425", "427", "497"}
# Căn cứ trong giáo trình 2019 (số trang in)
PAGES = {"42": "15", "43": "12", "44": "14", "45": "8-9", "278": "69", "356": "92", "391": "109", "465": "108"}
# Đề gốc mất phần cuối và không suy ra được
LOST = set()
NOTES = {"553": "Đáp án theo Luật 2007. Luật mới (2022) có hiệu lực từ 1/7/2023.",
         "519": "Đề gốc có hai lựa chọn trùng nhau (A và D).",
         "413": "Giáo trình tr.115 nói tôn giáo đã có từ công xã nguyên thủy nên đáp án B của đề gốc sai. Đáp án D là suy luận vì giáo trình không nói rõ.",
         "492": "Đề theo Tổng điều tra 2019 (14,7%). Giáo trình tr.110 dùng số cũ (14,3%).",
         "493": "Đề theo Tổng điều tra 2019 (85,3%). Giáo trình tr.110 dùng số cũ (85,7%).",
         "46": "Giáo trình không nói ai sáng lập Quốc tế III; đáp án theo lịch sử (Lênin sáng lập Quốc tế Cộng sản, 1919)."}


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


questions = load("questions.json")
chapters = load("chapters.json")
stems = load("sua_de_bai.json")       # đề bài đã sửa hoặc bổ sung
options = load("sua_lua_chon.json")   # lựa chọn bị cụt đã bổ sung
# Giải thích theo giáo trình: data/giai_thich/c*.json, mỗi câu [trang, lời giải]
explain = {}
for f in sorted((DATA / "giai_thich").glob("c*.json")):
    explain.update({k: v for k, v in load(f"giai_thich/{f.name}").items() if not k.startswith("_")})
missing = [q["id"] for q in questions if q["id"] not in explain]
assert not missing, f"Thiếu giải thích: {missing}"

# Chương 6 của giáo trình ghép dân tộc (380-409, 440-497) và tôn giáo (410-439); web tách thành 6A và 6B
def chapter_key(q):
    if q["chapter"] != 6:
        return str(q["chapter"])
    return "6B" if 410 <= int(q["id"].rstrip("b")) <= 439 else "6A"


web_chapters = []
for ch in chapters:
    if ch["chapter"] == 6:
        web_chapters += [{"chapter": "6A", "title": "Vấn đề dân tộc"}, {"chapter": "6B", "title": "Vấn đề tôn giáo"}]
    else:
        web_chapters.append({"chapter": str(ch["chapter"]), "title": ch["title"]})

import re

# Sửa lỗi chép đề (mất dấu) theo cả từ, giữ chữ hoa ở đầu
SPELL = [(re.compile(r"(?<!\w)" + re.escape(w) + r"(?!\w)", re.I), r) for w, r in load("sua_chinh_ta.json")["cap"]]


def spell(text):
    for rx, right in SPELL:
        text = rx.sub(lambda m: right[0].upper() + right[1:] if m.group(0)[0].isupper() else right, text)
    return text


out = []
for q in questions:
    i = q["id"]
    item = {"id": i, "c": chapter_key(q), "q": q["question"], "o": dict(q["options"]), "a": q["answer"]}
    assert item["a"] in item["o"], f"Câu {i}: đáp án không hợp lệ (đã chạy ap_dung_sua.py chưa?)"
    if "original_answer" in q:
        item["orig"] = q["original_answer"]
    if i in UNSURE:
        item["unsure"] = True
    if i in PAGES:
        item["page"] = PAGES[i]
    if i in stems:
        item["oq"] = q["question"]          # đề gốc, để hiển thị đối chiếu
        item["q"] = stems[i]["q"]
        item["fix"] = stems[i]["kind"]      # typo: chỉ sửa chữ; guess: bổ sung phần bị mất
        item["fixwhy"] = stems[i]["why"]
    if i in options:
        item["o"].update(options[i])
    item["q"] = spell(item["q"])
    item["o"] = {k: spell(v) for k, v in item["o"].items()}
    item["ex"] = explain[i]
    if i in LOST:
        item["lost"] = True
    if i in NOTES:
        item["note"] = NOTES[i]
    out.append(item)

payload = json.dumps({"chapters": web_chapters, "questions": out}, ensure_ascii=False, separators=(",", ":"))
(ROOT / "web").mkdir(exist_ok=True)
(ROOT / "web" / "data.js").write_text(f"window.CNXH={payload};\n", encoding="utf-8")
print("web/data.js:", len(out), "câu,", len(web_chapters), "chương,", len(stems), "đề đã sửa")
