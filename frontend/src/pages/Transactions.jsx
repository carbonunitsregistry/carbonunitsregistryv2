import { useState, useEffect } from "react";
import axios from "axios";
import { History, ArrowRightLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        const res = await axios.get(`${API}/transactions`);
        setTransactions(res.data);
      } catch (error) {
        toast.error("Failed to load transactions");
      } finally {
        setLoading(false);
      }
    };
    fetchTransactions();
  }, []);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div data-testid="transactions-page">
      <div className="page-header">
        <h1 className="page-title">Transaction History</h1>
        <p className="page-subtitle">Complete list of all transactions in the registry</p>
      </div>

      {transactions.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <History className="empty-state-icon" />
            <h3 className="empty-state-title">No transactions yet</h3>
            <p className="empty-state-text">Transactions will appear here once units are transferred.</p>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table className="data-table" data-testid="transactions-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>From</th>
                  <th></th>
                  <th>To</th>
                  <th>Units</th>
                  <th>Quantity</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} data-testid={`transaction-row-${tx.id}`}>
                    <td className="text-muted">
                      {new Date(tx.created_at).toLocaleString()}
                    </td>
                    <td>
                      <span className={`badge ${tx.transaction_type === 'internal' ? 'badge-primary' : 'badge-info'}`}>
                        {tx.transaction_type === 'internal' ? (
                          <><ArrowRightLeft size={12} className="mr-1" /> Internal</>
                        ) : (
                          <><ArrowRight size={12} className="mr-1" /> External</>
                        )}
                      </span>
                    </td>
                    <td>
                      <div className="font-medium">{tx.from_company_name}</div>
                    </td>
                    <td>
                      <ArrowRight size={16} className="text-muted" />
                    </td>
                    <td>
                      <div className="font-medium">{tx.to_company_name}</div>
                    </td>
                    <td>
                      <span className={`badge ${tx.unit_type === 'carbon' ? 'badge-primary' : 'badge-success'}`}>
                        {tx.unit_type}
                      </span>
                    </td>
                    <td className="font-mono">{tx.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
