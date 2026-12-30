"""What may go into the public data. One place, so that a reviewer can read the whole policy in a minute.

1. The name of a petitioner is kept only when the source itself marks the petitioner as an association or a company,
   and the name does not look like a law firm. Any other name becomes empty.
2. For a petition by a private person the case number is dropped too, because the number leads to the name.
3. Free text: e-mail addresses, phone and identity numbers are replaced, and so is every part of a private petitioner's name.
4. Names of complainants and of information officers are never copied from the raw files.
"""
import re

from common import ROOT, clean

ORG_STATUS = ("עמותה", "חברה", "חל\"צ", "ארגון", "תאגיד", "מפלגה")
ORG_WORD = re.compile(
    r"עמות|התנועה|תנועת|האגודה|אגודת|ארגון|איגוד|הסתדרות|בע\"?'?מ|חל\"צ|לקידום|למען|לזכויות|לחופש|שקיפות|שקופית|תנו לחיות|הפורום|פורום ה|המרכז ה|מוקד ל|המוקד|לשכת|"
    r"עיתון|ערוץ|חדשות|גלובס|הארץ|ידיעות|כלכליסט|שומרים|העין השביעית|רופאים ל|רגבים|גישה|עתים|אדם טבע|קו לעובד|מגמה ירוקה|מקום -|במקום|בצלם|נאמני|ועד עובדי|ועד הורים|ועד מקומי|קיבוץ|מושב |"
    r"חברת |תאגיד|אוניברסיט|מכללת|הקליניקה|קליניקה|החברה ל|קואליצי|מכון |המכון|רשת |סיעת|מפלגת|ישראל חופשית|עיריית|מועצה|אגף|מדיניות הגירה|זכויות האזרח|נתיבות המשפט|איכות השלטון|העמותה|המשמר|לביא -|ניאמן|מהפכה|הצלחה")
LAW_FIRM = re.compile(r"עו\"ד|עורכת דין|עורך דין|ושות'?|משרד עורכי")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
PHONE = re.compile(r"(?<![\d/.-])(?:\+?972[- ]?|0)(?:[23489]|5\d|7\d)[- ]?\d{3}[- ]?\d{4}(?!\d)")
IDNUM = re.compile(r"(?:ת\.?\"?ז\.?|תעודת זהות|מספר זהות|מס' זהות|דרכון)\s*:?\s*(?:מס'?|מספר)?\s*\d{5,9}")
NINE = re.compile(r"(?<![\d/.-])[0-3]\d{8}(?![\d/-])")
GONE, NAME_GONE = "[הוסר]", "[שם הוסר]"
COMMON = set("כהן לוי שלום ישראל חיים דין טוב צדק אור ברק מזרחי אדם שחר טל גל נחל חן רז יום אל בן בת עם את של כל לא זה הר ים ואח ואחרים נגד אחרים פרטי מדינת".split())


def _org(n, status, known):
    n = n.strip(" .,-")
    if not n or LAW_FIRM.search(n) or re.match(r"^פואה", n): return None
    if n in known: return n
    if status and any(w in status for w in ORG_STATUS):
        return n if len(n.split()) > 1 or ORG_WORD.search(n) else None       # one bare word may be a surname typed in the wrong column
    if status: return None
    return n if ORG_WORD.search(n) else None


def org_name(name, status=None, known=()):
    """the name when it may be shown, otherwise None. In a list of petitioners only the organisations stay."""
    n, status = clean(name), clean(status) or None
    parts = [x for x in re.split(r"\s*\+\s*|\s+ו\s+|(?:^|\s)\d\.\s+", n) if x and x.strip(" .,-")]
    if len(parts) < 2: return canon(_org(n, status, known))
    keep = [canon(x) for x in (_org(x, None, known) for x in parts) if x]
    return " + ".join(keep) + (" ואחרים" if len(keep) < len(parts) else "") if keep else None


