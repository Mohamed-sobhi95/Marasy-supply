import React, { useState, useEffect, useMemo } from 'react';
import {
    Calculator,
    TrendingUp,
    Wallet,
    Settings,
    Truck,
    Building2,
    DollarSign,
    BarChart3,
    CalendarDays,
    PlusCircle,
    Save,
    AlertCircle,
    Printer,
    FolderOpen,
    FilePlus2,
    Trash2,
    ArrowRight,
    LayoutDashboard
} from 'lucide-react';

// --- Constants & Initial Data ---
const PRODUCTS = [
    { id: 'gravel_3_4', name: 'بحص 3/4' },
    { id: 'gravel_3_8', name: 'بحص 3/8' },
    { id: 'gravel_3_16', name: 'بحص 3/16' },
    { id: 'sand', name: 'رمل' }
];

const INITIAL_CRUSHERS = [];

const PAYMENT_FREQUENCIES = [
    { id: 'weekly', name: 'أسبوعي (كل 7 أيام)', delayWeeks: 1 },
    { id: 'biweekly', name: 'كل أسبوعين (14 يوم)', delayWeeks: 2 },
    { id: 'monthly', name: 'شهري (30 يوم)', delayWeeks: 4 },
    { id: 'month_half', name: 'شهر ونصف (45 يوم)', delayWeeks: 6 },
    { id: 'two_months', name: 'شهرين (60 يوم)', delayWeeks: 8 }
];

const DEFAULT_VOLUMES = { gravel_3_4: 5000, gravel_3_8: 0, gravel_3_16: 0, sand: 2000 };
const DEFAULT_PRICES = { gravel_3_4: 38, gravel_3_8: 40, gravel_3_16: 41, sand: 30 };
const DEFAULT_PAYMENT_TERMS = { frequency: 'monthly', basePercentage: 80, settlementWeeks: 12 };

