
import React, { useState, useEffect, useMemo } from 'react';
import { 
  UserPlus, LogOut, Search, ShieldCheck, HeartPulse,
  Users, Bot, Heart, ShieldAlert, User, Stethoscope, Database, ArrowLeft,
  LayoutGrid, Activity, Radio, ClipboardCheck, Zap, UserCheck, Waves, Clock
} from 'lucide-react';
import { RegistrationStatus, Patient, HealthSnapshot } from '../../types';
import MitraAgent from '../AI/MitraAgent';
import RegistrationForm from './RegistrationForm';
import HealthSnapshotForm from './HealthSnapshotForm';
import StaffSupportAIAgent from '../AI/StaffSupportAIAgent';
import { onDashboardEnter, onDashboardExit } from '../../MitraVoiceController';
import { ReceptionAIMasterLayer } from './ReceptionAIMasterLayer';
import { ReceptionAdvancedLayer } from './ReceptionAdvancedLayer';

const StatusChip: React.FC<{ status?: RegistrationStatus }> = ({ status }) => {
  const configs: Record<string, { label: string, color: string }> = {
    'REGISTERED': { label: 'Registered', color: 'bg-blue-600/20 text-blue-400 border-blue-500/20' },
    'PENDING_TRIAGE': { label: 'Pending Triage', color: 'bg-amber-600/20 text-amber-400 border-amber-500/20' },
    'IN_TRIAGE': { label: 'In Triage', color: 'bg-indigo-600/20 text-indigo-400 border-indigo-500/20' },
    'WITH_DOCTOR': { label: 'With Doctor', color: 'bg-purple-600/20 text-purple-400 border-purple-500/20' },
    'SENT_FOR_INVESTIGATION': { label: 'Investigation', color: 'bg-cyan-600/20 text-cyan-400 border-cyan-500/20' },
    'BILLING_PENDING': { label: 'Billing', color: 'bg-rose-600/20 text-rose-400 border-rose-500/20' },
    'SEEN_BY_DOCTOR': { label: 'Actioned', color: 'bg-emerald-600/20 text-emerald-400 border-emerald-500/20' },
  };
  const config = configs[status || 'REGISTERED'] || configs['REGISTERED'];
  return (
    <span className={`px-2 py-1 rounded text-[8px] font-black uppercase border tracking-widest italic ${config.color}`}>
      {config.label}
    </span>
  );
};