# one organisation, many spellings. Written by hand after reading the full list of names; a name that is not here stays as it was typed.
CANON = [(re.compile(a), b) for a, b in (
    (r"^עורכי די[ןו] (ל?קי?דו[םן]|קלידום|לקידו[םן]) (מנהל|עול[םן])", "עורכי דין לקידום מנהל תקין"),
    (r"^ה?תנועה לחופש ה?מידע", "התנועה לחופש המידע"),
    (r"^(עמותת )?הצלחה", "הצלחה - לקידום חברה הוגנת"), (r"^חברה הוגנת$", "הצלחה - לקידום חברה הוגנת"),
    (r"^שקופית", "שקופית - התנועה לשקיפות השלטון בבית שמש"),
    (r"^התנועה ל(מען )?איכות השי?לטון", "התנועה למען איכות השלטון בישראל"),
    (r"^(עמותת )?תנו לחיות", "תנו לחיות לחיות"), (r"^(עמותת |תנועת )?רגבים", "רגבים"),
    (r"^(עמותת )?עורכי דין למען משפט", "עורכי דין למען משפט, חברה וצדק"),
    (r"^ערנות לזכויות האדם", "ערנות לזכויות האדם"), (r"^עתים", "עתים - ייעוץ ומידע במעגל החיים היהודי"),
    (r"^איתן", "איתן - מדיניות הגירה ישראלית"), (r"^ה?גישה( |-|$)", "גישה - מרכז לשמירה על הזכות לנוע"),
    (r"^המוקד להגנת הפרט", "המוקד להגנת הפרט"), (r"^דרך כבוד", "דרך כבוד - למען זכויות האזרח בתחבורה הציבורית"),
    (r"^העמותה הקה?י?לתית גבעת מרדכי", "העמותה הקהילתית גבעת מרדכי"), (r"^\"?יש דין", "יש דין - ארגון מתנדבים לזכויות אדם"),
    (r"^לביא", "לביא - זכויות האזרח, מינהל תקין ועידוד ההתיישבות"), (r"^משמר הד", "משמר הדמוקרטיה הישראלית"),
    (r"^הוצאת עי?תון \"?הארץ", "הוצאת עיתון הארץ"), (r"^האגודה לזכויות האזרח", "האגודה לזכויות האזרח בישראל"), (r"^קו לעובד", "קו לעובד"),
    (r"^מרכז \"?מוסאוא", "מרכז מוסאוא לזכויות האזרחים הערבים בישראל"), (r"^בצלמו", "בצלמו - ארגון זכויות אדם ברוח יהודית"),
    (r"^חדו\"ש", "חדו\"ש - לחופש דת ושוויון"), (r"^אדם טבע ודין", "אדם טבע ודין"), (r"^העמותה למען מדע מוסרי", "העמותה למען מדע מוסרי"))]


def canon(n):
    if not n: return n
    for rx, to in CANON:
        if rx.search(n): return to
    return re.sub(r"\s*\(?ע\"ר\)?$|\s+ואח'?$", "", n).strip()


_extra = ROOT / "data/private/redact_names.txt"      # names found by eye; the list itself stays out of the public repository
EXTRA = [x.strip() for x in _extra.read_text("utf-8").splitlines() if x.strip()] if _extra.exists() else None
if EXTRA is None:
    raise SystemExit("חסר הקובץ data/private/redact_names.txt. בלעדיו שמות שהוסרו בבדיקה ידנית יחזרו לנתונים הציבוריים, ולכן הבנייה נעצרת.")
NOT_NAME = r"(?!(?:זה|זו|של|אשר|הוא|היא|ראש|מנכ\"ל|שר|שהוא|לאחר|בתפקיד)(?![א-ת]))"
WORD = r"[א-ת][א-ת'\"-]+"
PERSONAL = re.compile(r"של העותר|בעניינ[וה] של|לעותרת|ביחס לעותר|עניינ[וה] |המנוח|ז\"ל|רשומה? ה?רפואי|מידע רפואי פרטני|גרוש|האישי|הילדה?(?![א-תם])|מגעי המשפחה|אפוטרופ|מבעלה|נגד העותר|שברשות העותר|לידה של")


def petition_text(text, name, private):
    """a private person's petition about a personal matter is described only as such"""
    if private and PERSONAL.search(clean(text)): return "פנייה בעניין אישי. התיאור לא מוצג כאן מטעמי פרטיות."
    return scrub(text, name)


def scrub(text, private_name=None):
    t = clean(text)
    t = EMAIL.sub(GONE, t)
    t = IDNUM.sub(GONE, t)
    t = PHONE.sub(GONE, t)
    t = NINE.sub(GONE, t)
    if private_name:
        for w in sorted({w.strip(".,;:()\"'") for w in re.split(r"[\s-]+", clean(private_name))}, key=len, reverse=True):
            if len(w) >= 3 and w not in COMMON:
                t = re.sub(rf"(?<![א-תa-zA-Z])([ולבשמהכ]?){re.escape(w)}(?![א-תa-zA-Z])", rf"\1{NAME_GONE}", t)
    for n in EXTRA: t = t.replace(n, NAME_GONE)
    # honorific + name of a person: the role stays, the name goes
    t = re.sub(rf"(?<![א-ת])(?!לומר )((?:[ולבשמהכ]{{0,2}})(?:מר|גב'|גב|גברת|אדון))\s+{NOT_NAME}({WORD}(?:\s+{NOT_NAME}{WORD})?)", rf"\1 {NAME_GONE}", t)
    t = re.sub(rf"(?<!שעות )(?<!יום )(?<![א-ת])([ולבשמכ]?ה?מנוחה?)\s+{NOT_NAME}({WORD}(?:\s+{WORD})?)", rf"\1 {NAME_GONE}", t)
    t = re.sub(rf"(?:{WORD}\s+){{1,2}}ז\"ל", NAME_GONE, t)
    t = re.sub(rf"(?:{re.escape(NAME_GONE)}[\s-]*)+", NAME_GONE + " ", t)
    return re.sub(r"\s+", " ", t).strip()
