import { useState, useEffect } from "react";
import axios from "axios";
import { Plus, Leaf } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Issuance() {
  const [accounts, setAccounts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    account_id: "",
    unit_type: "",
    year_issued: new Date().getFullYear(),
    year_expiration: "",
    quantity: 1
  });
  const [errors, setErrors] = useState({});

  const fetchData = async () => {
    try {
      const [accountsRes, companiesRes, unitsRes] = await Promise.all([
        axios.get(`${API}/accounts`),
        axios.get(`${API}/companies`),
        axios.get(`${API}/units`)
      ]);
      setAccounts(accountsRes.data);
      setCompanies(companiesRes.data);
      setUnits(unitsRes.data);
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

  const getFilteredAccounts = () => {
    if (!formData.unit_type) return accounts;
    const accountType = formData.unit_type === 'quota' ? 'carbon' : 'offset';
    return accounts.filter(a => a.account_type === accountType);
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.account_id) {
      newErrors.account_id = "Please select an account";
    }
    if (!formData.unit_type) {
      newErrors.unit_type = "Please select unit type";
    }
    if (!formData.year_issued || formData.year_issued < 2000 || formData.year_issued > 2100) {
      newErrors.year_issued = "Please enter a valid year (2000-2100)";
    }
    if (formData.year_expiration && (formData.year_expiration < formData.year_issued || formData.year_expiration > 2100)) {
      newErrors.year_expiration = "Expiration year must be after issuance year";
    }
    if (!formData.quantity || formData.quantity < 1 || formData.quantity > 10000) {
      newErrors.quantity = "Quantity must be between 1 and 10,000";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        year_expiration: formData.year_expiration ? parseInt(formData.year_expiration) : null,
        year_issued: parseInt(formData.year_issued),
        quantity: parseInt(formData.quantity)
      };
      await axios.post(`${API}/units`, payload);
      toast.success(`Successfully issued ${formData.quantity} units`);
      setFormData({
        account_id: "",
        unit_type: "",
        year_issued: new Date().getFullYear(),
        year_expiration: "",
        quantity: 1
      });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to issue units");
    } finally {
      setSubmitting(false);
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
    <div data-testid="issuance-page">
      <div className="page-header">
        <h1 className="page-title">Unit Issuance</h1>
        <p className="page-subtitle">Issue new carbon or offset units to accounts</p>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Issue New Units</h2>
          </div>
          <div className="card-content">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <Label>Unit Type</Label>
                <Select
                  value={formData.unit_type}
                  onValueChange={(value) => setFormData({ ...formData, unit_type: value, account_id: "" })}
                >
                  <SelectTrigger data-testid="unit-type-select">
                    <SelectValue placeholder="Select unit type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="quota">Quota (Carbon Units)</SelectItem>
                    <SelectItem value="offset">Offset Units</SelectItem>
                  </SelectContent>
                </Select>
                {errors.unit_type && <p className="form-error">{errors.unit_type}</p>}
                <p className="form-helper">
                  {formData.unit_type === 'quota' ? 'Issues to Carbon accounts' : formData.unit_type === 'offset' ? 'Issues to Offset accounts' : 'Select type first'}
                </p>
              </div>

              <div className="form-group">
                <Label>Destination Account</Label>
                <Select
                  value={formData.account_id}
                  onValueChange={(value) => setFormData({ ...formData, account_id: value })}
                >
                  <SelectTrigger data-testid="account-select">
                    <SelectValue placeholder="Select an account" />
                  </SelectTrigger>
                  <SelectContent>
                    {getFilteredAccounts().map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {getCompanyName(account.company_id)} - {account.custom_name || account.account_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.account_id && <p className="form-error">{errors.account_id}</p>}
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <Label htmlFor="year_issued">Year of Issuance</Label>
                  <Input
                    id="year_issued"
                    type="number"
                    value={formData.year_issued}
                    onChange={(e) => setFormData({ ...formData, year_issued: e.target.value })}
                    min="2000"
                    max="2100"
                    data-testid="year-issued-input"
                  />
                  {errors.year_issued && <p className="form-error">{errors.year_issued}</p>}
                </div>

                <div className="form-group">
                  <Label htmlFor="year_expiration">Year of Expiration (Optional)</Label>
                  <Input
                    id="year_expiration"
                    type="number"
                    value={formData.year_expiration}
                    onChange={(e) => setFormData({ ...formData, year_expiration: e.target.value })}
                    min="2000"
                    max="2100"
                    placeholder="N/A"
                    data-testid="year-expiration-input"
                  />
                  {errors.year_expiration && <p className="form-error">{errors.year_expiration}</p>}
                </div>
              </div>

              <div className="form-group">
                <Label htmlFor="quantity">Quantity</Label>
                <Input
                  id="quantity"
                  type="number"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  min="1"
                  max="10000"
                  data-testid="quantity-input"
                />
                {errors.quantity && <p className="form-error">{errors.quantity}</p>}
              </div>

              <Button type="submit" className="w-full" disabled={submitting} data-testid="issue-units-btn">
                <Plus size={20} />
                {submitting ? "Issuing..." : "Issue Units"}
              </Button>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recently Issued Units</h2>
          </div>
          <div className="card-content">
            {units.length === 0 ? (
              <div className="empty-state">
                <Leaf className="empty-state-icon" />
                <h3 className="empty-state-title">No units issued yet</h3>
                <p className="empty-state-text">Units will appear here after issuance.</p>
              </div>
            ) : (
              <div className="table-container" style={{ maxHeight: '400px', overflow: 'auto' }}>
                <table className="data-table" data-testid="units-table">
                  <thead>
                    <tr>
                      <th>Identifier</th>
                      <th>Type</th>
                      <th>Issued</th>
                      <th>Expires</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.slice(0, 20).map((unit) => (
                      <tr key={unit.id}>
                        <td className="font-mono text-small">{unit.unique_identifier}</td>
                        <td>
                          <span className={`badge badge-${unit.unit_type === 'quota' ? 'primary' : 'success'}`}>
                            {unit.unit_type}
                          </span>
                        </td>
                        <td>{unit.year_issued}</td>
                        <td>{unit.year_expiration || "N/A"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
