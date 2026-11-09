import React, { useEffect, useState } from 'react'
import { Table, Button, message, Tag } from 'antd'
import { RefreshCw } from 'lucide-react'
import AdminSidebar from '../components/AdminSidebar'
import { api } from '../lib/api'

export default function AdminOrders() {
  const [purchases, setPurchases] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadPurchases = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/api/purchases')
      setPurchases(Array.isArray(data) ? data : [])
    } catch (loadError) {
      setError(loadError.message || 'Could not load purchases.')
      message.error(loadError.message || 'Could not load purchases.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadPurchases() }, [])

  const columns = [
    { title: 'Customer', key: 'customer', render: (_, item) => item.user?.name || item.user?.email || 'Unknown' },
    { title: 'Product', key: 'product', render: (_, item) => item.product?.name || item.productName || 'Unknown' },
    { title: 'Amount', dataIndex: 'amount', key: 'amount', align: 'right', render: value => `$${Number(value || 0).toFixed(2)}` },
    { title: 'Payment', dataIndex: 'paymentMethod', key: 'paymentMethod', render: value => value === 'stripe' ? 'Stripe' : value || '—' },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: value => <Tag color={value === 'completed' ? 'green' : value === 'pending' ? 'gold' : 'default'}>{value || 'unknown'}</Tag>,
    },
    { title: 'Date', dataIndex: 'createdAt', key: 'createdAt', render: value => value ? new Date(value).toLocaleString() : '—' },
  ]

  return (
    <div className="admin-layout">
      <AdminSidebar />
      <div className="admin-content">
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <div>
            <h1 className="orbit-h2 mb-1">Orders & Purchases</h1>
            <p className="orbit-small mb-0">Payment statuses are confirmed by Stripe webhooks and cannot be changed manually.</p>
          </div>
          <Button onClick={loadPurchases} loading={loading} icon={<RefreshCw size={16} />}>Refresh</Button>
        </div>
        {error && <div role="alert" className="orbit-small mb-3" style={{ color: 'var(--orbit-danger)' }}>{error}</div>}
        <div className="admin-card">
          <Table
            dataSource={purchases}
            columns={columns}
            rowKey={item => item._id}
            loading={loading}
            size="small"
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'No purchases have been recorded yet.' }}
          />
        </div>
      </div>
    </div>
  )
}
