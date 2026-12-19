import { useEffect, useState } from 'react';
import { Monitor, AlertTriangle, UserCheck, Clock, RotateCcw } from 'lucide-react';
import { toast } from 'react-toastify';
import api from '../utils/api';
import Modal from './Modal';

const BATCH_OPTIONS = ['8 to 10', '10 to 12', '12 to 2', '2 to 4', '4 to 6', '6 to 8'];

const getDefaultBatch = () => {
    const hour = new Date().getHours();
    if (hour >= 8 && hour < 10) return '8 to 10';
    if (hour >= 10 && hour < 12) return '10 to 12';
    if (hour >= 12 && hour < 14) return '12 to 2';
    if (hour >= 14 && hour < 16) return '2 to 4';
    if (hour >= 16 && hour < 18) return '4 to 6';
    if (hour >= 18 && hour < 20) return '6 to 8';
    return '8 to 10';
};

// Exact 30-PC room layout matching the physical lab map:
// Right column top-to-bottom (1-5), Bottom row right-to-left (6-14), Middle row left-to-right (15-22), Top row right-to-left (23-30)
const TOP_ROW_PCS = [30, 29, 28, 27, 26, 25, 24, 23];
const MIDDLE_ROW_PCS = [15, 16, 17, 18, 19, 20, 21, 22];
const BOTTOM_ROW_PCS = [14, 13, 12, 11, 10, 9, 8, 7, 6];
const RIGHT_COL_PCS = [1, 2, 3, 4, 5];

const STATUS_STYLES = {
    assigned: {
        box: 'bg-emerald-50 border-emerald-500 text-emerald-800 hover:bg-emerald-100',
        icon: 'text-emerald-600',
        badge: 'bg-emerald-500'
    },
    demo: {
        box: 'bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100',
        icon: 'text-amber-600',
        badge: 'bg-amber-400'
    },
    not_working: {
        box: 'bg-rose-50 border-rose-500 text-rose-800 hover:bg-rose-100',
        icon: 'text-rose-600',
        badge: 'bg-rose-500'
    },
    available: {
        box: 'bg-white border-gray-300 text-gray-700 hover:border-indigo-500 hover:bg-indigo-50/40',
        icon: 'text-gray-500',
        badge: 'bg-gray-300'
    }
};

