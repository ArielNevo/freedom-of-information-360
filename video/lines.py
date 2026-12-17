"""narration/lines.tsv (pointed, for the voice) -> src/lines.json: the spoken text, for timing, and the caption text, in ordinary spelling."""
import json, re, pathlib
H = pathlib.Path(__file__).parent
CAP = [('כול', 'כל'), ('חופש המידע, שלוש מאות ושישים', 'חופש המידע 360'), ('בשנת אלפיים עשרים וחמש', 'בשנת 2025'), ('אלפיים ותשע עשרה', '2019'), ('משישים ושלושה אחוז לשישים ותשעה', 'מ־63% ל־69%'), ('שלושים יום', '30 יום'),
       ('מתשעה אחוז לכמעט חמישה עשר', 'מ־9% לכמעט 15%'), ('על כעשרה אחוז', 'על כ־10%'), ('ארבעים וארבעה גופי', '44 גופי'), ('ביותר מעשרים אחוז', 'ביותר מ־20%'), ('משמונה אחוז לעשרים', 'מ־8% ל־20%'), ('מחמישים ושישה ימים לשישה עשר', 'מ־56 ימים ל־16'),
       ('על חמישים אחוז', 'על 50%'), ('יותר מעשרים ושמונה אלף', 'יותר מ־28,000'), ('יותר ממאתיים אלף', 'יותר מ־200,000'), ('חמישה דברים', '5 דברים')]
o = {}
for l in (H / 'narration/lines.tsv').read_text('utf8').splitlines():
    if not l.strip(): continue
    k, t = l.split('\t'); raw = re.sub('[֑-ֽֿ-ׇ]', '', t).strip(); c = raw
    for a, b in CAP: c = re.sub(r'(?<![א-ת])' + a + r'(?![א-ת])', b, c) if a == 'כול' else c.replace(a, b)
    o[k] = {'say': raw, 'cap': c.replace('לכול ', 'לכל ').replace('בכול ', 'בכל ').replace('ולכול', 'ולכל')}
(H / 'src/lines.json').write_text(json.dumps(o, ensure_ascii=False, indent=1), 'utf8')
print(*(f'{k} {v["cap"]}' for k, v in o.items()), sep='\n')
