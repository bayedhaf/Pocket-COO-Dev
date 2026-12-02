"use client";

import { useActionState } from "react";
import { updateProductAction, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initial: FormState = { ok: true, message: "" };

/** Inline price / reorder level editor for one product row. */
export function ProductForm({
  productId,
  productName,
  price,
  reorderLevel,
}: {
  productId: string;
  productName: string;
  price: string;
  reorderLevel: number;
}) {
  const [state, action, pending] = useActionState(updateProductAction, initial);
  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-2">
      <input type="hidden" name="productId" value={productId} />
      <label className="sr-only" htmlFor={`price-${productId}`}>
        Price for {productName}
      </label>
      <Input
        id={`price-${productId}`}
        name="price"
        defaultValue={price}
        inputMode="decimal"
        placeholder="Price"
        className="w-28"
        aria-invalid={Boolean(state.errors?.price)}
      />
      <label className="sr-only" htmlFor={`reorder-${productId}`}>
        Reorder level for {productName}
      </label>
      <Input
        id={`reorder-${productId}`}
        name="reorderLevel"
        type="number"
        min={0}
        defaultValue={reorderLevel}
        className="w-20"
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <span
        role="status"
        className={state.ok ? "text-xs text-muted-foreground" : "text-xs text-destructive"}
      >
        {state.message}
      </span>
    </form>
  );
}
