export const repo = "SyncSavvy/prime-research-lab";
export const source = `https://raw.githubusercontent.com/${repo}/main/research/registry.json`;
export interface Entry {
  id: string;
  type: string;
  title: string;
  statement: string;
  status: string;
  editorialStatus: string;
  formalizationStatus?: string;
  docPath: string;
  domain: string;
}
export function published(data: unknown): Entry[] {
  if (
    !data ||
    typeof data !== "object" ||
    !("repository" in data) ||
    data.repository !== repo ||
    !("items" in data) ||
    !Array.isArray(data.items)
  )
    throw Error("Unexpected registry");
  const items = data.items.filter(
    (e): e is Entry =>
      e?.editorialStatus === "PUBLISHED" &&
      ["id", "type", "title", "statement", "status", "docPath", "domain"].every(
        (key) => typeof e[key] === "string",
      ) &&
      (e.formalizationStatus === undefined ||
        typeof e.formalizationStatus === "string"),
  );
  if (!items.length) throw Error("Empty registry");
  return items;
}
