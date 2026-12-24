import { money } from "@/lib/format";
import type { Product } from "@/lib/types";

export function Price({ product, symbol, variantPrice, className = "" }: { product: Pick<Product, "price_paisa" | "sale_price_paisa" | "effective_price_paisa">; symbol: string; variantPrice?: number | null; className?: string }) {
  if (!product.effective_price_paisa) return <p className={`text-moss ${className}`}>Ask for price</p>;
  if (variantPrice) return <p className={`font-semibold ${className}`}>{money(variantPrice, symbol)}</p>;
  if (product.sale_price_paisa)
    return (
      <p className={className}>
        <span className="font-semibold text-berry">
          <span className="sr-only">Sale price </span>
          {money(product.sale_price_paisa, symbol)}
        </span>{" "}
        <s className="ml-1 text-moss">
          <span className="sr-only">Was </span>
          {money(product.price_paisa, symbol)}
        </s>
      </p>
    );
  return <p className={`font-semibold ${className}`}>{money(product.price_paisa, symbol)}</p>;
}