export default function App() {
    // --- View State ---
    const [appView, setAppView] = useState('dashboard'); // 'dashboard' or 'editor'
    const [activeTab, setActiveTab] = useState('operation');
    const [showPrintHint, setShowPrintHint] = useState(false);

    // --- Global Storage ---
    const [projects, setProjects] = useState([]);
    const [crushers, setCrushers] = useState([]);

    // Fetch initial data
    const fetchCrushers = async () => {
        try {
            const res = await fetch('/api/crushers');
            const data = await res.json();
            setCrushers(data);
            if (data.length > 0) setSelectedCrusherId(data[0].id);
        } catch (e) { console.error('Error fetching crushers', e); }
    };

    const fetchProjects = async () => {
        try {
            const res = await fetch('/api/projects');
            const data = await res.json();
            setProjects(data);
        } catch (e) { console.error('Error fetching projects', e); }
    };

    useEffect(() => {
        fetchCrushers();
        fetchProjects();
    }, []);

    // --- Active Project State ---
    const [activeProjectMeta, setActiveProjectMeta] = useState(null); // { id, name, createdAt }

    // Inputs State
    const [selectedCrusherId, setSelectedCrusherId] = useState(1);
    const [transportCost, setTransportCost] = useState(12);
    const [commission, setCommission] = useState(1);
    const [monthlyOpCosts, setMonthlyOpCosts] = useState(5000);
    const [volumes, setVolumes] = useState(DEFAULT_VOLUMES);
    const [sellingPrices, setSellingPrices] = useState(DEFAULT_PRICES);
    const [paymentTerms, setPaymentTerms] = useState(DEFAULT_PAYMENT_TERMS);

    // --- Calculations ---
    const results = useMemo(() => {
        const crusher = crushers.find(c => c.id === selectedCrusherId) || crushers[0];

        let totalVolume = 0;
        let totalRevenue = 0;
        let totalCrusherCost = 0;

        const productDetails = PRODUCTS.map(p => {
            const vol = volumes[p.id] || 0;
            const sellPrice = sellingPrices[p.id] || 0;
            const buyPrice = crusher?.prices[p.id] || 0;

            const rev = vol * sellPrice;
            const cost = vol * buyPrice;

            totalVolume += vol;
            totalRevenue += rev;
            totalCrusherCost += cost;

            return { id: p.id, name: p.name, vol, rev, cost, margin: sellPrice - buyPrice };
        });

        const totalTransportCost = totalVolume * (transportCost || 0);
        const totalCommission = totalVolume * (commission || 0);
        const totalDirectCosts = totalCrusherCost + totalTransportCost + totalCommission;
        const totalCosts = totalDirectCosts + (monthlyOpCosts || 0);

        const netProfit = totalRevenue - totalCosts;
        const profitPerTon = totalVolume > 0 ? netProfit / totalVolume : 0;
        const roi = totalCosts > 0 ? (netProfit / totalCosts) * 100 : 0;

        let timeline = [];
        let runningBalance = 0;
        let minBalance = 0;
        let maxCashGapWeek = 0;

        const freqObj = PAYMENT_FREQUENCIES.find(f => f.id === paymentTerms.frequency) || PAYMENT_FREQUENCIES[2];
        const delay = freqObj.delayWeeks;

        const weeklyRevenue = totalRevenue / 4;
        const weeklyCrusherCost = totalCrusherCost / 4;
        const weeklyTransport = totalTransportCost / 4;
        const weeklyCommission = totalCommission / 4;
        const weeklyOp = (monthlyOpCosts || 0) / 4;

        const basePct = (paymentTerms.basePercentage || 0) / 100;
        const settlementPct = 1 - basePct;

        for (let w = 1; w <= 16; w++) {
            let inCustomer = 0;
            let outCrusher = 0;
            let outTransport = 0;
            let outCommission = 0;
            let outOp = 0;
            let notes = [];

            if (w <= 4) {
                outCrusher += weeklyCrusherCost;
                outOp += weeklyOp;
                notes.push('شراء كاش + تشغيل');
            }

            if (w > delay && w <= delay + 4) {
                inCustomer += weeklyRevenue * basePct;
                outTransport += weeklyTransport * basePct;
                outCommission += weeklyCommission * basePct;
                notes.push(`تحصيل وسداد (${paymentTerms.basePercentage}%)`);
            }

            if (settlementPct > 0) {
                if (w === paymentTerms.settlementWeeks) {
                    inCustomer += totalRevenue * settlementPct;
                    outTransport += totalTransportCost * settlementPct;
                    outCommission += totalCommission * settlementPct;
                    notes.push(`تصفية نهائية (${Math.round(settlementPct * 100)}%)`);
                }
            }

            const totalIn = inCustomer;
            const totalOut = outCrusher + outTransport + outCommission + outOp;

            runningBalance += (totalIn - totalOut);
            if (runningBalance < minBalance) {
                minBalance = runningBalance;
                maxCashGapWeek = w;
            }

            if (totalIn > 0 || totalOut > 0 || w <= 4) {
                timeline.push({
                    week: w, inCustomer, outCrusher, outTransport, outCommission, outOp,
                    totalIn, totalOut, balance: runningBalance, notes: notes.join(' + ')
                });
            }
        }

        return {
            totalVolume, totalRevenue, totalCrusherCost, totalTransportCost, totalCommission,
            totalCosts, netProfit, profitPerTon, roi, productDetails, timeline,
            requiredLiquidity: Math.abs(minBalance), maxCashGapWeek
        };
    }, [crushers, selectedCrusherId, transportCost, commission, monthlyOpCosts, volumes, sellingPrices, paymentTerms]);

    // --- Handlers ---
    const handleVolumeChange = (id, val) => setVolumes(prev => ({ ...prev, [id]: Number(val) }));
    const handlePriceChange = (id, val) => setSellingPrices(prev => ({ ...prev, [id]: Number(val) }));

    const handleCrusherPriceChange = async (crusherId, productId, val) => {
        const crusher = crushers.find(c => c.id === crusherId);
        if (!crusher) return;
        
        const updatedPrices = { ...crusher.prices, [productId]: Number(val) };
        setCrushers(prev => prev.map(c => c.id === crusherId ? { ...c, prices: updatedPrices } : c));

        try {
            await fetch(`/api/crushers/${crusherId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: crusher.name, prices: updatedPrices })
            });
        } catch (e) { console.error('Error updating crusher', e); }
    };

    const handleAddCrusher = async () => {
        const name = prompt("أدخل اسم الكسارة الجديدة:");
        if (!name) return;
        
        const newPrices = { gravel_3_4: 20, gravel_3_8: 20, gravel_3_16: 20, sand: 15 };
        try {
            const res = await fetch('/api/crushers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, prices: newPrices })
            });
            const data = await res.json();
            setCrushers(prev => [...prev, data]);
        } catch (e) { console.error('Error adding crusher', e); }
    };

    const handleDeleteCrusher = async (id) => {
        if (!window.confirm("هل أنت متأكد من حذف هذه الكسارة؟")) return;
        try {
            await fetch(`/api/crushers/${id}`, { method: 'DELETE' });
            setCrushers(prev => {
                const nextCrushers = prev.filter(c => c.id !== id);
                if (selectedCrusherId === id && nextCrushers.length > 0) {
                    setSelectedCrusherId(nextCrushers[0].id);
                }
                return nextCrushers;
            });
        } catch (e) { console.error('Error deleting crusher', e); }
    };
    
    const handleUpdateCrusherName = async (id, newName) => {
        const crusher = crushers.find(c => c.id === id);
        if (!crusher || !newName || crusher.name === newName) return;
        
        try {
            await fetch(`/api/crushers/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newName, prices: crusher.prices })
            });
        } catch (e) { console.error('Error updating crusher name', e); }
    };

    const handlePrintClick = () => {
        try { window.print(); } catch (e) { console.error("Print blocked", e); }
        setShowPrintHint(true);
        setTimeout(() => setShowPrintHint(false), 8000);
    };

    // --- Project Management Functions ---
    const loadProject = (project) => {
        setActiveProjectMeta({ id: project.id, name: project.name, createdAt: project.createdAt });
        setSelectedCrusherId(project.data.selectedCrusherId);
        setTransportCost(project.data.transportCost);
        setCommission(project.data.commission);
        setMonthlyOpCosts(project.data.monthlyOpCosts);
        setVolumes(project.data.volumes);
        setSellingPrices(project.data.sellingPrices);
        setPaymentTerms(project.data.paymentTerms);

        setActiveTab('operation');
        setAppView('editor');
    };

    const startNewProject = () => {
        setActiveProjectMeta(null);
        setSelectedCrusherId(crushers[0]?.id || 1);
        setTransportCost(12);
        setCommission(1);
        setMonthlyOpCosts(5000);
        setVolumes(DEFAULT_VOLUMES);
        setSellingPrices(DEFAULT_PRICES);
        setPaymentTerms(DEFAULT_PAYMENT_TERMS);

        setActiveTab('operation');
        setAppView('editor');
    };

    const saveProject = async () => {
        let projectName = activeProjectMeta?.name;

        if (!activeProjectMeta) {
            projectName = prompt("أدخل اسماً لهذا المشروع (مثال: توريد مشروع المستشفى):");
            if (!projectName) return; // User cancelled
        }

        const currentData = {
            selectedCrusherId, transportCost, commission, monthlyOpCosts,
            volumes, sellingPrices, paymentTerms
        };

        const newProject = {
            id: activeProjectMeta?.id || Date.now().toString(),
            name: projectName,
            createdAt: activeProjectMeta?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            data: currentData,
            summary: {
                volume: results.totalVolume,
                profit: results.netProfit,
                liquidity: results.requiredLiquidity
            }
        };

        try {
            await fetch('/api/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newProject)
            });
            
            setProjects(prev => {
                const exists = prev.find(p => p.id === newProject.id);
                return exists
                    ? prev.map(p => p.id === newProject.id ? newProject : p)
                    : [newProject, ...prev];
            });

            setActiveProjectMeta({ id: newProject.id, name: newProject.name, createdAt: newProject.createdAt });
            alert("تم حفظ المشروع بنجاح!");
        } catch (e) {
            console.error('Error saving project', e);
            alert("حدث خطأ أثناء حفظ المشروع.");
        }
    };

    const deleteProject = async (id, e) => {
        e.stopPropagation();
        if (window.confirm("هل أنت متأكد من حذف هذا المشروع نهائياً؟")) {
            try {
                await fetch(`/api/projects/${id}`, { method: 'DELETE' });
                setProjects(prev => prev.filter(p => p.id !== id));
            } catch (err) {
                console.error('Error deleting project', err);
            }
        }
    };

    // --- Helper Components ---
    const Card = ({ title, value, icon: Icon, colorClass, subtitle }) => (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center justify-between">
            <div>
                <p className="text-sm text-gray-500 font-medium mb-1">{title}</p>
                <h3 className={`text-2xl font-bold ${colorClass}`}>
                    {typeof value === 'number' && !isNaN(value) ? value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : (value || 0)}
                </h3>
                {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
            </div>
            <div className={`p-3 rounded-lg ${colorClass.replace('text-', 'bg-').replace('600', '100').replace('500', '100')}`}>
                <Icon className={`w-6 h-6 ${colorClass}`} />
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 text-gray-800 font-sans" dir="rtl">

            {/* Dynamic Header */}
            <header className="bg-slate-900 text-white shadow-md sticky top-0 z-10 print:hidden">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-3">
                            <div className="bg-blue-600 p-2 rounded-lg cursor-pointer hover:bg-blue-500 transition-colors" onClick={() => setAppView('dashboard')} title="العودة للرئيسية">
                                <Truck className="w-6 h-6" />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold flex items-center gap-2">
                                    إدارة عمليات التوريد
                                    {appView === 'editor' && activeProjectMeta && (
                                        <span className="text-sm bg-slate-800 px-2 py-1 rounded text-blue-300 font-normal">
                                            / {activeProjectMeta.name}
                                        </span>
                                    )}
                                    {appView === 'editor' && !activeProjectMeta && (
                                        <span className="text-sm bg-slate-800 px-2 py-1 rounded text-orange-300 font-normal">
                                            / مشروع جديد (غير محفوظ)
                                        </span>
                                    )}
                                </h1>
                                <p className="text-xs text-slate-400">مجموعة مراسي الديار</p>
                            </div>
                        </div>

                        {appView === 'editor' && (
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setActiveTab('operation')}
                                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === 'operation' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                                >
                                    <Calculator className="w-4 h-4 inline-block ml-1" />
                                    العمليات
                                </button>
                                <button
                                    onClick={() => setActiveTab('crushers')}
                                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === 'crushers' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                                >
                                    <Settings className="w-4 h-4 inline-block ml-1" />
                                    الكسارات
                                </button>

                                <div className="w-px h-6 bg-slate-700 mx-2 self-center"></div>

                                <button
                                    onClick={saveProject}
                                    className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-md flex items-center text-sm font-medium transition-colors shadow-sm"
                                >
                                    <Save className="w-4 h-4 ml-2" />
                                    حفظ المشروع
                                </button>
                            </div>
                        )}

                        {appView === 'dashboard' && (
                            <button
                                onClick={startNewProject}
                                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-md flex items-center text-sm font-medium transition-colors shadow-sm"
                            >
                                <FilePlus2 className="w-4 h-4 ml-2" />
                                إنشاء مشروع جديد
                            </button>
                        )}
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

                {/* ================= DASHBOARD VIEW ================= */}
                {appView === 'dashboard' && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-end border-b pb-4">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-800 flex items-center">
                                    <LayoutDashboard className="w-6 h-6 ml-2 text-blue-600" />
                                    محفظة المشاريع والدراسات
                                </h2>
                                <p className="text-gray-500 text-sm mt-1">إدارة دراسات الجدوى والتدفقات النقدية لعمليات التوريد</p>
                            </div>
                        </div>

                        {projects.length === 0 ? (
                            <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center">
                                <FolderOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                                <h3 className="text-lg font-bold text-gray-700 mb-2">لا يوجد مشاريع محفوظة بعد</h3>
                                <p className="text-gray-500 mb-6 max-w-md mx-auto">قم بإنشاء دراسة جديدة لحساب ربحية التوريد واحتياجات السيولة وحفظها هنا للرجوع إليها لاحقاً.</p>
                                <button
                                    onClick={startNewProject}
                                    className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-blue-700 inline-flex items-center"
                                >
                                    <PlusCircle className="w-5 h-5 ml-2" />
                                    ابدأ مشروعك الأول
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {projects.map(project => (
                                    <div
                                        key={project.id}
                                        onClick={() => loadProject(project)}
                                        className="bg-white rounded-xl shadow-sm border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer group flex flex-col"
                                    >
                                        <div className="p-5 border-b border-gray-100 flex justify-between items-start">
                                            <div>
                                                <h3 className="font-bold text-lg text-slate-800 group-hover:text-blue-700 transition-colors">
                                                    {project.name}
                                                </h3>
                                                <p className="text-xs text-gray-400 mt-1">
                                                    أخر تعديل: {new Date(project.updatedAt || project.createdAt).toLocaleDateString('ar-SA')}
                                                </p>
                                            </div>
                                            <button
                                                onClick={(e) => deleteProject(project.id, e)}
                                                className="text-gray-400 hover:text-red-500 p-1"
                                                title="حذف المشروع"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <div className="p-5 flex-1 bg-gray-50/50">
                                            <div className="space-y-3 text-sm">
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">حجم التوريد:</span>
                                                    <span className="font-semibold">{(project.summary?.volume || 0).toLocaleString()} طن</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">الربح المتوقع:</span>
                                                    <span className={`font-semibold ${project.summary?.profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                                        {(project.summary?.profit || 0).toLocaleString()} ﷼
                                                    </span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500">السيولة المطلوبة (الفجوة):</span>
                                                    <span className="font-semibold text-orange-600">
                                                        {(project.summary?.liquidity || 0).toLocaleString()} ﷼
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-3 bg-blue-50 rounded-b-xl text-center text-blue-700 text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity flex justify-center items-center">
                                            فتح المشروع <ArrowRight className="w-4 h-4 mr-1" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ================= EDITOR VIEW ================= */}
                {appView === 'editor' && activeTab === 'operation' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                        {/* Right Column: Inputs */}
                        <div className="lg:col-span-4 space-y-6 print:hidden">

                            {/* Section 1: Basic Info */}
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                                <h2 className="text-lg font-bold border-b pb-3 mb-4 flex items-center text-slate-800">
                                    <Building2 className="w-5 h-5 ml-2 text-blue-600" />
                                    بيانات العملية الأساسية
                                </h2>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">مصدر المواد (الكسارة)</label>
                                        <select
                                            className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-gray-50 border p-2 text-sm"
                                            value={selectedCrusherId}
                                            onChange={(e) => setSelectedCrusherId(Number(e.target.value))}
                                        >
                                            {crushers.map(c => (
                                                <option key={c.id} value={c.id}>{c.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">تكلفة النقل (للطن)</label>
                                            <input
                                                type="number" min="0" step="0.5"
                                                className="w-full border-gray-300 rounded-md shadow-sm border p-2 text-sm"
                                                value={transportCost} onChange={(e) => setTransportCost(Number(e.target.value))}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">عمولة البائع (للطن)</label>
                                            <input
                                                type="number" min="0" step="0.5"
                                                className="w-full border-gray-300 rounded-md shadow-sm border p-2 text-sm"
                                                value={commission} onChange={(e) => setCommission(Number(e.target.value))}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">مصاريف تشغيلية شهرياً (ثابتة)</label>
                                        <input
                                            type="number" min="0"
                                            className="w-full border-gray-300 rounded-md shadow-sm border p-2 text-sm"
                                            value={monthlyOpCosts} onChange={(e) => setMonthlyOpCosts(Number(e.target.value))}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Volumes & Prices */}
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                                <h2 className="text-lg font-bold border-b pb-3 mb-4 flex items-center text-slate-800">
                                    <BarChart3 className="w-5 h-5 ml-2 text-emerald-600" />
                                    الكميات وأسعار البيع
                                </h2>

                                <div className="space-y-3">
                                    <div className="grid grid-cols-12 gap-2 text-xs font-semibold text-gray-500 text-center mb-1">
                                        <div className="col-span-4 text-right">المنتج</div>
                                        <div className="col-span-4">الكمية/طن</div>
                                        <div className="col-span-4">سعر البيع</div>
                                    </div>

                                    {PRODUCTS.map(p => (
                                        <div key={p.id} className="grid grid-cols-12 gap-2 items-center">
                                            <div className="col-span-4 text-sm font-medium">{p.name}</div>
                                            <div className="col-span-4">
                                                <input
                                                    type="number" min="0"
                                                    className="w-full border-gray-300 rounded-md shadow-sm border p-1.5 text-sm text-center"
                                                    value={volumes[p.id]} onChange={(e) => handleVolumeChange(p.id, e.target.value)}
                                                />
                                            </div>
                                            <div className="col-span-4 relative">
                                                <input
                                                    type="number" min="0" step="0.5"
                                                    className="w-full border-gray-300 rounded-md shadow-sm border p-1.5 pl-6 text-sm text-center font-bold text-blue-700"
                                                    value={sellingPrices[p.id]} onChange={(e) => handlePriceChange(p.id, e.target.value)}
                                                />
                                                <span className="absolute left-2 top-2 text-xs text-gray-400">﷼</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Section 3: Payment Terms */}
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 border-l-4 border-l-orange-400">
                                <h2 className="text-lg font-bold border-b pb-3 mb-4 flex items-center text-slate-800">
                                    <CalendarDays className="w-5 h-5 ml-2 text-orange-500" />
                                    نظام السداد والتحصيل
                                </h2>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">دورية السداد المنتظمة</label>
                                        <select
                                            className="w-full border-gray-300 rounded-md shadow-sm border p-2 text-sm bg-orange-50/30"
                                            value={paymentTerms.frequency}
                                            onChange={(e) => setPaymentTerms({ ...paymentTerms, frequency: e.target.value })}
                                        >
                                            {PAYMENT_FREQUENCIES.map(f => (
                                                <option key={f.id} value={f.id}>{f.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">نسبة السداد الدورية</label>
                                            <div className="relative">
                                                <input
                                                    type="number" min="10" max="100"
                                                    className="w-full border-gray-300 rounded-md shadow-sm border p-2 pl-6 text-sm"
                                                    value={paymentTerms.basePercentage}
                                                    onChange={(e) => setPaymentTerms({ ...paymentTerms, basePercentage: Number(e.target.value) })}
                                                />
                                                <span className="absolute left-2 top-2 text-gray-400">%</span>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">نسبة التصفية (الاحتجاز)</label>
                                            <input
                                                type="text" disabled
                                                className="w-full border-gray-200 rounded-md shadow-sm border p-2 text-sm bg-gray-100 text-gray-500"
                                                value={`${100 - paymentTerms.basePercentage}%`}
                                            />
                                        </div>
                                    </div>

                                    {paymentTerms.basePercentage < 100 && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">موعد التصفية النهائية (بعد كم أسبوع)</label>
                                            <input
                                                type="number" min="1"
                                                className="w-full border-gray-300 rounded-md shadow-sm border p-2 text-sm"
                                                value={paymentTerms.settlementWeeks}
                                                onChange={(e) => setPaymentTerms({ ...paymentTerms, settlementWeeks: Number(e.target.value) })}
                                            />
                                            <p className="text-xs text-gray-500 mt-1">يتم احتساب البداية من أول أسبوع توريد.</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                        </div>

                        {/* Left Column: Dashboards & Results */}
                        <div className="lg:col-span-8 space-y-6 print:col-span-12">

                            {/* Print Header */}
                            <div className="hidden print:block border-b-2 border-slate-800 pb-4 mb-6">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h1 className="text-2xl font-bold text-slate-900">تقرير العملية وتوقعات التدفق النقدي</h1>
                                        <p className="text-gray-500 mt-1 font-medium">مجموعة مراسي الديار - إدارة التوريد</p>
                                        {activeProjectMeta && <p className="text-blue-700 font-bold mt-1">المشروع: {activeProjectMeta.name}</p>}
                                    </div>
                                    <div className="text-left text-sm text-gray-600">
                                        <p>تاريخ التقرير: {new Date().toLocaleDateString('ar-SA')}</p>
                                        <p>الكسارة المعتمدة: {crushers.find(c => c.id === selectedCrusherId)?.name}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Action Bar */}
                            <div className="flex justify-between items-center mb-2 print:hidden">
                                <h2 className="text-xl font-bold text-slate-800">لوحة معلومات الإدارة</h2>
                                <div className="flex items-center gap-3">
                                    {showPrintHint && (
                                        <span className="text-xs text-orange-700 bg-orange-100 px-3 py-2 rounded-lg border border-orange-200 animate-pulse">
                                            بيئة المعاينة تمنع زر الطباعة. اضغط <strong>Ctrl + P</strong> 🖨️
                                        </span>
                                    )}
                                    <button
                                        onClick={handlePrintClick}
                                        className="bg-slate-800 text-white px-4 py-2 rounded-lg flex items-center text-sm font-medium hover:bg-slate-700 transition-colors shadow-sm"
                                    >
                                        <Printer className="w-4 h-4 ml-2" />
                                        طباعة / PDF
                                    </button>
                                </div>
                            </div>

                            {/* Print Only Summary Section */}
                            <div className="hidden print:block bg-white rounded-xl border border-gray-300 p-5 mb-4">
                                <h3 className="text-base font-bold mb-3 border-b pb-2 text-slate-800">معطيات العملية وتفاصيل التسعير (للطن)</h3>

                                <div className="grid grid-cols-3 gap-4 text-sm mb-4">
                                    <div><span className="text-gray-500">تكلفة النقل:</span> <strong>{transportCost} ﷼</strong></div>
                                    <div><span className="text-gray-500">عمولة البيع:</span> <strong>{commission} ﷼</strong></div>
                                    <div><span className="text-gray-500">المصاريف الثابتة:</span> <strong>{monthlyOpCosts} ﷼/شهر</strong></div>
                                    <div className="col-span-3"><span className="text-gray-500">نظام تحصيل العميل:</span> <strong>{PAYMENT_FREQUENCIES.find(f => f.id === paymentTerms.frequency)?.name} (بنسبة {paymentTerms.basePercentage}%)</strong></div>
                                </div>

                                <table className="w-full text-sm text-center border border-gray-200">
                                    <thead className="bg-gray-100 border-b border-gray-200">
                                        <tr>
                                            <th className="p-2 border-l border-gray-200">المنتج</th>
                                            <th className="p-2 border-l border-gray-200">الكمية المتوقعة (طن)</th>
                                            <th className="p-2 border-l border-gray-200">سعر الشراء (كاش)</th>
                                            <th className="p-2 border-l border-gray-200">سعر البيع (آجل)</th>
                                            <th className="p-2">هامش مساهمة الطن*</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {results.productDetails.filter(p => p.vol > 0).map(p => (
                                            <tr key={p.id}>
                                                <td className="p-2 border-l border-gray-200 font-bold">{p.name}</td>
                                                <td className="p-2 border-l border-gray-200">{p.vol.toLocaleString()}</td>
                                                <td className="p-2 border-l border-gray-200 text-red-600">{crushers.find(c => c.id === selectedCrusherId)?.prices[p.id]} ﷼</td>
                                                <td className="p-2 border-l border-gray-200 text-emerald-600">{sellingPrices[p.id]} ﷼</td>
                                                <td className="p-2 text-blue-600">{(sellingPrices[p.id] - crushers.find(c => c.id === selectedCrusherId)?.prices[p.id] - transportCost - commission)} ﷼</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                <p className="text-xs text-gray-400 mt-2">*هامش مساهمة الطن = سعر البيع - (سعر الشراء + النقل + العمولة)</p>
                            </div>

                            {/* KPIs Row */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <Card title="إجمالي الربح الشهري" value={results.netProfit} icon={TrendingUp} colorClass={results.netProfit >= 0 ? "text-emerald-600" : "text-red-600"} subtitle={`حجم العمل: ${(results.totalVolume || 0).toLocaleString()} طن`} />
                                <Card title="متوسط ربح الطن" value={results.profitPerTon} icon={Calculator} colorClass="text-blue-600" subtitle="بعد خصم كافة التكاليف" />
                                <Card title="السيولة المطلوبة" value={results.requiredLiquidity} icon={Wallet} colorClass="text-orange-600" subtitle={`أقصى عجز نقدي في الأسبوع ${results.maxCashGapWeek}`} />
                                <Card title="العائد على التكلفة (ROI)" value={`${(results.roi || 0).toFixed(1)}%`} icon={DollarSign} colorClass="text-purple-600" subtitle="هامش الربحية للمشروع" />
                            </div>

                            {/* Profitability Breakdown */}
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                                <h2 className="text-lg font-bold mb-4 text-slate-800">تحليل الربحية والتكاليف</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wider">هيكل التكاليف</h3>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center text-sm border-b pb-2"><span>تكلفة المواد (الكسارة)</span><span className="font-semibold text-gray-700">{(results.totalCrusherCost || 0).toLocaleString()} ﷼</span></div>
                                            <div className="flex justify-between items-center text-sm border-b pb-2"><span>تكلفة النقل</span><span className="font-semibold text-gray-700">{(results.totalTransportCost || 0).toLocaleString()} ﷼</span></div>
                                            <div className="flex justify-between items-center text-sm border-b pb-2"><span>العمولات</span><span className="font-semibold text-gray-700">{(results.totalCommission || 0).toLocaleString()} ﷼</span></div>
                                            <div className="flex justify-between items-center text-sm border-b pb-2"><span>مصاريف التشغيل</span><span className="font-semibold text-gray-700">{(monthlyOpCosts || 0).toLocaleString()} ﷼</span></div>
                                            <div className="flex justify-between items-center font-bold pt-1"><span>إجمالي التكاليف</span><span className="text-red-600">{(results.totalCosts || 0).toLocaleString()} ﷼</span></div>
                                        </div>
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wider">الإيرادات والملخص</h3>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center text-sm border-b pb-2"><span>إجمالي المبيعات</span><span className="font-semibold text-emerald-600">{(results.totalRevenue || 0).toLocaleString()} ﷼</span></div>
                                            <div className="flex justify-between items-center text-sm border-b pb-2"><span>إجمالي التكاليف</span><span className="font-semibold text-red-600">({(results.totalCosts || 0).toLocaleString()}) ﷼</span></div>
                                            <div className="flex justify-between items-center font-bold text-lg pt-4"><span>صافي الربح</span><span className={results.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}>{(results.netProfit || 0).toLocaleString()} ﷼</span></div>
                                            <div className="bg-blue-50 p-3 rounded-lg flex items-start gap-2 mt-4 print:hidden">
                                                <AlertCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                                                <p className="text-xs text-blue-800 leading-relaxed">
                                                    هذا التحليل يفترض بيع الكمية بالكامل. تم إعداد محاكاة التدفقات بناءً على: دفع الكسارة <strong>كاش</strong>، بينما النقل والعمولات تتبع شروط العميل.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Cash Flow Simulation Table */}
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                                <div className="flex justify-between items-end mb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-800">محاكاة التدفقات النقدية (Cash Flow)</h2>
                                        <p className="text-sm text-gray-500">تمثيل لدورة تشغيل شهر واحد</p>
                                    </div>
                                    <div className="text-left">
                                        <span className="inline-block bg-orange-100 text-orange-800 text-xs px-2 py-1 rounded font-medium">
                                            أعلى فجوة: {(results.requiredLiquidity || 0).toLocaleString()} ﷼
                                        </span>
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-right">
                                        <thead className="bg-slate-50 text-slate-600 border-b">
                                            <tr>
                                                <th className="py-3 px-4 font-semibold text-center w-16">الأسبوع</th>
                                                <th className="py-3 px-4 font-semibold w-1/4">البيان / الحركة</th>
                                                <th className="py-3 px-4 font-semibold text-emerald-600">قبض (عميل)</th>
                                                <th className="py-3 px-4 font-semibold text-red-600">دفع (كسارة)</th>
                                                <th className="py-3 px-4 font-semibold text-red-600">دفع (ناقل)</th>
                                                <th className="py-3 px-4 font-semibold text-red-600">دفع (عمولة)</th>
                                                <th className="py-3 px-4 font-semibold text-red-600">تشغيل</th>
                                                <th className="py-3 px-4 font-semibold">الرصيد التراكمي</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {results.timeline.map((row, idx) => (
                                                <tr key={idx} className={`hover:bg-slate-50 ${row.balance === -results.requiredLiquidity && row.balance < 0 ? 'bg-orange-50/50' : ''}`}>
                                                    <td className="py-3 px-4 text-center font-medium text-slate-500">{row.week}</td>
                                                    <td className="py-3 px-4 text-xs text-slate-600">{row.notes}</td>
                                                    <td className="py-3 px-4 text-emerald-500">{row.inCustomer > 0 ? row.inCustomer.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}</td>
                                                    <td className="py-3 px-4 text-red-500">{row.outCrusher > 0 ? row.outCrusher.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}</td>
                                                    <td className="py-3 px-4 text-red-500">{row.outTransport > 0 ? row.outTransport.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}</td>
                                                    <td className="py-3 px-4 text-red-500">{row.outCommission > 0 ? row.outCommission.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}</td>
                                                    <td className="py-3 px-4 text-red-500">{row.outOp > 0 ? row.outOp.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}</td>
                                                    <td className="py-3 px-4 font-bold" dir="ltr">
                                                        <span className={row.balance < 0 ? "text-red-600" : "text-emerald-600"}>
                                                            {(row.balance || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} ﷼
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                        </div>
                    </div>
                )}

                {appView === 'editor' && activeTab === 'crushers' && (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 max-w-4xl mx-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold flex items-center text-slate-800">
                                <DatabaseIcon className="w-6 h-6 ml-2 text-blue-600" />
                                إدارة أسعار الكسارات
                            </h2>
                            <button onClick={handleAddCrusher} className="text-sm bg-slate-100 text-slate-700 hover:bg-slate-200 px-3 py-1.5 rounded-md flex items-center transition-colors">
                                <PlusCircle className="w-4 h-4 ml-1" />
                                إضافة كسارة
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-right border-collapse">
                                <thead className="bg-slate-800 text-white">
                                    <tr>
                                        <th className="py-3 px-4 rounded-tr-lg font-medium">اسم الكسارة</th>
                                        {PRODUCTS.map(p => (
                                            <th key={p.id} className="py-3 px-4 font-medium text-center">{p.name}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {crushers.map(crusher => (
                                        <tr key={crusher.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-slate-700">
                                                <div className="flex items-center gap-2">
                                                    <input 
                                                        type="text" 
                                                        className="bg-transparent border border-transparent hover:border-gray-200 focus:border-blue-500 focus:ring-0 px-2 py-1 w-32 font-bold text-slate-700 rounded transition-colors"
                                                        value={crusher.name}
                                                        onChange={(e) => setCrushers(prev => prev.map(c => c.id === crusher.id ? { ...c, name: e.target.value } : c))}
                                                        onBlur={(e) => handleUpdateCrusherName(crusher.id, e.target.value)}
                                                    />
                                                    <button onClick={() => handleDeleteCrusher(crusher.id)} className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors" title="حذف الكسارة">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                            {PRODUCTS.map(p => (
                                                <td key={p.id} className="py-2 px-2 text-center">
                                                    <input
                                                        type="number" step="0.5"
                                                        className="w-20 border-gray-300 rounded shadow-sm border p-1.5 text-center bg-white focus:ring-blue-500 focus:border-blue-500"
                                                        value={crusher.prices[p.id]}
                                                        onChange={(e) => handleCrusherPriceChange(crusher.id, p.id, e.target.value)}
                                                    />
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-xs text-gray-500 mt-4 text-center">التعديلات هنا تُحفظ تلقائياً وتنعكس على جميع حسابات العمليات.</p>
                    </div>
                )}

            </main>
        </div>
    );
}

function DatabaseIcon(props) {
    return (
        <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="12" cy="5" rx="9" ry="3" />
            <path d="M3 5V19A9 3 0 0 0 21 19V5" />
            <path d="M3 12A9 3 0 0 0 21 12" />
        </svg>
    )
}