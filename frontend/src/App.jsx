import { useState, useEffect } from 'react';
import {
  Droplet, Users, AlertTriangle, ClipboardList, Activity,
  PlusCircle, CheckCircle, ShieldAlert, Clock, FileText
} from 'lucide-react';

const API = 'http://localhost:5000/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stock, setStock] = useState([]);
  const [shortages, setShortages] = useState([]);
  const [expiring, setExpiring] = useState([]);
  const [donors, setDonors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [summary, setSummary] = useState([]);
  const [toast, setToast] = useState(null);

  const [donorForm, setDonorForm] = useState({
    Name: '', Gender: 'Male', DOB: '', BloodGroup: 'O+',
    PhoneNo: '', Email: '', Address: '', Location: ''
  });
  const [donationForm, setDonationForm] = useState({
    Donor_id: '', Bank_id: '201', DonationDate: new Date().toISOString().split('T')[0],
    Quantity_ml: 450, Hemoglobin: 13.5, components: ['Whole Blood']
  });
  const [requestForm, setRequestForm] = useState({
    Patient_id: '', Component: 'Whole Blood', UnitsRequired: 1,
    RequestDate: new Date().toISOString().split('T')[0], Priority: 'Normal'
  });
  const [issuingRequest, setIssuingRequest] = useState(null);
  const [compatibleUnits, setCompatibleUnits] = useState([]);
  const [selectedUnitId, setSelectedUnitId] = useState('');

  const showToast = (msg, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast(null), 4500);
  };

  const loadAllData = async () => {
    try {
      const endpoints = [
        'stock',
        'alerts/shortages',
        'alerts/expiring',
        'donors',
        'requests',
        'patients',
        'audit',
        'reports/collection-summary'
      ];
      const responses = await Promise.all(endpoints.map((ep) => fetch(`${API}/${ep}`)));
      const data = await Promise.all(responses.map((r) => r.json()));

      setStock(Array.isArray(data[0]) ? data[0] : []);
      setShortages(Array.isArray(data[1]) ? data[1] : []);
      setExpiring(Array.isArray(data[2]) ? data[2] : []);
      setDonors(Array.isArray(data[3]) ? data[3] : []);
      setRequests(Array.isArray(data[4]) ? data[4] : []);
      setPatients(Array.isArray(data[5]) ? data[5] : []);
      setAuditLogs(Array.isArray(data[6]) ? data[6] : []);
      setSummary(Array.isArray(data[7]) ? data[7] : []);

      const failedIdx = responses.findIndex((r) => !r.ok);
      if (failedIdx !== -1) {
        showToast(`API error on /${endpoints[failedIdx]}:${data[failedIdx]?.error || 'Check MySQL view/procedure'}`, true);
      }
    } catch (err) {
      showToast('Backend server on port 5000 is unreachable', true);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleRegisterDonor = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API}/donors`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(donorForm) }); const data = await res.json(); if (!res.ok) return showToast(data.error, true); showToast(data.message); setDonorForm({ Name: '', Gender: 'Male', DOB: '', BloodGroup: 'O+', PhoneNo: '', Email: '', Address: '', Location: '' }); loadAllData(); };  const toggleComponent = (comp) => { setDonationForm((prev) => { const exists = prev.components.includes(comp); return { ...prev, components: exists ? prev.components.filter((c) => c !== comp) : [...prev.components, comp] }; }); };  const handleRecordDonation = async (e) => { e.preventDefault(); const res = await fetch(`${API}/donations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(donationForm)
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error, true);
    showToast(data.message);
    loadAllData();
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API}/requests`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(requestForm) }); const data = await res.json(); if (!res.ok) return showToast(data.error, true); showToast(data.message); loadAllData(); };  const openIssueModal = async (reqObj) => { setIssuingRequest(reqObj); setSelectedUnitId(''); const res = await fetch(`${API}/requests/${reqObj.Request_id}/compatible-units`); const units = await res.json(); const safeUnits = Array.isArray(units) ? units : []; setCompatibleUnits(safeUnits); if (safeUnits.length > 0) setSelectedUnitId(safeUnits[0].Unit_id); };  const handleIssueUnit = async () => { if (!selectedUnitId) return showToast('Select a compatible unit first', true); const res = await fetch(`${API}/issues`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Request_id: issuingRequest.Request_id,
        Unit_id: Number(selectedUnitId),
        IssueDate: new Date().toISOString().split('T')[0]
      })
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error, true);
    showToast(data.message);
    setIssuingRequest(null);
    loadAllData();
  };

  const totalUnits = stock.reduce((acc, row) => acc + Number(row.AvailableUnits || 0), 0);
  const pendingRequests = requests.filter((r) => r.Status === 'Pending' || r.Status === 'Partially Fulfilled').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-red-700 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Droplet className="w-7 h-7 fill-white" />
            <h1 className="text-xl font-bold tracking-tight">BloodBank DBMS Portal</h1>
          </div>
          <nav className="flex flex-wrap gap-2 text-sm font-medium">
            {[
              { id: 'dashboard', label: 'Dashboard & Stock', icon: Activity },
              { id: 'donations', label: 'Donors & Donations', icon: Users },
              { id: 'requests', label: 'Requests & Issuing', icon: ClipboardList },
              { id: 'audit', label: 'Audit & Reports', icon: FileText }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
                    activeTab === tab.id ? 'bg-white text-red-700 font-semibold' : 'hover:bg-red-600'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-5 py-3 rounded-lg shadow-lg text-white font-medium flex items-center gap-2 ${
          toast.isError ? 'bg-red-600' : 'bg-emerald-600'
        }`}>
          {toast.isError ? <ShieldAlert className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
          <span>{toast.msg}</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {activeTab === 'dashboard' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Available Valid Units</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{totalUnits}</p>
              </div>
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Registered Donors</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{donors.length}</p>
              </div>
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Open Blood Requests</p>
                <p className="text-3xl font-bold text-amber-600 mt-1">{pendingRequests}</p>
              </div>
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Shortage Blood Groups</p>
                <p className="text-3xl font-bold text-red-600 mt-1">{shortages.length}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5 text-red-600" /> Critical Shortage Alerts (&lt; 2 Units)
                </h2>
                {shortages.length === 0 ? (
                  <p className="text-sm text-emerald-600">All blood groups have adequate stock.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {shortages.map((s) => (
                      <span key={s.BloodGroup} className="px-3 py-1.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm font-semibold">
                        {s.BloodGroup}: {s.AvailableUnits} unit(s)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-3">
                  <Clock className="w-5 h-5 text-amber-600" /> Expiring Within 30 Days (FEFO Priority)
                </h2>
                {expiring.length === 0 ? (
                  <p className="text-sm text-slate-500">No units expiring in the next 30 days.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs uppercase bg-slate-100 text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Unit</th>
                          <th className="px-3 py-2">Group</th>
                          <th className="px-3 py-2">Component</th>
                          <th className="px-3 py-2">Expiry</th>
                          <th className="px-3 py-2">Days Left</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {expiring.map((u) => (
                          <tr key={u.Unit_id}>
                            <td className="px-3 py-2 font-medium">#{u.Unit_id}</td>
                            <td className="px-3 py-2 font-bold text-red-600">{u.BloodGroup}</td>
                            <td className="px-3 py-2">{u.Component}</td>
                            <td className="px-3 py-2">{u.ExpiryDate}</td>
                            <td className="px-3 py-2 font-semibold text-amber-600">{u.DaysLeft}d</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <h2 className="font-bold text-slate-800 mb-3">Live Inventory by Blood Bank (BLOOD_STOCK_VIEW)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Bank ID</th>
                      <th className="px-4 py-2.5">Blood Bank Name</th>
                      <th className="px-4 py-2.5">Blood Group</th>
                      <th className="px-4 py-2.5">Available Valid Units</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {stock.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">{row.Bank_id}</td>
                        <td className="px-4 py-2.5 font-medium">{row.BankName}</td>
                        <td className="px-4 py-2.5">
                          <span className="px-2.5 py-0.5 bg-red-100 text-red-700 font-bold rounded">{row.BloodGroup}</span>
                        </td>
                        <td className="px-4 py-2.5 font-semibold">{row.AvailableUnits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === 'donations' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleRecordDonation} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
                <h2 className="font-bold text-slate-800 flex items-center gap-2">
                  <PlusCircle className="w-5 h-5 text-red-600" /> Record New Donation (Enforces 90-Day Trigger)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <label className="block font-medium mb-1">Donor</label>
                    <select
                      required
                      value={donationForm.Donor_id}
                      onChange={(e) => setDonationForm({ ...donationForm, Donor_id: e.target.value })}
                      className="w-full border rounded-lg p-2"
                    >
                      <option value="">-- Select Donor --</option>
                      {donors.map((d) => (
                        <option key={d.Donor_id} value={d.Donor_id}>
                          #{d.Donor_id} {d.Name} ({d.BloodGroup})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Blood Bank</label>
                    <select
                      value={donationForm.Bank_id}
                      onChange={(e) => setDonationForm({ ...donationForm, Bank_id: e.target.value })}
                      className="w-full border rounded-lg p-2"
                    >
                      <option value="201">201 - Lifeline Blood Bank</option>
                      <option value="202">202 - Sanjeevani Blood Bank</option>
                      <option value="203">203 - City Blood Centre</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Donation Date</label>
                    <input
                      type="date"
                      required
                      value={donationForm.DonationDate}
                      onChange={(e) => setDonationForm({ ...donationForm, DonationDate: e.target.value })}
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Quantity (300 - 500 ml)</label>
                    <input
                      type="number"
                      min="300"
                      max="500"
                      required
                      value={donationForm.Quantity_ml}
                      onChange={(e) => setDonationForm({ ...donationForm, Quantity_ml: Number(e.target.value) })}
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Hemoglobin (&ge; 12.5 g/dL)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="12.5"
                      required
                      value={donationForm.Hemoglobin}
                      onChange={(e) => setDonationForm({ ...donationForm, Hemoglobin: Number(e.target.value) })}
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Split Into Blood Units:</label>
                  <div className="flex flex-wrap gap-3 text-sm">
                    {['Whole Blood', 'RBC', 'Plasma', 'Platelets'].map((comp) => (
                      <label key={comp} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={donationForm.components.includes(comp)}
                          onChange={() => toggleComponent(comp)}
                        />
                        {comp}
                      </label>
                    ))}
                  </div>
                </div>
                <button type="submit" className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-2 rounded-lg">
                  Save Donation & Stock Units
                </button>
              </form>

              <form onSubmit={handleRegisterDonor} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
                <h2 className="font-bold text-slate-800 flex items-center gap-2">
                  <Users className="w-5 h-5 text-red-600" /> Register New Donor
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <input
                    placeholder="Full Name"
                    required
                    value={donorForm.Name}
                    onChange={(e) => setDonorForm({ ...donorForm, Name: e.target.value })}
                    className="border rounded-lg p-2"
                  />
                  <select
                    value={donorForm.Gender}
                    onChange={(e) => setDonorForm({ ...donorForm, Gender: e.target.value })}
                    className="border rounded-lg p-2"
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                  <input
                    type="date"
                    required
                    value={donorForm.DOB}
                    onChange={(e) => setDonorForm({ ...donorForm, DOB: e.target.value })}
                    className="border rounded-lg p-2"
                  />
                  <select
                    value={donorForm.BloodGroup}
                    onChange={(e) => setDonorForm({ ...donorForm, BloodGroup: e.target.value })}
                    className="border rounded-lg p-2"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg}>{bg}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Phone Number"
                    required
                    value={donorForm.PhoneNo}
                    onChange={(e) => setDonorForm({ ...donorForm, PhoneNo: e.target.value })}
                    className="border rounded-lg p-2"
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    required
                    value={donorForm.Email}
                    onChange={(e) => setDonorForm({ ...donorForm, Email: e.target.value })}
                    className="border rounded-lg p-2"
                  />
                  <input
                    placeholder="Address"
                    value={donorForm.Address}
                    onChange={(e) => setDonorForm({ ...donorForm, Address: e.target.value })}
                    className="border rounded-lg p-2"
                  />
                  <input
                    placeholder="Area / Location"
                    value={donorForm.Location}
                    onChange={(e) => setDonorForm({ ...donorForm, Location: e.target.value })}
                    className="border rounded-lg p-2"
                  />
                </div>
                <button type="submit" className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold py-2 rounded-lg">
                  Register Donor
                </button>
              </form>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <h2 className="font-bold text-slate-800 mb-3">Donor Directory & 90-Day Eligibility</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">ID</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Blood Group</th>
                      <th className="px-3 py-2">Location</th>
                      <th className="px-3 py-2">Last Donation</th>
                      <th className="px-3 py-2">Eligibility Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {donors.map((d) => {
                      const eligible = d.DaysSinceLast === null || d.DaysSinceLast >= 90;
                      return (
                        <tr key={d.Donor_id}>
                          <td className="px-3 py-2">{d.Donor_id}</td>
                          <td className="px-3 py-2 font-medium">{d.Name}</td>
                          <td className="px-3 py-2 font-bold text-red-600">{d.BloodGroup}</td>
                          <td className="px-3 py-2">{d.Location}</td>
                          <td className="px-3 py-2">{d.LastDonation || 'Never'}</td>
                          <td className="px-3 py-2">
                            {eligible ? (
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded text-xs font-semibold">Eligible</span>
                            ) : (
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs font-semibold">
                                Wait {90 - d.DaysSinceLast}d
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'requests' && (
          <div className="space-y-6">
            <form onSubmit={handleCreateRequest} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
              <h2 className="font-bold text-slate-800">Create Hospital Blood Request</h2>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-sm">
                <select
                  required
                  value={requestForm.Patient_id}
                  onChange={(e) => setRequestForm({ ...requestForm, Patient_id: e.target.value })}
                  className="border rounded-lg p-2 sm:col-span-2"
                >
                  <option value="">-- Select Patient --</option>
                  {patients.map((p) => (
                    <option key={p.Patient_id} value={p.Patient_id}>
                      #{p.Patient_id} {p.Name} ({p.BloodGroup}) - {p.HospitalName}
                    </option>
                  ))}
                </select>
                <select
                  value={requestForm.Component}
                  onChange={(e) => setRequestForm({ ...requestForm, Component: e.target.value })}
                  className="border rounded-lg p-2"
                >
                  <option>Whole Blood</option>
                  <option>RBC</option>
                  <option>Plasma</option>
                  <option>Platelets</option>
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  value={requestForm.UnitsRequired}
                  onChange={(e) => setRequestForm({ ...requestForm, UnitsRequired: Number(e.target.value) })}
                  className="border rounded-lg p-2"
                />
                <select
                  value={requestForm.Priority}
                  onChange={(e) => setRequestForm({ ...requestForm, Priority: e.target.value })}
                  className="border rounded-lg p-2"
                >
                  <option>Normal</option>
                  <option>Urgent</option>
                </select>
              </div>
              <button type="submit" className="bg-red-600 hover:bg-red-700 text-white font-semibold px-5 py-2 rounded-lg text-sm">
                Submit Blood Request
              </button>
            </form>

            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <h2 className="font-bold text-slate-800 mb-3">Hospital Blood Requests</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Req ID</th>
                      <th className="px-3 py-2">Patient (Group)</th>
                      <th className="px-3 py-2">Hospital</th>
                      <th className="px-3 py-2">Component</th>
                      <th className="px-3 py-2">Units</th>
                      <th className="px-3 py-2">Priority</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {requests.map((r) => (
                      <tr key={r.Request_id}>
                        <td className="px-3 py-2 font-medium">#{r.Request_id}</td>
                        <td className="px-3 py-2">
                          {r.PatientName} <span className="font-bold text-red-600">({r.BloodGroup})</span>
                        </td>
                        <td className="px-3 py-2">{r.HospitalName}</td>
                        <td className="px-3 py-2">{r.Component}</td>
                        <td className="px-3 py-2 font-semibold">{r.UnitsIssued} / {r.UnitsRequired}</td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            r.Priority === 'Urgent' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'
                          }`}>{r.Priority}</span>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            r.Status === 'Fulfilled' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}>{r.Status}</span>
                        </td>
                        <td className="px-3 py-2">
                          {r.Status !== 'Fulfilled' && r.Status !== 'Cancelled' && (
                            <button
                              onClick={() => openIssueModal(r)}
                              className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-xs font-semibold"
                            >
                              Issue Unit
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {issuingRequest && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
                  <h3 className="text-lg font-bold">
                    Issue {issuingRequest.Component} for {issuingRequest.PatientName} ({issuingRequest.BloodGroup})
                  </h3>
                  {compatibleUnits.length === 0 ? (
                    <p className="text-sm text-red-600 font-medium">
                      No compatible valid {issuingRequest.Component} units available in stock.
                    </p>
                  ) : (
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Select Compatible Unit (Sorted by Earliest Expiry):
                      </label>
                      <select
                        value={selectedUnitId}
                        onChange={(e) => setSelectedUnitId(e.target.value)}
                        className="w-full border rounded-lg p-2 text-sm"
                      >
                        {compatibleUnits.map((u) => (
                          <option key={u.Unit_id} value={u.Unit_id}>
                            Unit #{u.Unit_id} ({u.BloodGroup}) - {u.BankName} - Expires {u.ExpiryDate} ({u.DaysLeft}d left)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setIssuingRequest(null)}
                      className="px-4 py-2 text-sm rounded-lg border hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    {compatibleUnits.length > 0 && (
                      <button
                        onClick={handleIssueUnit}
                        className="px-4 py-2 text-sm rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
                      >
                        Confirm Issue
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <h2 className="font-bold text-slate-800 mb-3">Request Audit Trail (Trigger Log)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Audit ID</th>
                      <th className="px-3 py-2">Req ID</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Status Change</th>
                      <th className="px-3 py-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {auditLogs.map((log) => (
                      <tr key={log.Audit_id}>
                        <td className="px-3 py-2">{log.Audit_id}</td>
                        <td className="px-3 py-2">#{log.Request_id}</td>
                        <td className="px-3 py-2 font-semibold">{log.ActionType}</td>
                        <td className="px-3 py-2">{log.OldStatus || 'NEW'} &rarr; {log.NewStatus || 'DELETED'}</td>
                        <td className="px-3 py-2 text-xs text-slate-500">{log.AuditTime}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <h2 className="font-bold text-slate-800 mb-3">Running Collection Summary (Stored Procedure Cursor)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Donation ID</th>
                      <th className="px-3 py-2">Quantity (ml)</th>
                      <th className="px-3 py-2">Running Total (ml)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {summary.map((row) => (
                      <tr key={row.Donation_id}>
                        <td className="px-3 py-2">#{row.Donation_id}</td>
                        <td className="px-3 py-2">{row.Quantity_ml} ml</td>
                        <td className="px-3 py-2 font-bold text-red-700">{row.RunningTotal_ml} ml</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}