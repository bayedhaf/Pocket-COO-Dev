/**
 * Pure rewrite of Prisma query arguments so they can only touch one shop's rows.
 * Used by the scopedDb client extension; kept separate so it is unit tested.
 */
type Args = Record<string, unknown>;

const WHERE_OPS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "delete",
  "deleteMany",
]);

const CREATE_OPS = new Set(["create", "createMany", "createManyAndReturn"]);

export class ScopeViolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScopeViolationError";
  }
}

function asObject(value: unknown): Args {
  return value && typeof value === "object" ? (value as Args) : {};
}

/** Forces shopId on data, dropping any `shop` relation the caller tried to set. */
function stampShop(data: unknown, shopId: string): Args {
  const rest = { ...asObject(data) };
  delete rest.shop;
  return { ...rest, shopId };
}

/**
 * @param scopeField "shopId" for shop-owned models, "id" for the Shop model itself.
 */
export function scopeArgs(
  operation: string,
  rawArgs: unknown,
  shopId: string,
  scopeField: "shopId" | "id",
): Args {
  const args = asObject(rawArgs);

  if (WHERE_OPS.has(operation)) {
    const scoped: Args = { ...args, where: { ...asObject(args.where), [scopeField]: shopId } };
    if (scopeField === "shopId" && operation.startsWith("update") && args.data) {
      // Never let an update move a row to another shop.
      const data = { ...asObject(args.data) };
      delete data.shopId;
      delete data.shop;
      scoped.data = data;
    }
    return scoped;
  }

  if (scopeField === "id") {
    throw new ScopeViolationError(
      `Operation ${operation} is not allowed on Shop in a scoped client`,
    );
  }

  if (CREATE_OPS.has(operation)) {
    const data = Array.isArray(args.data)
      ? args.data.map((row) => stampShop(row, shopId))
      : stampShop(args.data, shopId);
    return { ...args, data };
  }

  if (operation === "upsert") {
    const update = { ...asObject(args.update) };
    delete update.shopId;
    delete update.shop;
    return {
      ...args,
      where: { ...asObject(args.where), shopId },
      create: stampShop(args.create, shopId),
      update,
    };
  }

  throw new ScopeViolationError(`Operation ${operation} is not supported by the scoped client`);
}