const LabPcLayout = () => {
    const [selectedBatch, setSelectedBatch] = useState(getDefaultBatch);
    const [pcs, setPcs] = useState([]);
    const [summary, setSummary] = useState({ total: 30, assigned: 0, demo: 0, notWorking: 0, available: 30 });
    const [loading, setLoading] = useState(false);

    // Selected PC dialog state
    const [activePc, setActivePc] = useState(null);
    const [dialogMode, setDialogMode] = useState(''); // '' | 'demo'
    const [demoStudentName, setDemoStudentName] = useState('');
    const [saving, setSaving] = useState(false);

    const fetchPcOverview = async (batch = selectedBatch) => {
        setLoading(true);
        try {
            const { data } = await api.get(`/pcs?batchTime=${encodeURIComponent(batch)}`);
            setPcs(data.pcs || []);
            setSummary(data.summary || { total: 30, assigned: 0, demo: 0, notWorking: 0, available: 30 });
        } catch (error) {
            console.error('Error fetching PC overview:', error);
            toast.error('Failed to load lab PC layout');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPcOverview(selectedBatch);
    }, [selectedBatch]);

    const pcByNumber = new Map(pcs.map((pc) => [pc.pcNumber, pc]));

    const openPcDialog = (pcNumber) => {
        const pc = pcByNumber.get(pcNumber) || { pcNumber, status: 'available', demoStudentName: '', student: null };
        setActivePc(pc);
        if (pc.status === 'demo') {
            setDialogMode('demo');
            setDemoStudentName(pc.demoStudentName || '');
        } else {
            setDialogMode('');
            setDemoStudentName('');
        }
    };

    const closePcDialog = () => {
        setActivePc(null);
        setDialogMode('');
        setDemoStudentName('');
    };

    const handleUpdatePcStatus = async (status, nameOverride = '') => {
        if (!activePc) return;
        if (status === 'demo' && !nameOverride.trim()) {
            toast.warning('Please enter demo student name');
            return;
        }

        setSaving(true);
        try {
            await api.put(`/pcs/${activePc.pcNumber}`, {
                batchTime: selectedBatch,
                status,
                demoStudentName: status === 'demo' ? nameOverride.trim() : ''
            });
            toast.success(
                status === 'demo'
                    ? `PC ${activePc.pcNumber} assigned to Demo (${nameOverride.trim()})`
                    : status === 'not_working'
                        ? `PC ${activePc.pcNumber} marked as Not Working`
                        : `PC ${activePc.pcNumber} is now Available`
            );
            closePcDialog();
            await fetchPcOverview(selectedBatch);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update PC status');
        } finally {
            setSaving(false);
        }
    };

    const renderPcBox = (pcNumber) => {
        const pc = pcByNumber.get(pcNumber) || { pcNumber, status: 'available', demoStudentName: '', student: null };
        const style = STATUS_STYLES[pc.status] || STATUS_STYLES.available;

        let subLabel = 'Left';
        let titleText = `PC ${pcNumber} - Available (Click to mark Demo / Not Working)`;
        if (pc.status === 'assigned') {
            const firstName = pc.student?.name?.split(' ')[0] || 'Assigned';
            subLabel = firstName;
            titleText = `PC ${pcNumber} - Assigned to ${pc.student?.name} (${pc.student?.courseName || 'No Course'})`;
        } else if (pc.status === 'demo') {
            subLabel = pc.demoStudentName || 'Demo';
            titleText = `PC ${pcNumber} - Demo: ${pc.demoStudentName}`;
        } else if (pc.status === 'not_working') {
            subLabel = 'Not Work';
            titleText = `PC ${pcNumber} - Not Working (Click to restore)`;
        }

        return (
            <button
                key={pcNumber}
                type="button"
                onClick={() => openPcDialog(pcNumber)}
                title={titleText}
                className={`w-full h-11 sm:h-12 border sm:border-2 rounded-md sm:rounded-lg flex flex-col items-center justify-center px-1 py-0.5 transition-all cursor-pointer shadow-xs active:scale-95 overflow-hidden ${style.box}`}
            >
                <div className="flex items-center gap-1">
                    <Monitor className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${style.icon}`} />
                    <span className="text-[10px] sm:text-xs font-bold leading-none">
                        {pcNumber}
                    </span>
                </div>
                <span className="hidden sm:block text-[9px] font-medium leading-tight truncate max-w-full mt-0.5 opacity-90">
                    {subLabel}
                </span>
            </button>
        );
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 space-y-3.5">
            {/* Header & Batch Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Monitor className="w-5 h-5 text-indigo-600" />
                        Lab PC System View
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Click any available PC to mark Demo or Not Working for the selected batch.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Batch-wise Counts & Legend */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 border border-gray-200">
                            Total: {summary.total}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            Assigned: {summary.assigned}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-300">
                            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                            Demo: {summary.demo}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                            Not Working: {summary.notWorking}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-gray-700 border border-gray-300">
                            <span className="w-2 h-2 rounded-full bg-gray-300"></span>
                            Left: {summary.available}
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-600" />
                        <label htmlFor="pc-batch-filter" className="text-xs font-bold uppercase tracking-wider text-gray-500">
                            Batch:
                        </label>
                        <select
                            id="pc-batch-filter"
                            value={selectedBatch}
                            onChange={(e) => setSelectedBatch(e.target.value)}
                            className="px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-gray-800 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none cursor-pointer"
                        >
                            {BATCH_OPTIONS.map((batch) => (
                                <option key={batch} value={batch}>
                                    {batch}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* 30-PC Room Map matching Paint layout (fluid, compact, no scroll) */}
            <div className={`w-full border-2 border-gray-800 rounded-xl bg-gray-50/40 p-2 sm:p-3 transition-opacity ${loading ? 'opacity-60' : 'opacity-100'}`}>
                <div className="grid grid-cols-10 gap-1.5 sm:gap-2 items-stretch">
                    {/* Left Section (9 cols): Top 8 + Long Partition + Middle 8 + Bottom 9 */}
                    <div className="col-span-9 flex flex-col justify-between gap-1.5 sm:gap-2">
                        {/* Top Row: 8 PCs */}
                        <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
                            {TOP_ROW_PCS.map(renderPcBox)}
                        </div>

                        {/* Center Horizontal Partition / Table */}
                        <div className="border-2 border-gray-800 bg-white rounded-md h-7 sm:h-9 flex items-center justify-center">
                            <span className="text-[9px] sm:text-[10px] font-bold tracking-widest uppercase text-gray-400 select-none text-center px-2">
                                Lab Partition • Batch {selectedBatch}
                            </span>
                        </div>

                        {/* Middle Row: 8 PCs */}
                        <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
                            {MIDDLE_ROW_PCS.map(renderPcBox)}
                        </div>

                        {/* Bottom Row: 9 PCs */}
                        <div className="grid grid-cols-9 gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
                            {BOTTOM_ROW_PCS.map(renderPcBox)}
                        </div>
                    </div>

                    {/* Right Column (1 col): 5 PCs stacked vertically */}
                    <div className="col-span-1 flex flex-col justify-between gap-1.5 sm:gap-2">
                        {RIGHT_COL_PCS.map(renderPcBox)}
                    </div>
                </div>
            </div>

            {/* PC Action / Info Dialog */}
            <Modal
                isOpen={!!activePc}
                onClose={closePcDialog}
                title={activePc ? `PC ${activePc.pcNumber} (${selectedBatch})` : 'PC Details'}
                maxWidth="max-w-md"
            >
                {activePc && (
                    <div className="space-y-4">
                        {activePc.status === 'assigned' && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                                    <UserCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Assigned Student</p>
                                        <p className="text-base font-bold text-gray-900">{activePc.student?.name}</p>
                                    </div>
                                </div>
                                <div className="text-sm text-gray-600 space-y-1 px-1">
                                    <p><span className="font-semibold text-gray-800">Batch:</span> {activePc.student?.batchTime}</p>
                                    <p><span className="font-semibold text-gray-800">Course:</span> {activePc.student?.courseName || '-'}</p>
                                    <p><span className="font-semibold text-gray-800">Faculty:</span> {activePc.student?.facultyName || '-'}</p>
                                </div>
                                <p className="text-xs text-gray-400">
                                    To change or remove this assignment, edit the student in Student Management.
                                </p>
                            </div>
                        )}

                        {activePc.status === 'not_working' && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200">
                                    <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0" />
                                    <div>
                                        <p className="text-sm font-bold text-rose-900">This PC is marked as Not Working</p>
                                        <p className="text-xs text-rose-700">Restore it to Available once repaired.</p>
                                    </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={closePcDialog}
                                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleUpdatePcStatus('available')}
                                        className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center gap-1.5 disabled:opacity-50"
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                        {saving ? 'Updating...' : 'Mark as Working'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {(activePc.status === 'available' || activePc.status === 'demo') && (
                            <div className="space-y-4">
                                {activePc.status === 'demo' && (
                                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
                                        Currently seated (Demo): <strong>{activePc.demoStudentName}</strong>
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setDialogMode('demo')}
                                        className={`py-2.5 px-3 rounded-xl border-2 text-sm font-bold transition-all cursor-pointer ${
                                            dialogMode === 'demo'
                                                ? 'bg-amber-50 border-amber-400 text-amber-900'
                                                : 'bg-white border-gray-200 text-gray-700 hover:border-amber-400'
                                        }`}
                                    >
                                        Demo
                                    </button>
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleUpdatePcStatus('not_working')}
                                        className="py-2.5 px-3 rounded-xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-sm font-bold transition-all cursor-pointer disabled:opacity-50"
                                    >
                                        Not Working
                                    </button>
                                </div>

                                {dialogMode === 'demo' && (
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            handleUpdatePcStatus('demo', demoStudentName);
                                        }}
                                        className="space-y-3 pt-1"
                                    >
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Student Name
                                            </label>
                                            <input
                                                type="text"
                                                value={demoStudentName}
                                                onChange={(e) => setDemoStudentName(e.target.value)}
                                                placeholder="Enter demo student name"
                                                autoFocus
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-400/40 focus:border-amber-500 outline-none"
                                            />
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            {activePc.status === 'demo' && (
                                                <button
                                                    type="button"
                                                    disabled={saving}
                                                    onClick={() => handleUpdatePcStatus('available')}
                                                    className="px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg mr-auto"
                                                >
                                                    Clear Demo
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={closePcDialog}
                                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={saving}
                                                className="px-4 py-2 text-sm font-semibold text-white bg-amber-500 hover:bg-amber-600 rounded-lg disabled:opacity-50"
                                            >
                                                {saving ? 'Saving...' : 'Save Demo'}
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default LabPcLayout;
