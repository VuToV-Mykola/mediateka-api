import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";
import type { MediaStatusValue, MediaTypeValue } from "./media.schema.ts";

type Agent = ReturnType<typeof request.agent>;

type ListBody = {
  items: { id: number; rating: number | null }[];
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
};

type ErrorBody = {
  message: string;
  errors: Record<string, string[]>;
};

const BASE_TIME = Date.parse("2026-01-01T00:00:00.000Z");
const MINUTE_MS = 60 * 1000;

let emailCounter = 0;

async function registerAgent(): Promise<Agent> {
  const agent = request.agent(app);
  emailCounter += 1;
  const res = await agent.post("/auth/register").send({
    email: `sort-${Date.now()}-${emailCounter}@example.com`,
    password: "password123",
  });
  expect(res.status).toBe(201);
  return agent;
}

async function createItem(
  agent: Agent,
  title: string,
  status: MediaStatusValue,
  rating?: number,
  type: MediaTypeValue = "book",
): Promise<number> {
  const res = await agent.post("/media").send({ title, type, status, rating });
  expect(res.status).toBe(201);
  return (res.body as { id: number }).id;
}

// Sets createdAt explicitly, so the order does not depend on request timing.
async function setCreatedAt(id: number, minutes: number): Promise<void> {
  await prisma.mediaItem.update({
    where: { id },
    data: { createdAt: new Date(BASE_TIME + minutes * MINUTE_MS) },
  });
}

async function listIds(agent: Agent, query: string): Promise<number[]> {
  const res = await agent.get(`/media?${query}`);
  expect(res.status).toBe(200);
  return (res.body as ListBody).items.map((item) => item.id);
}

describe("GET /media sort by rating", () => {
  let owner: Agent;
  let otherItemId: number;
  // Items in creation order, oldest first, as in specs/sort-by-rating.md.
  const ids: Record<string, number> = {};

  beforeAll(async () => {
    owner = await registerAgent();
    const seed: [string, MediaStatusValue, number | undefined][] = [
      ["A1", "completed", 3],
      ["A2", "planned", undefined],
      ["A3", "completed", 5],
      ["A4", "completed", undefined],
      ["A5", "completed", 3],
      ["A6", "in_progress", undefined],
      ["A7", "completed", 1],
      ["A8", "completed", 3],
    ];
    for (const [index, [title, status, rating]] of seed.entries()) {
      const id = await createItem(owner, title, status, rating);
      ids[title] = id;
      await setCreatedAt(id, index);
    }
    // A5 shares createdAt with A1, so the larger id decides between them.
    await setCreatedAt(ids["A5"], 0);

    const other = await registerAgent();
    otherItemId = await createItem(other, "B1", "completed", 5);
  });

  it("orders ratings from 5 to 1, ties newest first, unrated last", async () => {
    const order = await listIds(owner, "sort=rating");
    expect(order).toEqual(
      ["A3", "A8", "A5", "A1", "A7", "A6", "A4", "A2"].map((t) => ids[t]),
    );
  });

  it("keeps the default order without sort", async () => {
    const order = await listIds(owner, "");
    expect(order).toEqual(
      ["A8", "A7", "A6", "A4", "A3", "A2", "A5", "A1"].map((t) => ids[t]),
    );
  });

  it("sorts within the status filter", async () => {
    expect(await listIds(owner, "sort=rating&status=completed")).toEqual(
      ["A3", "A8", "A5", "A1", "A7", "A4"].map((t) => ids[t]),
    );
    expect(await listIds(owner, "sort=rating&status=planned")).toEqual([
      ids["A2"],
    ]);
  });

  it("filters, sorts and pages together", async () => {
    const res = await owner.get(
      "/media?status=completed&sort=rating&perPage=2&page=2",
    );
    const body = res.body as ListBody;
    expect(res.status).toBe(200);
    expect(body.items.map((item) => item.id)).toEqual([ids["A5"], ids["A1"]]);
    expect(body.totalItems).toBe(6);
    expect(body.totalPages).toBe(3);
  });

  it("returns each item once across pages", async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) =>
        listIds(owner, `sort=rating&perPage=3&page=${page}`),
      ),
    );
    expect(pages.flat()).toEqual(await listIds(owner, "sort=rating"));
  });

  it("does not change totals or the response shape", async () => {
    const sorted = await owner.get("/media?sort=rating&perPage=3");
    const plain = await owner.get("/media?perPage=3");
    const sortedBody = sorted.body as ListBody;
    const plainBody = plain.body as ListBody;
    expect(Object.keys(sortedBody).sort()).toEqual(
      ["items", "page", "perPage", "totalItems", "totalPages"].sort(),
    );
    expect(sortedBody.totalItems).toBe(8);
    expect(sortedBody.totalItems).toBe(plainBody.totalItems);
    expect(sortedBody.totalPages).toBe(plainBody.totalPages);
  });

  it("never lists another user's items", async () => {
    expect(await listIds(owner, "sort=rating")).not.toContain(otherItemId);
  });

  it.each([
    ["an unknown value", "sort=title"],
    ["a descending prefix", "sort=-rating"],
    ["another case", "sort=Rating"],
    ["an empty value", "sort="],
    ["a repeated parameter", "sort=rating&sort=rating"],
  ])("answers 400 under errors.sort for %s", async (_name, query) => {
    const res = await owner.get(`/media?${query}`);
    const body = res.body as ErrorBody;
    // The contract is a 400 filed under errors.sort; the message text comes
    // from the validation library and is not pinned here.
    expect(res.status).toBe(400);
    expect(Object.keys(body.errors)).toEqual(["sort"]);
    expect(body.errors["sort"]).not.toHaveLength(0);
    expect(body.message).toMatch(/^sort: /);
  });
});

