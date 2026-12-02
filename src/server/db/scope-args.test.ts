import { describe, expect, it } from "vitest";
import { ScopeViolationError, scopeArgs } from "./scope-args";

describe("scopeArgs", () => {
  it("adds shopId to every filter, overriding a caller-supplied one", () => {
    expect(scopeArgs("findMany", { where: { shopId: "other", name: "x" } }, "A", "shopId")).toEqual(
      {
        where: { shopId: "A", name: "x" },
      },
    );
    expect(scopeArgs("findUnique", { where: { id: "1" } }, "A", "shopId")).toEqual({
      where: { id: "1", shopId: "A" },
    });
    expect(scopeArgs("count", undefined, "A", "shopId")).toEqual({ where: { shopId: "A" } });
  });

  it("stamps shopId on created rows and removes relation overrides", () => {
    expect(scopeArgs("create", { data: { name: "x", shopId: "B" } }, "A", "shopId")).toEqual({
      data: { name: "x", shopId: "A" },
    });
    expect(
      scopeArgs(
        "createMany",
        { data: [{ n: 1 }, { n: 2, shop: { connect: { id: "B" } } }] },
        "A",
        "shopId",
      ),
    ).toEqual({
      data: [
        { n: 1, shopId: "A" },
        { n: 2, shopId: "A" },
      ],
    });
  });

  it("prevents updates from moving rows to another shop", () => {
    expect(
      scopeArgs("update", { where: { id: "1" }, data: { shopId: "B", x: 1 } }, "A", "shopId"),
    ).toEqual({
      where: { id: "1", shopId: "A" },
      data: { x: 1 },
    });
  });

  it("scopes upserts on both branches", () => {
    expect(
      scopeArgs(
        "upsert",
        { where: { id: "1" }, create: { x: 1 }, update: { shopId: "B" } },
        "A",
        "shopId",
      ),
    ).toEqual({ where: { id: "1", shopId: "A" }, create: { x: 1, shopId: "A" }, update: {} });
  });

  it("limits the Shop model to the scoped shop and forbids creating shops", () => {
    expect(scopeArgs("update", { where: { id: "B" }, data: { name: "n" } }, "A", "id")).toEqual({
      where: { id: "A" },
      data: { name: "n" },
    });
    expect(() => scopeArgs("create", { data: {} }, "A", "id")).toThrow(ScopeViolationError);
  });
});
