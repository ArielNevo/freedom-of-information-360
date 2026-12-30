"""The searchable text of the ministry's answers: data/raw/answers_moj/pages.json -> data/gold/moj.json + moj_text.json

What goes in: the words of the published file, after the names and contact details of private people are taken out.
What each file says about itself: is it the answer letter or an attachment, how many pages, which sections of the
Freedom of Information Law it mentions. The sections are found by a rule, and a mention is not always a refusal.
"""
import collections
import json
import re
import sys

from common import GOLD, RAW, REF, load, save
from fetch_answers import file_id
from privacy import GONE, NAME_GONE, ORG_WORD, scrub

GROUNDS = load(REF / "grounds.json")
LAW = re.compile(r"חו?ק ?חופש ?ה?מידע")
LETTER = re.compile(r"הנדון|בקשתך|פנייתך|פניתך|בקשתכם|פנייתכם|שבסימוכין")
OTHER_LAW = r"(?:העונשין|הגנת הפרטיות|סדר הדין|המקרקעין|לשכת עורכי|המשטרה|השיפוט|מרשם|הנוער|המאבק|איסור|הגנה|החברות|העמותות|יסוד|שירות|הירושה|הכשרות|המרשם|הארכיונים|בתי|בית)"
SECTION = re.compile(r"(?<![\d(])(8 ?\([1-5]\)|9 ?\(א\) ?\([1-4]\)|9 ?\(ב\) ?\((?:10|[1-9])\)|14(?: ?\([א-ד]\))?(?: ?\(\d{1,2}\))?|20)(?![\d(])")
CASE = r"[א-ת][א-ת\"'-]*"
PARTY = re.compile(rf"((?:מדינת ישראל|מד\"י|מ\"י),? (?:נ'|נגד|נ\.)) (?!אגד|קווים|נתיב אקספרס)(?:{CASE}[ ,]*){{1,4}}(?=$|[\d.;:)\]\n]|ת\"|תפ\"|ע\"|פ\"|ב\"|מ\"|\s)")
PARTY_FIRST = re.compile(rf"(?:{CASE} ){{1,4}}((?:נ'|נגד|נ\.) (?:מדינת ישראל|מד\"י|מ\"י|היועץ המשפטי))")
# the name of an accused person right after the number of a criminal case, also when the number ends a line
CRIME = r"(?:ת\"?פ|תפ\"ח|ע\"פ|עפ\"[אג]|מ\"ת|ב\"ש|בש\"פ|רע\"פ|דנ\"פ|תפ\"ע|פ\"ל|ע\"ח|עמ\"ת|תת\"ע|פל\"א|ת\"ד)"
NOT_ACCUSED = r"(?!(?:הוגש\S*|מדינת|מד\"י|מ\"י|פלוני\S*|הנני|תיק|תפ\S*|ת\"פ|פמ\S*|בכך|היועץ|פלילי|פשעים|כן|לא|נגד|נ'|בעניין|בגין|בית|ביום|אשר|מרבית|על|של|וכן|[א-ת]{1,2})(?![א-ת\"']))"
ACCUSED = re.compile(rf"({CRIME}\W{{0,4}}\d{{1,6}}[-/]\d{{1,2}}(?:[-/]\d{{2,4}})?[ \n]*[-–:]?[ \n]*){NOT_ACCUSED}{CASE}(?: (?:אל|אבו|בן|דב|{NOT_ACCUSED}{CASE})){{0,4}}")
EXTRADITED = re.compile(rf"{CASE} {CASE}(?=: ?(?:הוסגר|ההסגרה התבקשה))")
# phones in forms that the shared rule does not know: 05dd-dddddd, spaces around the dash, and the area code printed last
PHONES = re.compile(r"(?<!\d)(?:05\d{2} ?- ?\d{6}|0(?:[23489]|[57]\d) ?- ?\d{7}|\d{7} ?- ?0(?:[23489]|[57]\d))(?!\d)")
END = re.compile(r"^(?:הנדון|שלום רב|א\.? ?נ\.?,?|א\.? ?ג\.? ?נ|ג\.? ?א\.? ?נ|\(?סימוכין|בפניי?תך|במענה|בהמשך)")


