"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useTransition } from "react";
import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { toast } from "sonner";
import { Pencil, Trash2, Plus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { deleteProduct } from "./actions";
import { formatCurrency } from "@/lib/utils";
import type {
  products as productsTable,
  categories as categoriesTable,
  subcategories as subcategoriesTable,
  productImages as productImagesTable,
  productVariants as productVariantsTable,
} from "@/db/schema/catalog";

type ProductRow = typeof productsTable.$inferSelect & {
  category: typeof categoriesTable.$inferSelect;
  subcategory: typeof subcategoriesTable.$inferSelect;
  images: (typeof productImagesTable.$inferSelect)[];
  variants: (typeof productVariantsTable.$inferSelect)[];
};

const STATUS_VARIANT: Record<string, "secondary" | "success" | "warning"> = {
  draft: "secondary",
  published: "success",
  archived: "warning",
};

function getPriceRange(variants: ProductRow["variants"]): string {
  if (!variants.length) return "—";
  const prices = variants.map((v) => Number(v.salePrice ?? v.price));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatCurrency(min) : `${formatCurrency(min)} – ${formatCurrency(max)}`;
}

function getTotalStock(variants: ProductRow["variants"]): number {
  return variants.reduce((sum, v) => sum + v.stock, 0);
}

export function ProductTable({ data }: { data: ProductRow[] }) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const columns: ColumnDef<ProductRow>[] = [
    {
      id: "image",
      header: "",
      cell: ({ row }) => {
        const primary = row.original.images.find((i) => i.isPrimary) ?? row.original.images[0];
        return primary ? (
          <div className="relative h-12 w-12 overflow-hidden rounded-md border border-neutral-200">
            <Image src={primary.url} alt="" fill className="object-cover" sizes="48px" />
          </div>
        ) : (
          <div className="h-12 w-12 rounded-md border border-dashed border-neutral-300" />
        );
      },
    },
    { accessorKey: "name", header: "Name" },
    {
      id: "category",
      header: "Category",
      cell: ({ row }) => `${row.original.category.name} / ${row.original.subcategory.name}`,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={STATUS_VARIANT[row.original.status]}>{row.original.status}</Badge>
      ),
    },
    {
      id: "stock",
      header: "Stock",
      cell: ({ row }) => getTotalStock(row.original.variants),
    },
    {
      id: "price",
      header: "Price",
      cell: ({ row }) => getPriceRange(row.original.variants),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/admin/products/${row.original.id}/edit`}>
              <Pencil className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setDeletingId(row.original.id)}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() });

  function handleDelete() {
    if (!deletingId) return;
    startTransition(async () => {
      const result = await deleteProduct(deletingId);
      if (result.success) {
        toast.success("Product deleted");
      } else {
        toast.error(result.error);
      }
      setDeletingId(null);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button asChild>
          <Link href="/admin/products/new">
            <Plus className="mr-2 h-4 w-4" />
            New product
          </Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-md border border-neutral-200">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((header) => (
                  <TableHead key={header.id} className="whitespace-nowrap">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="whitespace-nowrap">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-neutral-500">
                  No products yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={!!deletingId}
        onOpenChange={(open) => !open && setDeletingId(null)}
        title="Delete product?"
        description="This permanently deletes the product, its variants, and its images. This can't be undone."
        onConfirm={handleDelete}
        isPending={isPending}
      />
    </div>
  );
}
