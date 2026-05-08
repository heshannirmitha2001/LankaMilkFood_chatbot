/**
 * Inventory Dashboard Component
 */

import { useState, useEffect } from 'react';
import { FiTrendingDown, FiAlertTriangle, FiBox, FiPackage } from 'react-icons/fi';
import apiClient from '../services/api';

interface InventoryStats {
  total_products?: number;
  total_warehouses?: number;
  total_stock_quantity?: number;
  low_stock_items?: number;
  expired_items?: number;
  expiring_soon_items?: number;
}

export function InventoryDashboard() {
  const [stats, setStats] = useState<InventoryStats | null>(null);
  const [lowStockItems, setLowStockItems] = useState<any[]>([]);
  const [expiringProducts, setExpiringProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setError('');
    try {
      const [summaryData, lowStockData, expiringData] = await Promise.all([
        apiClient.getInventorySummary(),
        apiClient.getLowStockItems(50),
        apiClient.getExpiringProducts(7),
      ]);

      setStats(summaryData);
      setLowStockItems(lowStockData?.slice(0, 5) || []);
      setExpiringProducts(expiringData?.slice(0, 5) || []);
    } catch (err: any) {
      setError('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-gray-600">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          Inventory Dashboard
        </h1>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            icon={FiBox}
            label="Total Products"
            value={stats?.total_products || 0}
            color="blue"
          />
          <StatCard
            icon={FiPackage}
            label="Total Stock"
            value={stats?.total_stock_quantity || 0}
            color="green"
          />
          <StatCard
            icon={FiTrendingDown}
            label="Low Stock Items"
            value={stats?.low_stock_items || 0}
            color="yellow"
          />
          <StatCard
            icon={FiAlertTriangle}
            label="Expiring Soon"
            value={stats?.expiring_soon_items || 0}
            color="red"
          />
        </div>

        {/* Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Low Stock Items */}
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">
                Low Stock Items
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                      Product
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                      Qty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                      Warehouse
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {lowStockItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {item.name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {item.quantity_on_hand}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {item.warehouse_name}
                      </td>
                    </tr>
                  ))}
                  {lowStockItems.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-6 py-4 text-sm text-center text-gray-600"
                      >
                        No low stock items
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Expiring Products */}
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">
                Products Expiring Soon
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                      Product
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                      Expires
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                      Days
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {expiringProducts.map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {item.name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {new Date(item.expiry_date).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${
                          item.days_until_expiry <= 3
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {item.days_until_expiry}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {expiringProducts.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-6 py-4 text-sm text-center text-gray-600"
                      >
                        No products expiring soon
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: any;
  label: string;
  value: number;
  color: string;
}) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red: 'bg-red-50 text-red-600',
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 text-sm font-medium">{label}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
        </div>
        <div className={`w-12 h-12 rounded-lg ${colors[color as keyof typeof colors]} flex items-center justify-center`}>
          <Icon className="text-2xl" />
        </div>
      </div>
    </div>
  );
}

export default InventoryDashboard;