# common first names. Not to find every person, only to tell a list of people (suppliers, participants, meetings) from a text
FIRST = ("אברהם יצחק יעקב משה דוד יוסף שלמה אהרון אליהו חיים מאיר שמואל דניאל מיכאל יונתן אורי עומר איתי גיא רון אלון אייל עמית ליאור אסף ארז רועי תומר נועם יובל אבי יוסי שרה רחל לאה רבקה מרים אסתר חנה "
         "רונית אורית מיכל יעל נועה שירה תמר ענת דנה הילה ליאת קרן אפרת גלית איריס סיגל מאיה עדי שרון אורלי דורית ורד רינה יהודית מוחמד אחמד מחמוד עלי חסן איברהים מוסטפא פאטמה סרגיי אלכסנדר ולדימיר נטליה אירנה "
         "בוריס יגאל צבי זאב אריאל אלעד אוהד גלעד עידו נדב נמרוד עופר אמיר רפי שמעון יהודה בנימין ראובן").split()
PERSON = re.compile(rf"(?<![א-ת])(?:{'|'.join(FIRST)}) [א-ת][א-ת'-]{{2,}}(?![א-ת])")


def list_of_people(t):
    """an attachment that is mostly names. Searching in it would be a search for people, so its text stays out and only the link remains"""
    n = len(set(PERSON.findall(t)))
    per = n / max(1, len(t) / 1000)
    return n >= 20 and per >= .9 or n >= 8 and per >= 5


def addressee(lines):
    """the block after "לכבוד" names the person who asked. It goes, whatever is written in it."""
    out, i = [], 0
    while i < len(lines):
        m = re.match(r"^(.{0,40}?)לכבוד\b[\s,:]*(.*)$", lines[i])
        if not m: out.append(lines[i]); i += 1; continue
        if m[1].strip(): out.append(m[1].strip())
        rest, n = m[2], 0
        k = re.search(r"הנדון|שלום רב", rest)
        if k: out.append(rest[k.start():]); i += 1; continue
        i += 1
        while i < len(lines) and n < 7 and not END.match(lines[i]): i, n = i + 1, n + 1
        if n == 7: i -= 7                                      # no end in sight: only the first line goes
    return out


FLIPPED = re.compile(r"(?:^|[\s\d])\)(?=[א-ת\d\"])|(?<=[א-ת\d\"])\((?=$|[\s.,;:])", re.M)
STRAIGHT = re.compile(r"(?:^|[\s\d])\((?=[א-ת\d\"])|(?<=[א-ת\d\"])\)(?=$|[\s.,;:])", re.M)


def brackets(page):
    """some files hold the brackets mirrored, )like this(. Decided for each page by what most of its brackets look like, then for each line"""
    n = len(FLIPPED.findall(page)) - len(STRAIGHT.findall(page))
    out = []
    for t in page.split("\n"):
        k = len(FLIPPED.findall(t)) - len(STRAIGHT.findall(t))
        out.append(t.translate({40: 41, 41: 40}) if k > 0 or k == 0 and n > 0 else t)
    return "\n".join(out)


def private(page):
    lines = addressee(re.sub(r"(?<=[א-ת ])©|©(?=[א-ת])", "נ", page.replace("ª", "נ")).split("\n"))   # two broken font maps, both of the letter נ
    out = []
    for t in lines:
        t = PARTY.sub(rf"\1 {NAME_GONE} ", t)
        t = PARTY_FIRST.sub(lambda m: m[0] if ORG_WORD.search(m[0]) else f"{NAME_GONE} {m[1]}", t)   # an association or a company is not a private person
        t = PHONES.sub(GONE, scrub(t))
        t = re.sub(r"\S*@\S*", GONE, t)                         # an address that was printed backwards
        t = re.sub(r"\] ([,.:;)])", r"]\1", t)
        t = re.sub(r"(?<![\d/.-])\d{1,2}\d{7}-\d(?!\d)|(?<![\d/.-])\d{8}-\d(?!\d)", GONE, t)
        if re.search(r"[א-תA-Za-z\d]", t): out.append(t)
    t = ACCUSED.sub(rf"\1{NAME_GONE}", "\n".join(out))
    return EXTRADITED.sub(NAME_GONE, t)


