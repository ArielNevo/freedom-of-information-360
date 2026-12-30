# חופש המידע 360

**האתר:** https://arielnevo.github.io/freedom-of-information-360/

כמה בקשות מידע הוגשו לכל משרד ולכל רשות מקומית, כמה נענו, כמה זמן זה לקח, ומה קרה כשסירבו. הנתונים הפומביים על חוק חופש המידע במקום אחד, עם המקור ליד כל מספר.

> **זה אינו אתר רשמי.** זהו פיילוט של יחידת ה־CDO במשרד המשפטים, שמבוסס על מקורות פומביים. האתר הרשמי הוא של [היחידה הממשלתית לחופש המידע](https://www.gov.il/he/departments/freedom_of_information_justice).

## מה יש כאן

| נתון | היקף |
|---|---|
| רשויות | 349: ‏90 גופי ממשלה ו־259 רשויות מקומיות |
| שנים | 2017–2025 לפי רשות, 2012–2025 ברמה הארצית |
| עתירות, פסקי דין ופסיקה נבחרת | 2,276 · 1,023 · 531 |
| תלונות והכרזות על הפרה | 2,138 · 434 |
| תשובות שפורסמו | 15,842 |

בתשובות של משרד המשפטים אפשר לחפש גם בתוך קובצי ה־PDF עצמם (פיילוט). כל תוצאה מצטטת משפט מהמסמך ומקשרת לעמוד שלו ב־gov.il. שמות של אנשים פרטיים הוסרו בזיהוי אוטומטי, וקבצים סרוקים אינם כלולים.

יש גם [אזור מחקר](https://arielnevo.github.io/freedom-of-information-360/#/research) עם תשעה כלי ניתוח וקובץ מחקר להורדה, [תובנות מהנתונים](https://arielnevo.github.io/freedom-of-information-360/#/insights), [ניתוח של מה שמאחורי הממוצע הארצי](https://arielnevo.github.io/freedom-of-information-360/#/deep), [מדידת אפקטיביות](https://arielnevo.github.io/freedom-of-information-360/#/measure), מפה של כל הארץ ו[חמישה סרטונים](https://arielnevo.github.io/freedom-of-information-360/#/films).

הפרויקט נבנה בסיוע מודלי שפה מתקדמים, ולכן מוצע לתקף כל נתון במידע המקורי.

אפשר להוריד הכול כ־CSV או כ־Parquet מהתיקייה [`public/downloads`](public/downloads).

## הרצה

צריך Node 22 ומעלה.

```bash
npm ci
npm run build
npm run preview
```

## בדיקות

```bash
npm test             # חישובים, חיפוש, הורדות ופרטיות
npm run test:e2e     # כל המסכים בדפדפן, כולל נגישות. צריך Chrome
```

## בניית הנתונים מחדש

צריך Python 3.12 ומעלה, ואת הקובץ `data/private/redact_names.txt`. הוא אינו כאן, כי יש בו שמות של אנשים פרטיים.

```bash
pip install -r pipeline/requirements.txt
python pipeline/fetch.py
python pipeline/build_all.py
```

שני מקורות אינם ניתנים להורדה בכתובת ישירה ונאספו מהדפדפן: מאגר התשובות של gov.il וגבולות הרשויות מ־GovMap.

## מסמכים

| מסמך | תוכן |
|---|---|
| [PRODUCT_SPEC](docs/PRODUCT_SPEC.md) | המסכים והבחירות הטכנולוגיות |
| [DATA_SOURCES](docs/DATA_SOURCES.md) | מרשם המקורות |
| [DATA_MODEL](docs/DATA_MODEL.md) · [DATA_DICTIONARY](docs/DATA_DICTIONARY.md) | מבנה הנתונים ומילון השדות |
| [METHODOLOGY](docs/METHODOLOGY.md) · [METRIC_CATALOG](docs/METRIC_CATALOG.md) | איך מחושב כל מדד |
| [DEEP_ANALYSIS](docs/DEEP_ANALYSIS.md) | מאחורי הממוצע: ממצאים, שיטה ומגבלות |
| [FILMS](docs/FILMS.md) | הסרטונים, ומה הופק בבינה מלאכותית |
| [AVAILABILITY_MATRIX](docs/AVAILABILITY_MATRIX.md) · [DATA_QUALITY](docs/DATA_QUALITY.md) | מה פורסם, מה חסר ומה סותר |
| [PRIVACY_REVIEW](docs/PRIVACY_REVIEW.md) | בדיקת פרטיות ואבטחה |
| [RELEASE_CHECKLIST](docs/RELEASE_CHECKLIST.md) · [RELEASE_READINESS](docs/RELEASE_READINESS.md) | לפני פרסום, ומה המצב היום |

## תיקון או הסרה

מצאת טעות, או פרט אישי שלא היה צריך להופיע? אפשר לפתוח פנייה בלשונית Issues. הפנייה פומבית, ולכן כדאי לא לחזור בה על הפרט עצמו.

## זכויות

הנתונים פורסמו בידי היחידה הממשלתית לחופש המידע, הלשכה המרכזית לסטטיסטיקה, משרד הפנים והמרכז למיפוי ישראל, ותנאי השימוש שלהם חלים עליהם. עדיין לא נקבע רישיון לקוד. הגופנים Heebo ו־Frank Ruhl Libre מופצים ברישיון SIL Open Font License.
