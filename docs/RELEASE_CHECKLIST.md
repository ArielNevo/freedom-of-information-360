# לפני כל פרסום

- [ ] `python pipeline/fetch.py --check`: האם המקורות השתנו?
- [ ] `python pipeline/build_all.py`: 0 כישלונות
- [ ] לקרוא את השורות החדשות בעתירות ובפסקי הדין ולחפש שמות של אנשים פרטיים
- [ ] `npm test`
- [ ] `npm run build` ואחריו `npm run test:e2e`
- [ ] `node tools/gate.mjs dist --repo . --files-only --level public`
- [ ] לפתוח את דף הבית, עמוד רשות אחד והמפה בטלפון אמיתי
- [ ] להשוות חמישה מספרים לדוח הרשמי
- [ ] לעדכן את תאריך הבדיקה ב־`public/accessibility.html`, אם נבדקה נגישות
- [ ] אחרי ההעלאה: לפתוח את האתר החי ולבדוק שהתאריך בתחתית הדף התעדכן

## הוספת שנה חדשה

1. להוסיף את כתובת הקובץ ב־`pipeline/build_site_data.py` (רשימות `AR`, `XL`, `LX`) ולהוריד אותו ל־`data/raw`.
2. לבדוק את כותרות העמודות: `python scripts/headers.py "data/raw/excel/2026.xlsx::<שם הגיליון>"`. המבנה השתנה כמעט בכל שנה.
3. להוסיף את מיפוי העמודות ב־`pipeline/build_gold.py`.
4. לבנות, ולהשוות את הסיכומים לדוח המודפס.
