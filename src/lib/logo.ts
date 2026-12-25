import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { schoolDir } from "./storage";
import { UserError } from "./errors";

const KINDS: [string, (b: Buffer) => boolean][] = [
  ["png", (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))],
  ["jpg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
];
export async function saveLogo(schoolId: string, f: File) {
  if (f.size > 1024 * 1024) throw new UserError("Logo trop lourd (1 Mo maximum).");
  const buf = Buffer.from(await f.arrayBuffer()), kind = KINDS.find(([, ok]) => ok(buf))?.[0];
  if (!kind) throw new UserError("Logo refusé : PNG ou JPG uniquement.");
  const name = `${randomUUID()}.${kind}`, dir = schoolDir(schoolId, "logo");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);
  return name;
}
