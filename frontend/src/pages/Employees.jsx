import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Trash2, Check, X, Minus } from "lucide-react";
import { toast } from "sonner";
import { Modal, Row, inputCls } from "@/pages/Customers";

const empty = { name: "", phone: "", joining_date: new Date().toISOString().slice(0, 10), monthly_salary: 0 };

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [attendance, setAttendance] = useState([]);
  const [salary, setSalary] = useState([]);
  const [tab, setTab] = useState("list");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const load = async () => {
    const [e, a, s] = await Promise.all([
      api.get("/employees"),
      api.get(`/attendance?month=${month}`),
      api.get(`/salary/summary?month=${month}`),
    ]);
    setEmployees(e.data);
    setAttendance(a.data);
    setSalary(s.data);
  };
  useEffect(() => {
    load();
  }, [month]);

  const days = (() => {
    const [y, m] = month.split("-").map(Number);
    return new Date(y, m, 0).getDate();
  })();

  const getStatus = (eid, day) => {
    const dstr = `${month}-${String(day).padStart(2, "0")}`;
    return attendance.find((a) => a.employee_id === eid && a.date === dstr)?.status;
  };

  const cycle = async (eid, day) => {
    const dstr = `${month}-${String(day).padStart(2, "0")}`;
    const cur = getStatus(eid, day);
    const next = cur === "Present" ? "Half Day" : cur === "Half Day" ? "Absent" : "Present";
    await api.post("/attendance", { employee_id: eid, date: dstr, status: next });
    load();
  };

  const save = async () => {
    try {
      await api.post("/employees", { ...form, monthly_salary: Number(form.monthly_salary) });
      toast.success("Employee added");
      setOpen(false);
      setForm(empty);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  const paySalary = async (row) => {
    if (row.balance <= 0) return toast.info("Nothing to pay");
    const amt = Number(prompt(`Pay salary to ${row.name}. Balance: ${inr(row.balance)}`, row.balance));
    if (!amt) return;
    await api.post("/salary/pay", { employee_id: row.employee_id, month, amount: amt });
    toast.success("Salary paid");
    load();
  };

  return (
    <div className="space-y-6" data-testid="employees-page">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Employees</h1>
          <p className="text-sm text-slate-500 mt-1">Attendance and salary summary.</p>
        </div>
        <div className="flex gap-2 items-center">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
          />
          <button
            data-testid="btn-add-employee"
            onClick={() => {
              setForm(empty);
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Employee
          </button>
        </div>
      </div>

      <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit">
        {["list", "attendance", "salary"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            data-testid={`tab-${t}`}
            className={`px-4 h-9 rounded-md text-sm font-medium capitalize transition-colors ${
              tab === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "list" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {["Name", "Phone", "Joining", "Monthly Salary", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {employees.map((e) => (
                <tr key={e.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-slate-900">{e.name}</td>
                  <td className="px-4 py-3 text-slate-600">{e.phone}</td>
                  <td className="px-4 py-3 text-slate-600">{e.joining_date}</td>
                  <td className="px-4 py-3 text-slate-900 font-medium">{inr(e.monthly_salary)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={async () => {
                        if (window.confirm("Delete employee?")) {
                          await api.delete(`/employees/${e.id}`);
                          load();
                        }
                      }}
                      className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "attendance" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <div className="p-4 border-b border-slate-200 text-xs text-slate-500 flex gap-4">
            <span className="flex items-center gap-1"><Check className="w-3 h-3 text-emerald-600" /> Present</span>
            <span className="flex items-center gap-1"><Minus className="w-3 h-3 text-amber-600" /> Half Day</span>
            <span className="flex items-center gap-1"><X className="w-3 h-3 text-red-600" /> Absent</span>
            <span className="ml-auto">Click cell to cycle</span>
          </div>
          <table className="text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left sticky left-0 bg-slate-50 min-w-[160px]">Employee</th>
                {Array.from({ length: days }, (_, i) => (
                  <th key={i} className="px-1 py-2 text-center w-8 text-xs text-slate-500">
                    {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {employees.map((e) => (
                <tr key={e.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-medium text-slate-900 sticky left-0 bg-white">{e.name}</td>
                  {Array.from({ length: days }, (_, i) => {
                    const st = getStatus(e.id, i + 1);
                    const cls =
                      st === "Present"
                        ? "bg-emerald-100 text-emerald-700"
                        : st === "Half Day"
                        ? "bg-amber-100 text-amber-700"
                        : st === "Absent"
                        ? "bg-red-100 text-red-700"
                        : "bg-slate-50 text-slate-300 hover:bg-slate-100";
                    return (
                      <td key={i} className="p-0.5 text-center">
                        <button
                          onClick={() => cycle(e.id, i + 1)}
                          className={`w-7 h-7 rounded text-xs font-semibold transition-colors ${cls}`}
                        >
                          {st === "Present" ? "P" : st === "Half Day" ? "H" : st === "Absent" ? "A" : "·"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "salary" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {["Employee", "Salary", "Present", "Half", "Absent", "Payable", "Paid", "Balance", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {salary.map((r) => (
                <tr key={r.employee_id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-slate-900">{r.name}</td>
                  <td className="px-4 py-3">{inr(r.monthly_salary)}</td>
                  <td className="px-4 py-3 text-emerald-700">{r.present}</td>
                  <td className="px-4 py-3 text-amber-700">{r.half_day}</td>
                  <td className="px-4 py-3 text-red-700">{r.absent}</td>
                  <td className="px-4 py-3 font-medium">{inr(r.payable)}</td>
                  <td className="px-4 py-3 text-emerald-700">{inr(r.paid)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{inr(r.balance)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => paySalary(r)}
                      className="h-8 px-3 rounded-md bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                    >
                      Pay
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <Modal onClose={() => setOpen(false)} title="Add Employee" onSave={save} testIdSave="save-employee">
          <Row label="Name">
            <input data-testid="emp-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Phone">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Joining Date">
            <input type="date" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Monthly Salary">
            <input
              type="number"
              value={form.monthly_salary}
              onChange={(e) => setForm({ ...form, monthly_salary: e.target.value })}
              className={inputCls}
            />
          </Row>
        </Modal>
      )}
    </div>
  );
}
