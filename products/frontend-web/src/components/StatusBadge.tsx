import React from 'react';

const statusConfig: Record<string, { label: string; classes: string }> = {
  // Order lifecycle
  PENDING_APPROVAL: { label: 'Pending Approval', classes: 'bg-amber-100 text-amber-700' },
  APPROVED:         { label: 'Approved',          classes: 'bg-blue-100 text-blue-700'   },
  REJECTED:         { label: 'Rejected',          classes: 'bg-red-100 text-red-700'     },
  SHIPPED:          { label: 'Shipped',           classes: 'bg-indigo-100 text-indigo-700' },
  DELIVERED:        { label: 'Delivered',         classes: 'bg-green-100 text-green-700' },
  CANCELLED:        { label: 'Cancelled',         classes: 'bg-gray-100 text-gray-600'   },
  // Legacy
  PENDING:          { label: 'Pending',           classes: 'bg-yellow-100 text-yellow-700' },
  CONFIRMED:        { label: 'Confirmed',         classes: 'bg-blue-100 text-blue-700'   },
  // Product
  ACTIVE:           { label: 'Active',            classes: 'bg-green-100 text-green-700' },
  INACTIVE:         { label: 'Inactive',          classes: 'bg-gray-100 text-gray-600'   },
};

const paymentConfig: Record<string, { label: string; classes: string }> = {
  authorized: { label: 'Payment Authorized', classes: 'bg-amber-50 text-amber-700 border border-amber-200' },
  captured:   { label: 'Payment Captured',   classes: 'bg-green-50 text-green-700 border border-green-200' },
  released:   { label: 'Payment Released',   classes: 'bg-gray-50 text-gray-500 border border-gray-200'   },
};

export default function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] || { label: status, classes: 'bg-gray-100 text-gray-600' };
  return <span className={`badge ${config.classes}`}>{config.label}</span>;
}

export function PaymentBadge({ status }: { status: string }) {
  const config = paymentConfig[status] || { label: status, classes: 'bg-gray-50 text-gray-500' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${config.classes}`}>{config.label}</span>;
}
