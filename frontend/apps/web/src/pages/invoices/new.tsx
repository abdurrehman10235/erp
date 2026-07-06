import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '../../components/Layout';
import { useProtectedRoute } from '../../components/ProtectedRoute';
import { Card, Button, Input, Table } from '@erp/ui';
import { createInvoice, getCustomers, createCustomer } from '@erp/sdk';

export default function NewInvoicePage() {
  useProtectedRoute();
  const router = useRouter();

  const { data: customers = [], refetch: refetchCustomers } = useQuery({
    queryKey: ['customers'],
    queryFn: getCustomers,
  });

  const [formData, setFormData] = useState({
    customerId: '',
    invoiceDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  });

  const [lineItems, setLineItems] = useState<any[]>([
    { description: '', quantity: 1, unitPrice: 0 },
  ]);

  const [newCustomer, setNewCustomer] = useState({ name: '', email: '', phone: '' });
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAddLineItem = () => {
    setLineItems([...lineItems, { description: '', quantity: 1, unitPrice: 0 }]);
  };

  const handleRemoveLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const handleLineItemChange = (index: number, field: string, value: any) => {
    const newItems = [...lineItems];
    newItems[index][field] = value;
    setLineItems(newItems);
  };

  const handleCreateCustomer = async () => {
    try {
      const customer = await createCustomer(newCustomer);
      await refetchCustomers();
      setFormData({ ...formData, customerId: customer.id });
      setShowNewCustomer(false);
      setNewCustomer({ name: '', email: '', phone: '' });
    } catch (err) {
      setError('Failed to create customer');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (!formData.customerId) {
        setError('Please select a customer');
        setIsLoading(false);
        return;
      }

      if (lineItems.length === 0 || lineItems.some((item) => !item.description)) {
        setError('Please add at least one line item');
        setIsLoading(false);
        return;
      }

      await createInvoice({
        customerId: formData.customerId,
        invoiceDate: formData.invoiceDate,
        dueDate: formData.dueDate,
        lineItems: lineItems.map((item) => ({
          description: item.description,
          quantity: parseFloat(item.quantity),
          unitPrice: parseFloat(item.unitPrice),
        })),
      });

      router.push('/invoices');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create invoice');
    } finally {
      setIsLoading(false);
    }
  };

  const subtotal = lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const tax = subtotal * 0.1;
  const total = subtotal + tax;

  return (
    <Layout title="Create Invoice">
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <Card>
            {error && <div className="bg-red-100 text-red-700 p-4 rounded mb-4">{error}</div>}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Customer Selection */}
              <div>
                <label className="block text-sm font-medium mb-2">Customer</label>
                {!showNewCustomer ? (
                  <div className="space-y-2">
                    <select
                      value={formData.customerId}
                      onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded"
                    >
                      <option value="">Select a customer...</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} - {c.email}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowNewCustomer(true)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      + Create New Customer
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 bg-blue-50 p-4 rounded">
                    <Input
                      label="Customer Name"
                      value={newCustomer.name}
                      onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                    />
                    <Input
                      label="Email"
                      type="email"
                      value={newCustomer.email}
                      onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                    />
                    <Input
                      label="Phone"
                      value={newCustomer.phone}
                      onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                    />
                    <div className="flex space-x-2">
                      <Button type="button" variant="primary" onClick={handleCreateCustomer}>
                        Create Customer
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setShowNewCustomer(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Invoice Date"
                  type="date"
                  value={formData.invoiceDate}
                  onChange={(e) => setFormData({ ...formData, invoiceDate: e.target.value })}
                />
                <Input
                  label="Due Date"
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                />
              </div>

              {/* Line Items */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Line Items</h3>
                <div className="space-y-3">
                  {lineItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                      <Input
                        placeholder="Description"
                        value={item.description}
                        onChange={(e) => handleLineItemChange(idx, 'description', e.target.value)}
                        className="col-span-5"
                      />
                      <Input
                        placeholder="Qty"
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleLineItemChange(idx, 'quantity', e.target.value)}
                        className="col-span-2"
                      />
                      <Input
                        placeholder="Price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => handleLineItemChange(idx, 'unitPrice', e.target.value)}
                        className="col-span-3"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveLineItem(idx)}
                        className="col-span-2 bg-red-100 text-red-700 hover:bg-red-200 px-2 py-2 rounded text-sm"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleAddLineItem}
                  className="mt-3 text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  + Add Line Item
                </button>
              </div>

              <div className="pt-4 border-t">
                <Button type="submit" variant="primary" isLoading={isLoading} className="w-full">
                  Create Invoice
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* Summary */}
        <div>
          <Card className="sticky top-4">
            <h3 className="text-lg font-semibold mb-4">Summary</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax (10%):</span>
                <span>${tax.toFixed(2)}</span>
              </div>
              <div className="border-t pt-3 flex justify-between font-bold text-lg">
                <span>Total:</span>
                <span className="text-blue-600">${total.toFixed(2)}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
