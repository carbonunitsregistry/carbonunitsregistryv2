import { useState, useEffect } from "react";
import axios from "axios";
import { Send, ArrowRight, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Transfers() {
  const [accounts, setAccounts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [tab, setTab] = useState("internal");
  
  // Internal transfer state
  const [internalForm, setInternalForm] = useState({
    from_account_id: "",
    to_account_id: "",
    quantity: 1
  });
  
  // External transfer state
  const [externalForm, setExternalForm] = useState({
    from_account_id: "",
    recipient_bin: "",
    to_account_id: "",
    quantity: 1
  });
  const [recipientCompany, setRecipientCompany] = useState(null);
  const [recipientAccounts, setRecipientAccounts] = useState([]);
  const [searchingRecipient, setSearchingRecipient] = useState(false);
  
  const [errors, setErrors] = useState({});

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

  const getCompanyAccounts = (companyId) => {
    return accounts.filter(a => a.company_id === companyId);
  };

  const getAccountsByType = (accountType) => {
    return accounts.filter(a => a.account_type === accountType);
  };

  const getSelectedFromAccount = () => {
    return accounts.find(a => a.id === (tab === 'internal' ? internalForm.from_account_id : externalForm.from_account_id));
  };

  // Internal transfer validation
  const validateInternalForm = () => {
    const newErrors = {};
    if (!internalForm.from_account_id) newErrors.from_account_id = "Select source account";
    if (!internalForm.to_account_id) newErrors.to_account_id = "Select destination account";
    if (internalForm.from_account_id === internalForm.to_account_id) {
      newErrors.to_account_id = "Cannot transfer to the same account";
    }
    const fromAccount = accounts.find(a => a.id === internalForm.from_account_id);
    if (fromAccount && fromAccount.balance < internalForm.quantity) {
      newErrors.quantity = "Insufficient balance";
    }
    if (!internalForm.quantity || internalForm.quantity < 1) {
      newErrors.quantity = "Quantity must be at least 1";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // External transfer validation
  const validateExternalForm = () => {
    const newErrors = {};
    if (!externalForm.from_account_id) newErrors.from_account_id = "Select source account";
    if (!externalForm.recipient_bin) newErrors.recipient_bin = "Enter recipient BIN";
    if (!recipientCompany) newErrors.recipient_bin = "Recipient company not found";
    if (!externalForm.to_account_id) newErrors.to_account_id = "Select destination account";
    const fromAccount = accounts.find(a => a.id === externalForm.from_account_id);
    if (fromAccount && fromAccount.balance < externalForm.quantity) {
      newErrors.quantity = "Insufficient balance";
    }
    if (!externalForm.quantity || externalForm.quantity < 1) {
      newErrors.quantity = "Quantity must be at least 1";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInternalTransfer = async (e) => {
    e.preventDefault();
    if (!validateInternalForm()) return;

    setSubmitting(true);
    try {
      await axios.post(`${API}/transfers/internal`, internalForm);
      toast.success("Transfer completed successfully");
      setInternalForm({ from_account_id: "", to_account_id: "", quantity: 1 });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Transfer failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleExternalTransfer = async (e) => {
    e.preventDefault();
    if (!validateExternalForm()) return;

    setSubmitting(true);
    try {
      await axios.post(`${API}/transfers/external`, externalForm);
      toast.success("Transfer completed successfully");
      setExternalForm({ from_account_id: "", recipient_bin: "", to_account_id: "", quantity: 1 });
      setRecipientCompany(null);
      setRecipientAccounts([]);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Transfer failed");
    } finally {
      setSubmitting(false);
    }
  };

  const searchRecipient = async () => {
    if (!externalForm.recipient_bin || externalForm.recipient_bin.length !== 12) {
      toast.error("Please enter a valid 12-digit BIN");
      return;
    }

    setSearchingRecipient(true);
    try {
      const res = await axios.get(`${API}/companies/bin/${externalForm.recipient_bin}`);
      setRecipientCompany(res.data);
      
      // Get recipient's accounts matching the source account type
      const fromAccount = getSelectedFromAccount();
      const accountsRes = await axios.get(`${API}/accounts?company_id=${res.data.id}`);
      const filteredAccounts = accountsRes.data.filter(a => 
        !fromAccount || a.account_type === fromAccount.account_type
      );
      setRecipientAccounts(filteredAccounts);
      toast.success(`Found: ${res.data.name}`);
    } catch (error) {
      toast.error("Company not found");
      setRecipientCompany(null);
      setRecipientAccounts([]);
    } finally {
      setSearchingRecipient(false);
    }
  };

  const getInternalDestAccounts = () => {
    const fromAccount = accounts.find(a => a.id === internalForm.from_account_id);
    if (!fromAccount) return [];
    return accounts.filter(a => 
      a.company_id === fromAccount.company_id && 
      a.account_type === fromAccount.account_type &&
      a.id !== fromAccount.id
    );
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div data-testid="transfers-page">
      <div className="page-header">
        <h1 className="page-title">Transfers</h1>
        <p className="page-subtitle">Transfer units between accounts</p>
      </div>

      <div className="card">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full justify-start border-b rounded-none h-auto p-0">
            <TabsTrigger
              value="internal"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary"
              data-testid="tab-internal"
            >
              Internal Transfer
            </TabsTrigger>
            <TabsTrigger
              value="external"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary"
              data-testid="tab-external"
            >
              External Transfer
            </TabsTrigger>
          </TabsList>

          <TabsContent value="internal" className="p-6">
            <form onSubmit={handleInternalTransfer}>
              <p className="text-muted mb-4">Transfer units between accounts within the same company.</p>
              
              <div className="grid-2 mb-4">
                <div className="form-group">
                  <Label>From Account</Label>
                  <Select
                    value={internalForm.from_account_id}
                    onValueChange={(value) => setInternalForm({ ...internalForm, from_account_id: value, to_account_id: "" })}
                  >
                    <SelectTrigger data-testid="internal-from-select">
                      <SelectValue placeholder="Select source account" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.filter(a => a.balance > 0).map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                          {getCompanyName(account.company_id)} - {account.custom_name || account.account_number} ({account.account_type}) [Balance: {account.balance}]
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.from_account_id && <p className="form-error">{errors.from_account_id}</p>}
                </div>

                <div className="form-group">
                  <Label>To Account</Label>
                  <Select
                    value={internalForm.to_account_id}
                    onValueChange={(value) => setInternalForm({ ...internalForm, to_account_id: value })}
                    disabled={!internalForm.from_account_id}
                  >
                    <SelectTrigger data-testid="internal-to-select">
                      <SelectValue placeholder="Select destination account" />
                    </SelectTrigger>
                    <SelectContent>
                      {getInternalDestAccounts().map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                          {account.custom_name || account.account_number} ({account.account_type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.to_account_id && <p className="form-error">{errors.to_account_id}</p>}
                </div>
              </div>

              <div className="form-group" style={{ maxWidth: '200px' }}>
                <Label htmlFor="internal_quantity">Quantity</Label>
                <Input
                  id="internal_quantity"
                  type="number"
                  value={internalForm.quantity}
                  onChange={(e) => setInternalForm({ ...internalForm, quantity: parseInt(e.target.value) || 0 })}
                  min="1"
                  data-testid="internal-quantity-input"
                />
                {errors.quantity && <p className="form-error">{errors.quantity}</p>}
              </div>

              <Button type="submit" disabled={submitting} data-testid="internal-transfer-btn">
                <Send size={20} />
                {submitting ? "Transferring..." : "Transfer Units"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="external" className="p-6">
            <form onSubmit={handleExternalTransfer}>
              <p className="text-muted mb-4">Transfer units to another company.</p>
              
              <div className="form-group">
                <Label>From Account</Label>
                <Select
                  value={externalForm.from_account_id}
                  onValueChange={(value) => {
                    setExternalForm({ ...externalForm, from_account_id: value, to_account_id: "" });
                    setRecipientAccounts([]);
                  }}
                >
                  <SelectTrigger data-testid="external-from-select">
                    <SelectValue placeholder="Select source account" />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.filter(a => a.balance > 0).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {getCompanyName(account.company_id)} - {account.custom_name || account.account_number} ({account.account_type}) [Balance: {account.balance}]
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.from_account_id && <p className="form-error">{errors.from_account_id}</p>}
              </div>

              <div className="form-group">
                <Label htmlFor="recipient_bin">Recipient BIN</Label>
                <div className="flex gap-2">
                  <Input
                    id="recipient_bin"
                    value={externalForm.recipient_bin}
                    onChange={(e) => {
                      setExternalForm({ ...externalForm, recipient_bin: e.target.value.replace(/\D/g, '').slice(0, 12), to_account_id: "" });
                      setRecipientCompany(null);
                      setRecipientAccounts([]);
                    }}
                    placeholder="Enter 12-digit BIN"
                    maxLength={12}
                    data-testid="recipient-bin-input"
                  />
                  <Button type="button" variant="secondary" onClick={searchRecipient} disabled={searchingRecipient}>
                    <Search size={20} />
                    {searchingRecipient ? "Searching..." : "Search"}
                  </Button>
                </div>
                {errors.recipient_bin && <p className="form-error">{errors.recipient_bin}</p>}
              </div>

              {recipientCompany && (
                <div className="card mb-4" style={{ background: 'var(--primary-light)', border: 'none' }}>
                  <div className="card-content">
                    <div className="flex items-center gap-2">
                      <ArrowRight size={20} className="text-primary" />
                      <div>
                        <div className="font-semibold">{recipientCompany.name}</div>
                        <div className="text-small text-muted">BIN: {recipientCompany.bin}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {recipientAccounts.length > 0 && (
                <div className="form-group">
                  <Label>Recipient Account</Label>
                  <Select
                    value={externalForm.to_account_id}
                    onValueChange={(value) => setExternalForm({ ...externalForm, to_account_id: value })}
                  >
                    <SelectTrigger data-testid="external-to-select">
                      <SelectValue placeholder="Select recipient account" />
                    </SelectTrigger>
                    <SelectContent>
                      {recipientAccounts.map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                          {account.custom_name || account.account_number} ({account.account_type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.to_account_id && <p className="form-error">{errors.to_account_id}</p>}
                </div>
              )}

              <div className="form-group" style={{ maxWidth: '200px' }}>
                <Label htmlFor="external_quantity">Quantity</Label>
                <Input
                  id="external_quantity"
                  type="number"
                  value={externalForm.quantity}
                  onChange={(e) => setExternalForm({ ...externalForm, quantity: parseInt(e.target.value) || 0 })}
                  min="1"
                  data-testid="external-quantity-input"
                />
                {errors.quantity && <p className="form-error">{errors.quantity}</p>}
              </div>

              <Button type="submit" disabled={submitting || !recipientCompany} data-testid="external-transfer-btn">
                <Send size={20} />
                {submitting ? "Transferring..." : "Transfer Units"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
