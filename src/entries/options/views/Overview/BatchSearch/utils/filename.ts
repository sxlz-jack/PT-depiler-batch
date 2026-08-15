import validFilename from "valid-filename";

export function safePdfFilename(name: string): string {
  const trimmed = name.trim() || "未命名";
  const safe = validFilename(trimmed) ? trimmed : trimmed.replace(/[<>:"/\\|?*]/g, "_");
  return `${safe}.pdf`;
}