def sections(t):
    """sections of the Freedom of Information Law only. 14 and 20 exist in many laws, so they need the name of the law next to them"""
    out = []
    for m in SECTION.finditer(t):
        before, after = t[max(0, m.start() - 70):m.start()], t[m.end():m.end() + 75]
        if not re.search(r"סעי(?:ף|פים|פי|פיו)|ס'", before): continue
        law = re.search(r"(?:ל|ב|ה)?חוק[- ]?(\S+(?: \S+)?)?", after)
        if law and re.match(OTHER_LAW, law[1] or ""): continue
        s = m[1].replace(" ", "")
        # "section 14(א)(8) of the law." - the letter defined "the law" at its start, so a bare "לחוק" with nothing after it counts too
        if s.startswith("14") and not (LAW.search(after[:45]) or re.match(r" ?לחוק ?[.,;:\n)]", after)): continue
        if s == "20" and not re.match(r",? ?(?:ל|ש?ב)?חו?ק ?חופש ?ה?מידע", after): continue
        s = "14" if s.startswith("14") else s
        if s in GROUNDS and s not in out: out.append(s)
    return out


def main():
    src = RAW / "answers_moj/pages.json"
    if not src.exists() and (GOLD / "moj_text.json").exists(): return print("נשאר הטקסט הקיים של תשובות משרד המשפטים")
    X = load(src)
    C = load(RAW / "collectors/govil_collectors.json")
    info = {k for k, v in C["maps"]["answers"]["Info"].items() if v.strip() == "תשובה"}
    D = {r["u"]: r.get("t", "") for r in C["answers"]}
    files, texts, state, unread, people = [], {}, collections.Counter(), 0, []
    for r in C["answers"]:
        if "63" not in map(str, r.get("o", [])) or not info & set(map(str, r.get("i", []))): continue
        seen = set()
        for i, f in enumerate(r.get("f", [])):
            if f[0] in seen: continue
            seen.add(f[0])
            x = X.get(file_id(r["u"], f[0])) if f[2].lower() == "pdf" else None
            s = "other" if f[2].lower() != "pdf" else x["s"] if x else "missing"
            state[s] += 1
            row = dict(u=r["u"], i=i, s={"text": "t", "scan": "s", "other": "o"}.get(s, "x"))
            if s in ("text", "scan"): row["n"] = x["n"]
            if s == "text":
                x["p"] = [brackets(p) for p in x["p"]]
                pages = [private(p) for p in x["p"]]
                t = "\n".join(pages)
                # x["p"] and not the cleaned text: the opening lines are what tells a letter from an attachment
                head = "\n".join(x["p"])[:2500]
                row["l"] = 1 if LAW.search(head) and LETTER.search(head) else 0
                if not row["l"] and list_of_people(t): row["s"] = "p"; row.pop("l"); people.append(D[r["u"]]); row["n"] = x["n"]; files.append(row); continue
                if x.get("scan"): row["w"] = x["scan"]; unread += x["scan"]
                g = sections(t) if row["l"] else []
                if g: row["g"] = g
                texts[f"{r['u']}#{i}"] = "\f".join(pages)
            files.append(row)
    save(GOLD / "moj.json", dict(files=files))
    save(GOLD / "moj_text.json", texts)
    print("lists of people left out", len(people), sorted(set(people)))
    print(dict(state), "letters", sum(f.get("l", 0) for f in files), "with a section", sum("g" in f for f in files), "characters", sum(map(len, texts.values())), "unread pages inside read files", unread)
    print(collections.Counter(g for f in files for g in f.get("g", [])).most_common())


if __name__ == "__main__": sys.exit(main())
