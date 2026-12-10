import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SearchForm from "./SearchForm";
import type { Product } from "../../data/invoiceStore";

const product: Product = {
  id: "p1",
  name: "شاحن سريع",
  code: "CH-1",
  categoryId: "إكسسوارات",
  stock: 2,
  active: true,
  unitPrice: 120,
};

describe("SearchForm", () => {
  it("adds an available product and disables adding after stock is selected", () => {
    const onAddProduct = vi.fn();
    const view = render(
      <SearchForm
        products={[product]}
        search=""
        selectedQuantities={{}}
        onSearchChange={vi.fn()}
        onAddProduct={onAddProduct}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /إضافة/ }));
    expect(onAddProduct).toHaveBeenCalledWith(product);
    view.rerender(
      <SearchForm
        products={[product]}
        search=""
        selectedQuantities={{ p1: 2 }}
        onSearchChange={vi.fn()}
        onAddProduct={onAddProduct}
      />,
    );
    expect(screen.getByRole("button", { name: /مضاف/ })).toBeDisabled();
  });
});
