import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  createCategory,
  createProduct,
  getCategories,
  getInventoryProducts,
  updateProduct,
} from "../services/inventoryService";
import type { ProductInput } from "../api/contracts";
import type { Category, Product } from "../data/invoiceStore";
import { useAuth } from "../auth/AuthContext";

export function useInventoryPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Product>();
  const [showProductForm, setShowProductForm] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [stockProduct, setStockProduct] = useState<Product>();
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [p, c] = await Promise.all([
        getInventoryProducts(),
        getCategories(),
      ]);
      setProducts(p);
      setCategories(c);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل المخزون.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    Promise.all([getInventoryProducts(), getCategories()])
      .then(([p, c]) => {
        if (active) {
          setProducts(p);
          setCategories(c);
        }
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : "تعذر تحميل المخزون.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const visible = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("ar");
    return products.filter((p) =>
      `${p.name} ${p.code} ${p.categoryId}`.toLocaleLowerCase("ar").includes(q),
    );
  }, [products, search]);
  const pageCount = Math.max(1, Math.ceil(visible.length / 6));
  const pageRows = visible.slice((page - 1) * 6, page * 6);
  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const f = new FormData(event.currentTarget);
    const data: ProductInput = {
      name: String(f.get("name")).trim(),
      code: String(f.get("code")).trim(),
      category: String(f.get("category")),
      stock: Number(f.get("stock")),
      warranty: String(f.get("warranty")),
      selling_price: Number(f.get("selling_price")),
      buying_price: Number(f.get("buying_price")),
      user_id: user.id,
    };
    try {
      if (editing)
        await updateProduct(editing.id, { ...data, active: editing.active });
      else {
        await createProduct(data);
        setPage(Math.ceil((products.length + 1) / 6));
      }
      setEditing(undefined);
      setShowProductForm(false);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر حفظ المنتج.");
    }
  }
  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const category = await createCategory(categoryName.trim());
      setCategories((all) => [...all, category]);
      setCategoryName("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر إضافة التصنيف.");
    }
  }
  async function adjustStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stockProduct || !user) return;
    const delta = Number(new FormData(event.currentTarget).get("delta"));
    try {
      await updateProduct(stockProduct.id, {
        stock_delta: delta,
        user_id: user.id,
      });
      setStockProduct(undefined);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تعديل المخزون.");
    }
  }
  async function archiveProduct(productId: string) {
    try {
      await updateProduct(productId, { active: false, user_id: user?.id });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذرت أرشفة المنتج.");
    }
  }
  return {
    products,
    categories,
    search,
    setSearch,
    page,
    setPage,
    loading,
    error,
    setError,
    editing,
    setEditing,
    showProductForm,
    setShowProductForm,
    categoryName,
    setCategoryName,
    stockProduct,
    setStockProduct,
    visible,
    pageCount,
    pageRows,
    refresh,
    saveProduct,
    saveCategory,
    adjustStock,
    archiveProduct,
  };
}
