import sys, glob, openpyxl, warnings
warnings.filterwarnings("ignore")
for f, s in [a.split("::") for a in sys.argv[1:]]:
    ws = openpyxl.load_workbook(f, data_only=True)[s]
    rows = list(ws.iter_rows(values_only=True))
    print("\n##", f, s, "data rows:", sum(1 for r in rows[1:] if r[0]))
    for i, h in enumerate(rows[0]):
        if h is None: continue
        vals = [r[i] for r in rows[1:] if r[0] and r[i] is not None]
        txt = sorted({str(v)[:40] for v in vals if isinstance(v, str)})
        print(i, repr(h.strip()) if isinstance(h,str) else h, "| n", len(vals), "| ex", str(vals[0])[:40] if vals else None, "| txt", txt[:5] if i not in (0,2,4) else len(txt))
