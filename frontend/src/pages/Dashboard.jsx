import { useState, useEffect } from "react";
import axios from "axios";
import { Building2, Wallet, ArrowLeftRight, Leaf, TrendingUp } from "lucide-react";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, transactionsRes] = await Promise.all([
          axios.get(`${API}/stats`),
          axios.get(`${API}/transactions`)
        ]);
        setStats(statsRes.data);
        setRecentTransactions(transactionsRes.data.slice(0, 5));
      } catch (error) {
        toast.error("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div data-testid="dashboard-page">
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Overview of the Carbon Units Registry</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card" data-testid="stat-companies">
          <div className="stat-icon primary">
            <Building2 size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-label">Total Companies</div>
            <div className="stat-value">{stats?.companies_count || 0}</div>
          </div>
        </div>

        <div className="stat-card" data-testid="stat-accounts">
          <div className="stat-icon info">
            <Wallet size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-label">Active Accounts</div>
            <div className="stat-value">{stats?.accounts_count || 0}</div>
          </div>
        </div>

        <div className="stat-card" data-testid="stat-carbon">
          <div className="stat-icon success">
            <Leaf size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-label">Carbon Units</div>
            <div className="stat-value">{stats?.total_carbon_units || 0}</div>
          </div>
        </div>

        <div className="stat-card" data-testid="stat-offset">
          <div className="stat-icon warning">
            <TrendingUp size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-label">Offset Units</div>
            <div className="stat-value">{stats?.total_offset_units || 0}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Recent Transactions</h2>
        </div>
        <div className="card-content">
          {recentTransactions.length === 0 ? (
            <div className="empty-state">
              <ArrowLeftRight className="empty-state-icon" />
              <h3 className="empty-state-title">No transactions yet</h3>
              <p className="empty-state-text">Transactions will appear here once units are transferred.</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table" data-testid="recent-transactions-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Quantity</th>
                    <th>Unit Type</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <span className={`badge badge-${tx.transaction_type === 'internal' ? 'primary' : 'info'}`}>
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td>{tx.from_company_name}</td>
                      <td>{tx.to_company_name}</td>
                      <td className="font-mono">{tx.quantity}</td>
                      <td>
                        <span className={`badge badge-${tx.unit_type === 'carbon' ? 'primary' : 'success'}`}>
                          {tx.unit_type}
                        </span>
                      </td>
                      <td className="text-muted">
                        {new Date(tx.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
