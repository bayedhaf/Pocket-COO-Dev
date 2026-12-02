import { EmptyState, PageHeader } from "@/components/dashboard/parts";
import { ProductForm } from "@/components/dashboard/product-form";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireShopDb } from "@/server/auth/session";
import { shopCurrency } from "@/server/bot/context";
import { getShop, listProducts } from "@/server/dashboard/queries";
import { minorToDecimalString } from "@/server/money";

export const metadata = { title: "Stock · Pocket COO" };

export default async function StockPage() {
  const db = await requireShopDb();
  const [shop, products] = await Promise.all([getShop(db), listProducts(db)]);
  const currency = shopCurrency(shop);

  return (
    <>
      <PageHeader
        title="Stock"
        description={`Counts change when you confirm sales, purchases and stock updates in Telegram. Prices in ${currency}.`}
      />
      {products.length === 0 ? (
        <EmptyState title="No products yet">
          Tell the bot “Received 20 bags of cement” to start tracking stock.
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-[20px] border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">In stock</TableHead>
                <TableHead className="text-right">Price · Reorder level</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    {p.name} {p.low && <Badge variant="destructive">Low</Badge>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {p.stockQty}
                    {p.unit ? ` ${p.unit}` : ""}
                  </TableCell>
                  <TableCell>
                    <ProductForm
                      productId={p.id}
                      productName={p.name}
                      price={
                        p.priceMinor === null ? "" : minorToDecimalString(p.priceMinor, currency)
                      }
                      reorderLevel={p.reorderLevel}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