describe("GET /media filter by type", () => {
  let owner: Agent;
  let otherItemId: number;
  // Items in creation order, oldest first.
  const ids: Record<string, number> = {};

  beforeAll(async () => {
    owner = await registerAgent();
    const seed: [string, MediaTypeValue, MediaStatusValue, number?][] = [
      ["B1", "book", "completed", 3],
      ["G1", "game", "completed", 5],
      ["M1", "movie", "completed", 5],
      ["B2", "book", "planned"],
      ["G2", "game", "completed", 4],
      ["B3", "book", "completed", 5],
      ["S1", "series", "completed", 4],
      ["G3", "game", "completed"],
      ["B4", "book", "completed", 2],
    ];
    for (const [index, [title, type, status, rating]] of seed.entries()) {
      const id = await createItem(owner, title, status, rating, type);
      ids[title] = id;
      await setCreatedAt(id, index);
    }

    const other = await registerAgent();
    otherItemId = await createItem(other, "X1", "completed", 5, "book");
  });

  const titles = (list: string[]): number[] => list.map((t) => ids[t]);

  it("lists only items of one type", async () => {
    expect(await listIds(owner, "type=book")).toEqual(
      titles(["B4", "B3", "B2", "B1"]),
    );
  });

  it("lists items of any of several types", async () => {
    expect(await listIds(owner, "type=book,game")).toEqual(
      titles(["B4", "G3", "B3", "G2", "B2", "G1", "B1"]),
    );
  });

  it("counts only the filtered items", async () => {
    const res = await owner.get("/media?type=game&perPage=2");
    const body = res.body as ListBody;
    expect(res.status).toBe(200);
    expect(body.totalItems).toBe(3);
    expect(body.totalPages).toBe(2);
  });

  it("lists only items that match both type and status", async () => {
    expect(await listIds(owner, "type=book&status=planned")).toEqual(
      titles(["B2"]),
    );
  });

  it("sorts the filtered items by rating", async () => {
    expect(await listIds(owner, "type=book,game&sort=rating")).toEqual(
      titles(["B3", "G1", "G2", "B1", "B4", "G3", "B2"]),
    );
  });

  it("filters, sorts and pages together", async () => {
    const res = await owner.get(
      "/media?type=book,game&status=completed&sort=rating&perPage=2&page=2",
    );
    const body = res.body as ListBody;
    expect(res.status).toBe(200);
    expect(body.items.map((item) => item.id)).toEqual(titles(["G2", "B1"]));
    expect(body.totalItems).toBe(6);
    expect(body.totalPages).toBe(3);
  });

  it("ignores a repeated type in the list", async () => {
    expect(await listIds(owner, "type=book,game,book")).toEqual(
      await listIds(owner, "type=book,game"),
    );
  });

  it("lists everything for all four types", async () => {
    expect(await listIds(owner, "type=book,movie,series,game")).toEqual(
      await listIds(owner, ""),
    );
  });

  it("returns an empty list when no item matches", async () => {
    const res = await owner.get("/media?type=movie&status=planned");
    const body = res.body as ListBody;
    expect(res.status).toBe(200);
    expect(body.items).toEqual([]);
    expect(body.totalItems).toBe(0);
  });

  it("never lists another user's items", async () => {
    expect(await listIds(owner, "type=book")).not.toContain(otherItemId);
  });

  it.each([
    ["an unknown value", "type=comic"],
    ["an unknown value in a list", "type=book,comic"],
    ["another case", "type=Book"],
    ["a negated value", "type=-book"],
    ["an empty value", "type="],
    ["a trailing empty element", "type=book,"],
    ["a leading empty element", "type=,book"],
    ["an empty element inside", "type=book,,game"],
    ["a space after a comma", "type=book,%20game"],
    ["a repeated parameter", "type=book&type=game"],
  ])("answers 400 under errors.type for %s", async (_name, query) => {
    const res = await owner.get(`/media?${query}`);
    const body = res.body as ErrorBody;
    // The contract is a 400 filed under errors.type only; the message text
    // comes from the validation library and is not pinned here.
    expect(res.status).toBe(400);
    expect(Object.keys(body.errors)).toEqual(["type"]);
    expect(body.errors["type"]).not.toHaveLength(0);
  });

  it("lists every invalid field when type is not the only one", async () => {
    const res = await owner.get("/media?type=comic&perPage=0");
    const body = res.body as ErrorBody;
    expect(res.status).toBe(400);
    expect(Object.keys(body.errors).sort()).toEqual(["perPage", "type"]);
  });
});
