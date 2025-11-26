import { useState, useEffect } from "react";
import axios from "axios";
import { Building2, Plus, Trash2, X } from "lucide-react";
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

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Companies() {
  const [companies, setCompanies] = useState([]);
  const [balances, setBalances] = useState({});
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ name: "", bin: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const fetchCompanies = async () => {
    try {
      const res = await axios.get(`${API}/companies`);
      setCompanies(res.data);
      
      // Fetch balances for each company
      const balancePromises = res.data.map(c => 
        axios.get(`${API}/companies/${c.id}/balances`).then(r => ({ id: c.id, ...r.data }))
      );
      const balanceResults = await Promise.all(balancePromises);
      const balanceMap = {};
      balanceResults.forEach(b => { balanceMap[b.id] = b; });
      setBalances(balanceMap);
    } catch (error) {
      toast.error("Failed to load companies");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) {
      newErrors.name = "Company name is required";
    }
    if (!formData.bin) {
      newErrors.bin = "BIN is required";
    } else if (!/^\d{12}$/.test(formData.bin)) {
      newErrors.bin = "BIN must consist of exactly 12 digits";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      await axios.post(`${API}/companies`, formData);
      toast.success("Company created successfully");
      setShowModal(false);
      setFormData({ name: "", bin: "" });
      fetchCompanies();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create company");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this company?")) return;
    
    try {
      await axios.delete(`${API}/companies/${id}`);
      toast.success("Company deleted successfully");
      fetchCompanies();
    } catch (error) {
      toast.error("Failed to delete company");
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div data-testid="companies-page">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Companies</h1>
          <p className="page-subtitle">Manage registered companies in the registry</p>
        </div>
        <Button onClick={() => setShowModal(true)} data-testid="add-company-btn">
          <Plus size={20} />
          Add Company
        </Button>
      </div>

      {companies.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <Building2 className="empty-state-icon" />
            <h3 className="empty-state-title">No companies registered</h3>
            <p className="empty-state-text">Get started by adding your first company.</p>
            <Button onClick={() => setShowModal(true)}>
              <Plus size={20} />
              Add Company
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid-3" data-testid="companies-grid">
          {companies.map((company) => (
            <div key={company.id} className="company-card" data-testid={`company-card-${company.id}`}>
              <div className="company-header">
                <div>
                  <h3 className="company-name">{company.name}</h3>
                  <p className="company-bin">BIN: {company.bin}</p>
                </div>
                <button
                  className="btn btn-icon btn-secondary"
                  onClick={() => handleDelete(company.id)}
                  data-testid={`delete-company-${company.id}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="company-balances">
                <div className="balance-item">
                  <div className="balance-label">Carbon Units</div>
                  <div className="balance-value">{balances[company.id]?.carbon_balance || 0}</div>
                </div>
                <div className="balance-item">
                  <div className="balance-label">Offset Units</div>
                  <div className="balance-value">{balances[company.id]?.offset_balance || 0}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent data-testid="add-company-modal">
          <DialogHeader>
            <DialogTitle>Add New Company</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="form-group">
                <Label htmlFor="name">Company Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter company name"
                  data-testid="company-name-input"
                />
                {errors.name && <p className="form-error">{errors.name}</p>}
              </div>
              <div className="form-group">
                <Label htmlFor="bin">Business Identification Number (BIN)</Label>
                <Input
                  id="bin"
                  value={formData.bin}
                  onChange={(e) => setFormData({ ...formData, bin: e.target.value.replace(/\D/g, '').slice(0, 12) })}
                  placeholder="Enter 12-digit BIN"
                  maxLength={12}
                  data-testid="company-bin-input"
                />
                {errors.bin && <p className="form-error">{errors.bin}</p>}
                <p className="form-helper">Must be exactly 12 digits</p>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} data-testid="submit-company-btn">
                {submitting ? "Creating..." : "Create Company"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
