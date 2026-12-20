fix.py

root = pathlib.Path("src")
fixed = 0

for f in root.rglob("*.ts"):
    text = f.read_text(encoding="utf-8")
    orig = text

    # 1. Cas bareme et autres : create({ data: v }) -> create({ data: { ...v, schoolId: u.schoolId! } })
    text = re.sub(
        r"(\.create\(\{\s*data:\s*)v(\s*\}\))",
        r"\1{ ...v, schoolId: u.schoolId! }\2",
        text
    )

    # 2. Cas annees : create({ data: { ... } }) sans schoolId -> on ajoute schoolId avant le dernier }
    # On ne touche que les lignes qui ont create( et pas schoolId
    lines = text.splitlines()
    new_lines = []
    for line in lines:
        if ".create(" in line and "schoolId" not in line and "data:" in line:
            # ex: data: { label: ..., endsOn: v.endsOn } });
            line = re.sub(r"(\s*)\}\s*\}\)", r", schoolId: u.schoolId! } })", line)
        if ".createMany(" in line and "schoolId" not in line and "map((c)" in line or ".createMany(" in line and "schoolId" not in line and "map((f)" in line:
            # ex: ... roomId: c.roomId })) });
            line = re.sub(r"\)\)\s*\}\)", r", schoolId: u.schoolId! })) })", line)
        new_lines.append(line)
    text = "\n".join(new_lines) + "\n"

    if text != orig:
        f.write_text(text, encoding="utf-8")
        print(f"FIXED: {f}")
        fixed += 1

print(f"Done, {fixed} fichiers corriges")