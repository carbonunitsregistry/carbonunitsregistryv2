import { useState, useEffect } from "react";
import axios from "axios";
import { Wallet, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Accounts() {
  const [accounts, setAccounts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    company_id: "",
    account_type: "",
    custom_name: ""
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [filterCompany, setFilterCompany] = useState("");

  const fetchData = async () => {
    try {
      const [accountsRes, companiesRes] = await Promise.all([
        axios.get(`${API}/accounts`),
        axios.get(`${API}/companies`)
      ]);
      setAccounts(accountsRes.data);
      setCompanies(companiesRes.data);
    } catch (error) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getCompanyName = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    return company?.name || "Unknown";
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.company_id) {
      newErrors.company_id = "Please select a company";
    }
    if (!formData.account_type) {
      newErrors.account_type = "Please select account type";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      await axios.post(`${API}/accounts`, formData);
      toast.success("Account created successfully");
      setShowModal(false);
      setFormData({ company_id: "", account_type: "", custom_name: "" });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this account?")) return;
    
    try {
      await axios.delete(`${API}/accounts/${id}`);
      toast.success("Account deleted successfully");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete account");
    }
  };

  const filteredAccounts = filterCompany
    ? accounts.filter(a => a.company_id === filterCompany)
    : accounts;

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div data-testid="accounts-page">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Accounts</h1>
          <p className="page-subtitle">Manage carbon and offset unit accounts</p>
        </div>
        <Button onClick={() => setShowModal(true)} data-testid="add-account-btn">
          <Plus size={20} />
          Add Account
        </Button>
      </div>

      <div className="card mb-4">
        <div className="card-content">
          <div className="flex items-center gap-4">
            <Label>Filter by Company:</Label>
            <Select value={filterCompany} onValueChange={setFilterCompany}>
              <SelectTrigger className="w-64" data-testid="filter-company-select">
                <SelectValue placeholder="All Companies" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Companies</SelectItem>
                {companies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {filterCompany && filterCompany !== "all" && (
              <Button variant="outline" size="sm" onClick={() => setFilterCompany("")}>
                Clear Filter
              </Button>
            )}
          </div>
        </div>
      </div>

      {filteredAccounts.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <Wallet className="empty-state-icon" />
            <h3 className="empty-state-title">No accounts found</h3>
            <p className="empty-state-text">
              {filterCompany ? "No accounts for this company." : "Create your first account to get started."}
            </p>
            <Button onClick={() => setShowModal(true)}>
              <Plus size={20} />
              Add Account
            </Button>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table className="data-table" data-testid="accounts-table">
              <thead>
                <tr>
                  <th>Account Number</th>
                  <th>Custom Name</th>
                  <th>Company</th>
                  <th>Type</th>
                  <th>Balance</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map((account) => (
                  <tr key={account.id} data-testid={`account-row-${account.id}`}>
                    <td className="font-mono">{account.account_number}</td>
                    <td>{account.custom_name || "-"}</td>
                    <td>{getCompanyName(account.company_id)}</td>
                    <td>
                      <span className={`account-type-badge ${account.account_type}`}>
                        {account.account_type}
                      </span>
                    </td>
                    <td className="font-mono">{account.balance}</td>
                    <td className="text-muted">
                      {new Date(account.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <button
                        className="btn btn-icon btn-secondary btn-sm"
                        onClick={() => handleDelete(account.id)}
                        data-testid={`delete-account-${account.id}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent data-testid="add-account-modal">
          <DialogHeader>
            <DialogTitle>Create New Account</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="form-group">
                <Label>Company</Label>
                <Select
                  value={formData.company_id}
                  onValueChange={(value) => setFormData({ ...formData, company_id: value })}
                >
                  <SelectTrigger data-testid="company-select">
                    <SelectValue placeholder="Select a company" />
                  </SelectTrigger>
                  <SelectContent>
                    {companies.map((company) => (
                      <SelectItem key={company.id} value={company.id}>
                        {company.name} ({company.bin})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.company_id && <p className="form-error">{errors.company_id}</p>}
              </div>
              <div className="form-group">
                <Label>Account Type</Label>
                <Select
                  value={formData.account_type}
                  onValueChange={(value) => setFormData({ ...formData, account_type: value })}
                >
                  <SelectTrigger data-testid="account-type-select">
                    <SelectValue placeholder="Select account type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="carbon">Carbon Units Account</SelectItem>
                    <SelectItem value="offset">Offset Units Account</SelectItem>
                  </SelectContent>
                </Select>
                {errors.account_type && <p className="form-error">{errors.account_type}</p>}
              </div>
              <div className="form-group">
                <Label htmlFor="custom_name">Custom Name (Optional)</Label>
                <Input
                  id="custom_name"
                  value={formData.custom_name}
                  onChange={(e) => setFormData({ ...formData, custom_name: e.target.value })}
                  placeholder="E.g., Main Trading Account"
                  data-testid="custom-name-input"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} data-testid="submit-account-btn">
                {submitting ? "Creating..." : "Create Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
