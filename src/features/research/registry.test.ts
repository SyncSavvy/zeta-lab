import { expect, it } from "vitest";
import { published, repo } from "./registry";
it("displays only valid published records", () => {
  const item = {
    id: "DEF-0001",
    type: "definition",
    status: "OPEN",
    title: "Test",
    statement: "Test",
    domain: "test",
    docPath: "test",
    editorialStatus: "PUBLISHED",
  };
  expect(
    published({
      repository: repo,
      items: [
        item,
        null,
        { ...item, title: 3 },
        { ...item, editorialStatus: "DRAFT" },
      ],
    }),
  ).toEqual([item]);
  expect(() => published({ repository: "other", items: [item] })).toThrow();
});
