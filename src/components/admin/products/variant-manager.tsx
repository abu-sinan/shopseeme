"use client";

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
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { VariantFormDialog } from "./variant-form-dialog";
import { deleteVariant } from "@/app/admin/products/actions";
import { formatCurrency } from "@/lib/utils";
import type { productVariants as productVariantsTable } from "@/db/schema/catalog";

type Variant = typeof productVariantsTable.$inferSelect;

export function VariantManager({
  productId,
  variants,
}: {
  productId: string;
  variants: Variant[];
}) {
  const [editing, setEditing] = useState<Variant | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const columns: ColumnDef<Variant>[] = [
    { accessorKey: "sku", header: "SKU" },
    { accessorKey: "color", header: "Color" },
    { accessorKey: "size", header: "Size" },
    { accessorKey: "stock", header: "Stock" },
    {
      id: "price",
      header: "Price",
      cell: ({ row }) => {
        const v = row.original;
        const sale = v.salePrice ? Number(v.salePrice) : null;
        return sale ? (
          <span>
            <span className="text-neutral-400 line-through">{formatCurrency(Number(v.price))}</span>{" "}
            <span className="font-medium text-red-600">{formatCurrency(sale)}</span>
          </span>
        ) : (
          formatCurrency(Number(v.price))
        );
      },
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="icon" onClick={() => setEditing(row.original)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setDeletingId(row.original.id)}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const table = useReactTable({ data: variants, columns, getCoreRowModel: getCoreRowModel() });

  function handleDelete() {
    if (!deletingId) return;
    startTransition(async () => {
      const result = await deleteVariant(deletingId, productId);
      if (result.success) {
        toast.success("Variant deleted");
      } else {
        toast.error(result.error);
      }
      setDeletingId(null);
    });
  }

  return (
    <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-neutral-900">Variants</h2>
        <Button type="button" size="sm" onClick={() => setCreating(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add variant
        </Button>
      </div>

      <div className="rounded-md border border-neutral-200">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((header) => (
                  <TableHead key={header.id}>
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
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-20 text-center text-neutral-500">
                  No variants yet. Add at least one before publishing.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <VariantFormDialog open={creating} onOpenChange={setCreating} mode="create" productId={productId} />
      <VariantFormDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        mode="edit"
        productId={productId}
        variant={editing ?? undefined}
      />
      <ConfirmDialog
        open={!!deletingId}
        onOpenChange={(open) => !open && setDeletingId(null)}
        title="Delete variant?"
        description="This can't be undone."
        onConfirm={handleDelete}
        isPending={isPending}
      />
    </div>
  );
}