const ReceptionDashboard: React.FC<{ 
  patients: Patient[], 
  onNewPatient: (p: Patient) => void, 
  onLogout?: () => void, 
  onUpdatePatient?: (id: string, updates: Partial<Patient>) => void
}> = ({ patients = [], onNewPatient, onLogout, onUpdatePatient }) => {
  const [showMitraFull, setShowMitraFull] = useState(false);
  const [activePanel, setActivePanel] = useState<'HOME' | 'REGISTRATION' | 'TRIAGE'>('HOME');
  const [selectedPid, setSelectedPid] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [lastAction, setLastAction] = useState<string>("");

  useEffect(() => {
    onDashboardEnter("RECEPTION");
    return () => onDashboardExit();
  }, []);

  const handleHome = () => { 
    setActivePanel('HOME'); 
    setShowMitraFull(false); 
    setSelectedPid(null); 
  };
  
  const handleSnapshotSave = (snapshot: HealthSnapshot) => {
    if (selectedPid && onUpdatePatient) {
      onUpdatePatient(selectedPid, { healthSnapshot: snapshot, regStatus: 'PENDING_TRIAGE' });
    }
    setActivePanel('HOME');
    setSelectedPid(null);
  };

  const handleRegistrationComplete = (p: Patient) => {
    onNewPatient(p);
    setLastAction("REGISTRATION_COMPLETE");
    handleHome();
  };

  const safePatients = Array.isArray(patients) ? patients : [];
  const filteredPatients = useMemo(() => {
    return safePatients.filter(p => 
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      p.id.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [safePatients, searchTerm]);

  const waitingCount = useMemo(() => safePatients.filter(p => p.status === 'Waiting').length, [safePatients]);

  return (
    <div className="flex h-full bg-[#020617] font-['Inter'] overflow-hidden relative">
      <div className="flex-1 overflow-y-auto custom-scrollbar p-8 scppable">
        
        {activePanel === 'HOME' && (
          <div className="max-w-7xl mx-auto space-y-10 animate-in fade-in duration-700 pb-32">
            
            {/* 🏥 IMAGE-MATCHED HEADER BANNER */}
            <div className="bg-[#1e3a8a]/20 border border-blue-500/30 rounded-[40px] p-12 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-10 shadow-2xl">
               <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(circle_at_30%_30%,#3b82f6_0%,transparent_70%)]" />
               <div className="relative z-10 flex items-center gap-8">
                  <div className="w-20 h-20 bg-white rounded-[28px] flex items-center justify-center shadow-xl">
                     <ShieldCheck size={48} className="text-blue-900" />
                  </div>
                  <div>
                    <h1 className="text-4xl font-black text-white uppercase tracking-tighter leading-none">PM BROTHERS MULTISPECIALITY HOSPITAL</h1>
                    <p className="text-sm text-blue-300 font-medium italic mt-4 max-w-3xl leading-relaxed">
                       This institution operates with <span className="text-blue-100 font-black">Advanced AI Assistance</span> and is continuously monitored by our <span className="text-blue-100 font-black underline decoration-blue-500/50">Senior Medical Staff</span> to ensure precision, smooth patient flow, and the best clinical outcomes.
                    </p>
                    <p className="text-[10px] font-black text-blue-400/60 uppercase tracking-[0.3em] mt-8">
                       WE ARE HERE TO HELP YOU. FOR ANY ENQUIRY, ASSISTANCE, OR CLARIFICATION — PLEASE APPROACH OUR CONCIERGE.
                    </p>
                  </div>
               </div>
               <div className="relative z-10 flex flex-col gap-4 min-w-[220px]">
                  <div className="flex items-center gap-3 px-5 py-2.5 bg-blue-900/40 rounded-full border border-blue-500/30">
                     <Zap size={14} className="text-blue-400" />
                     <span className="text-[10px] font-black text-blue-100 uppercase">AI ASSISTED FLOW</span>
                  </div>
                  <div className="flex items-center gap-3 px-5 py-2.5 bg-emerald-900/40 rounded-full border border-emerald-500/30">
                     <UserCheck size={14} className="text-emerald-400" />
                     <span className="text-[10px] font-black text-emerald-100 uppercase">PHYSICIAN MONITORED</span>
                  </div>
                  <div className="flex items-center gap-3 px-5 py-2.5 bg-rose-900/40 rounded-full border border-rose-500/30">
                     <Heart size={14} className="text-rose-400" />
                     <span className="text-[10px] font-black text-rose-100 uppercase">PATIENT-FIRST PROTOCOL</span>
                  </div>
               </div>
            </div>

            {/* 🧠 LATTICE FLOW STATUS */}
            <div className="bg-[#111827] border border-white/5 rounded-[45px] p-10 flex items-center justify-between shadow-2xl relative overflow-hidden group">
               <div className="absolute top-0 right-0 p-8 opacity-[0.02] group-hover:scale-110 transition-transform duration-[5s]"><Bot size={200} /></div>
               <div className="flex items-center gap-8 relative z-10">
                  <div className="w-16 h-16 bg-indigo-600/10 rounded-2xl flex items-center justify-center text-indigo-500 border border-indigo-500/20 shadow-inner">
                     <Users size={32} />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-gray-600 uppercase tracking-[0.4em] italic mb-1">LATTICE FLOW STATUS</p>
                    <p className="text-2xl font-black text-white italic uppercase leading-tight">
                       CURRENTLY <span className="text-indigo-400">{waitingCount} PATIENT NODES</span> IN WAITING PHASE. COORDINATE WITH NURSE TRIAGE.
                    </p>
                  </div>
               </div>
               <div className="flex items-center gap-6 relative z-10">
                  <div className="w-14 h-14 bg-black/40 rounded-full border border-white/5 flex items-center justify-center">
                     <Bot size={28} className="text-indigo-500 animate-pulse" />
                  </div>
               </div>
            </div>

            <ReceptionAIMasterLayer 
              waitingCount={waitingCount} 
              activePatients={safePatients.length}
              lastAction={lastAction}
              onClearAction={() => setLastAction("")}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
               <button onClick={() => setActivePanel('REGISTRATION')} className="p-10 bg-[#111827] border border-cyan-500/20 rounded-[50px] shadow-3xl hover:border-cyan-400/50 transition-all group relative overflow-hidden active:scale-95">
                  <div className="w-16 h-16 bg-cyan-600 rounded-[24px] flex items-center justify-center text-white mb-6 shadow-2xl group-hover:rotate-6 transition-transform"><UserPlus size={32} /></div>
                  <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter">Fast Register</h3>
                  <p className="text-[10px] text-gray-500 font-bold uppercase mt-2 italic tracking-widest">Smart Entry Node</p>
               </button>
               <button onClick={() => setShowMitraFull(true)} className="p-10 bg-[#0a0f18] border border-emerald-500/20 rounded-[50px] shadow-3xl hover:border-emerald-400/50 transition-all group relative overflow-hidden active:scale-95">
                  <div className="w-16 h-16 bg-emerald-600 rounded-[24px] flex items-center justify-center text-white mb-6 shadow-2xl"><Bot size={32} /></div>
                  <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter">Mitra Voice Hub</h3>
                  <p className="text-[10px] text-emerald-500/60 font-bold uppercase mt-2 italic tracking-widest">Relational Guard AI</p>
               </button>
            </div>

            <div className="bg-[#111827] border border-white/5 rounded-[60px] shadow-4xl overflow-hidden">
               <div className="p-10 border-b border-white/5 flex items-center justify-between bg-[#0a0f18]/40">
                  <div className="flex items-center gap-6">
                     <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-gray-500"><Users size={24} /></div>
                     <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter">Active Registry</h3>
                  </div>
                  <div className="relative">
                     <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-700" size={16} />
                     <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Filter MRN / Name..." className="bg-black/40 border border-gray-800 rounded-2xl pl-12 pr-6 py-3 text-[10px] font-black text-white outline-none focus:border-cyan-500 w-80 shadow-inner tracking-widest" />
                  </div>
               </div>
               <div className="overflow-x-auto">
                  <table className="w-full text-left">
                     <tbody className="divide-y divide-white/5">
                        {filteredPatients.map(p => (
                          <tr key={p.id} className="group hover:bg-white/5 transition-all">
                             <td className="p-8">
                                <div className="flex items-center gap-6">
                                   <div className="w-12 h-12 bg-gray-800 rounded-2xl flex items-center justify-center text-gray-600 group-hover:bg-cyan-600/20 group-hover:text-cyan-400 transition-all"><User size={24} /></div>
                                   <div>
                                      <p className="text-lg font-black text-white uppercase italic leading-none">{p.name}</p>
                                      <p className="text-[10px] text-gray-600 font-bold mt-2 uppercase tracking-widest">{p.id} • {p.phone}</p>
                                   </div>
                                </div>
                             </td>
                             <td className="p-8"><StatusChip status={p.regStatus} /></td>
                             <td className="p-8 text-right">
                                <button onClick={() => { setSelectedPid(p.id); setActivePanel('TRIAGE'); }} className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase italic shadow-xl transition-all active:scale-95 tracking-widest border border-white/10">Start Triage</button>
                             </td>
                          </tr>
                        ))}
                     </tbody>
                  </table>
                  {filteredPatients.length === 0 && (
                    <div className="py-20 text-center opacity-10 flex flex-col items-center gap-4">
                       <Database size={64}/>
                       <p className="text-xl font-black uppercase tracking-[0.5em] italic">No Nodes in Registry</p>
                    </div>
                  )}
               </div>
            </div>
            <ReceptionAdvancedLayer />
          </div>
        )}

        {activePanel === 'REGISTRATION' && (
          <RegistrationForm onSubmit={handleRegistrationComplete} onReset={handleHome} />
        )}

        {activePanel === 'TRIAGE' && selectedPid && (
          <HealthSnapshotForm patient={safePatients.find(p=>p.id===selectedPid)!} onSave={handleSnapshotSave} onCancel={handleHome} />
        )}
      </div>

      {showMitraFull && <MitraAgent context="Reception" onClose={() => setShowMitraFull(false)} />}
    </div>
  );
};

export default ReceptionDashboard;
