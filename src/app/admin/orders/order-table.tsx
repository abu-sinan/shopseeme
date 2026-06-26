"use client";

import Link from "next/link";
import { useMemo, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Eye } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils";
import { ORDER_STATUSES, ORDER_STATUS_BADGE_VARIANT } from "@/lib/order-status";
import type { orders as ordersTable } from "@/db/schema/orders";

type Order = typeof ordersTable.$inferSelect;

export function OrderTable({
  data,
  initialStatus = "all",
}: {
  data: Order[];
  initialStatus?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);

  // Keep local state in sync if the URL param changes (e.g. back button)
  useEffect(() => {
    setStatusFilter(initialStatus);
  }, [initialStatus]);

  function handleStatusChange(value: string) {
    setStatusFilter(value);
    const params = new URLSearchParams();
    if (value !== "all") params.set("status", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const filtered = useMemo(
    () => (statusFilter === "all" ? data : data.filter((o) => o.status === statusFilter)),
    [data, statusFilter]
  );

  const columns: ColumnDef<Order>[] = [
    {
      accessorKey: "orderNumber",
      header: "Order",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-neutral-700">{row.original.orderNumber}</span>
      ),
    },
    { accessorKey: "customerName", header: "Customer" },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={ORDER_STATUS_BADGE_VARIANT[row.original.status]}>
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "payment",
      header: "Payment",
      cell: ({ row }) => {
        const { paymentMethod, paymentStatus } = row.original;
        if (paymentMethod === "cod") return <span className="text-xs text-neutral-400">COD</span>;
        const colours: Record<string, string> = {
          paid: "text-green-700",
          failed: "text-red-600",
          pending: "text-amber-600",
        };
        return (
          <span className={`text-xs font-medium capitalize ${colours[paymentStatus] ?? ""}`}>
            {paymentStatus}
          </span>
        );
      },
    },
    {
      id: "total",
      header: "Total",
      cell: ({ row }) => formatCurrency(Number(row.original.total)),
    },
    {
      id: "date",
      header: "Date",
      cell: ({ row }) =>
        new Date(row.original.createdAt).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/admin/orders/${row.original.id}`}>
              <Eye className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  const table = useReactTable({ data: filtered, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">
          {filtered.length} {filtered.length === 1 ? "order" : "orders"}
        </p>
        <Select value={statusFilter} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
                  No orders found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
