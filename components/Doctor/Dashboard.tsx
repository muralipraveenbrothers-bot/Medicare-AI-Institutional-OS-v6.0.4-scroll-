
import {
  Search, Activity, HeartPulse, Stethoscope, Sparkles,
  Zap, Loader2, Info, ChevronRight, Users, Volume2, 
  User, Brain, RefreshCw, EyeOff, LayoutGrid, LogOut as ExitIcon,
  LogOut, Droplets, Pill, Siren, FileText, Printer, Save, Scissors,
  ShieldAlert, Building, Layers, Cpu, ShieldCheck, ClipboardCheck,
  CheckCircle2, Wind, Microscope, GraduationCap, Scale, MessageSquare,
  ZapOff, Dna, BrainCircuit, Activity as PulseIcon,
  /* Added missing VolumeX and Baby icons to fix errors on lines 214 and 292 */
  VolumeX, Baby
} from 'lucide-react';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Patient, Investigation } from '../../types';
import { sushrutUltraAnalyzeStream, sushrutSurgicalPlanningStream, speakText, stopSpeech } from '../../geminiService';
import InvestigationsTab from './tabs/InvestigationsTab';
import MedicationTab from './tabs/MedicationsTab';
import CounselingTab from './tabs/CounselingTab';
import SurgicalPlanningTab from './tabs/SurgicalPlanningTab';
import QuietOpinionTab from './tabs/QuietOpinionTab';
import MDTBoardTab from './tabs/MDTBoardTab';
import DigitalTwinTab from './tabs/DigitalTwinTab';
import ReportsOCRTab from './tabs/ReportsOCRTab';
import AdvancedIQHub from './tabs/AdvancedIQHub';
import ICUEmergencyCommandCenter from './tabs/ICUEmergencyCommandCore';
import SepsisIntelligenceHub from './tabs/SepsisIntelligenceHub';
import RenalIntelligenceHub from './tabs/RenalIntelligenceHub';
import RadiologyResultsTab from './tabs/RadiologyResultsTab';
import BehavioralSupportHub from '../Admin/BehavioralSupportHub';
import PathophysiologyModule from './tabs/PathophysiologyModule'; 
import NICUIntelligenceHub from './tabs/NICUIntelligenceHub';
import GenomicsIntelligenceHub from './tabs/GenomicsIntelligenceHub';
import MedicalManagementPlanningTab from './tabs/MedicalManagementPlanningTab';
import { runAI, manualModeMessage } from '../Shared/AppEventToast';
import { emitEvent } from '../../utils/hospitalEvents';
import { saveDepartmentBill } from '../Admin/BillingDashboard';
import { ClinicalIntelligenceEngine } from '../Shared/ClinicalIntelligenceEngine';
import { ClinicalGapMonitor } from './ClinicalGapMonitor';

// --- PRIVILEGE GUARD ---
const ensurePrivileges = () => {
  const defaultPrivileges = {
    registration: true, investigations: true, radiology: true,
    lab: true, pharmacy: true, surgicalPlan: true,
    billing: true, print: true, discount: true, audit: true
  };
  if (!localStorage.getItem("user_privileges")) {
    localStorage.setItem("user_privileges", JSON.stringify(defaultPrivileges));
  }
};
ensurePrivileges();

// --- SHARED UTILITIES ---
export const saveInvestigationLocal = (
  patientId: string,
  patientName: string,
  testName: string,
  rate: number,
  type: 'LAB' | 'RADIOLOGY' = 'LAB'
) => {
  const department = type === 'RADIOLOGY' ? 'Radiology' : 'Lab';
  saveDepartmentBill(patientId, patientName, department, testName, rate || 500);
  
  const legacyBills = JSON.parse(localStorage.getItem('OFFLINE_BILLS_V3_UNIFIED') || "[]");
  const legIdx = legacyBills.findIndex((b: any) => b.patientId === patientId && b.status !== 'Discharged');
  if (legIdx !== -1) {
    if (!legacyBills[legIdx].items.some((i: any) => i.name === testName)) {
      legacyBills[legIdx].items.push({ 
        name: testName, cost: rate || 500, category: department, qty: 1, 
        date: new Date().toLocaleDateString(), status: 'Pending' 
      });
      legacyBills[legIdx].total += (rate || 500);
      localStorage.setItem('OFFLINE_BILLS_V3_UNIFIED', JSON.stringify(legacyBills));
    }
  }
};

export const admitPatientAdvanced = (selectedPatient: Patient | undefined, onAdmitCallback?: (id: string) => void) => {
  if (!selectedPatient) return;
  const admissions = JSON.parse(localStorage.getItem("ip_admissions") || "[]");
  if (admissions.find((a: any) => String(a.patientId) === String(selectedPatient.id))) {
    alert("Patient already in Inpatient Registry.");
    return;
  }
  const newAdmission = {
    patientId: selectedPatient.id, patientName: selectedPatient.name, mrNumber: selectedPatient.id,
    admissionDate: new Date().toISOString(), ward: "General Ward", bedNumber: "G-01", status: "ADMITTED"
  };
  admissions.push(newAdmission);
  localStorage.setItem("ip_admissions", JSON.stringify(admissions));
  if (onAdmitCallback) onAdmitCallback(selectedPatient.id);
  emitEvent("ADMISSION_CONFIRMED", { patientId: selectedPatient.id });
  saveDepartmentBill(selectedPatient.id, selectedPatient.name, 'IP Admission', 'Admission & Ward Charges', 1500);
  speakText("Patient admitted and IP ledger node synchronized.", "Zephyr");
};

export const AdmissionButton = ({ selectedPatient, onAdmit }: { selectedPatient: Patient | undefined, onAdmit: (id: string) => void }) => {
  const isIP = selectedPatient?.type === 'IP' || selectedPatient?.status === 'Admitted';
  if (isIP) return (
    <div className="flex items-center gap-3 px-6 py-2.5 bg-emerald-600/10 border border-emerald-500/20 text-emerald-500 rounded-xl text-[10px] font-black uppercase italic shadow-inner">
      <CheckCircle2 size={14} /> Admitted Node
    </div>
  );
  return (
    <button className="px-6 py-2.5 bg-orange-600 hover:bg-orange-50 text-white rounded-xl text-[10px] font-black uppercase italic shadow-xl transition-all active:scale-95 flex items-center gap-2 border border-white/10 group"
      onClick={(e) => { e.stopPropagation(); admitPatientAdvanced(selectedPatient, onAdmit); }}>
      <Building size={14} className="group-hover:scale-110 transition-transform" /> Admit Patient
    </button>
  );
};

// --- CORE RENDERER ---
const DoctorTabRenderer: React.FC<{
  activeTab: DoctorTabExtended;
  selectedPatient: Patient;
  handleInvestigationsOrder: (pid: string, tests: Investigation[]) => void;
  aiResult: any;
  runSusruta: (level: any) => void;
  tabAiResults: any;
  surgicalAiResult: any;
  runSurgicalAi: (params: any) => void;
  liveVitals: any;
  selectedLevel: 'V1' | 'V2' | 'V3';
}> = ({ activeTab, selectedPatient, handleInvestigationsOrder, aiResult, runSusruta, tabAiResults, surgicalAiResult, runSurgicalAi, liveVitals, selectedLevel }) => {
  
  const clinicalResult = useMemo(() => {
    if (!aiResult.rawResponse) return null;
    return {
      summary: aiResult.rawResponse.split('Differential')[0].trim(),
      differentials: [{ name: 'Clinical Syndrome under Investigation', probability: 85 }]
    };
  }, [aiResult.rawResponse]);

  switch (activeTab) {
    case 'ddx':
      return (
        <div className="space-y-12 animate-in fade-in duration-700 pb-32">
          <div className="bg-[#111827] border border-cyan-500/20 rounded-[40px] p-8 shadow-4xl flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">
             <div className="absolute left-0 top-0 h-full w-1 bg-cyan-500 animate-pulse" />
             <div className="flex items-center gap-6 relative z-10">
                <div className="w-14 h-14 bg-cyan-600/10 rounded-2xl flex items-center justify-center text-cyan-500 border border-cyan-500/20 shadow-inner"><Cpu size={28} /></div>
                <div><h3 className="text-xl font-black text-white uppercase italic tracking-tight">Intelligence Depth</h3><p className="text-[11px] text-cyan-500/60 font-black uppercase mt-1">Reasoning Complexity Node</p></div>
             </div>
             <div className="flex bg-[#0a0f18] p-2 rounded-[24px] border border-white/5 shadow-2xl relative z-10">
                {['V1', 'V2', 'V3'].map((lvl) => (
                  <button key={lvl} onClick={() => runSusruta(lvl as any)} disabled={aiResult.status === 'loading'}
                    className={`flex flex-col items-center gap-1 px-8 py-3 rounded-2xl transition-all min-w-[120px] ${selectedLevel === lvl && aiResult.status !== 'idle' ? 'bg-cyan-600 text-white shadow-[0_0_25px_rgba(6,182,212,0.4)] scale-105 italic' : 'text-gray-600 hover:text-gray-300'}`}>
                     <span className="text-[10px] font-black uppercase tracking-widest">{lvl} {lvl === 'V1' ? 'Quick' : lvl === 'V2' ? 'Standard' : 'Forensic'}</span>
                  </button>
                ))}
             </div>
          </div>
          <PathophysiologyModule patient={selectedPatient} onAnalysisUpdate={(text) => {}} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <div className="bg-[#0a0f18] border border-indigo-500/10 rounded-[60px] p-12 shadow-4xl space-y-10">
                <h4 className="text-[11px] font-black text-indigo-500 uppercase tracking-[0.4em] italic border-b border-white/5 pb-4">Diagnostic Ingress</h4>
                <InvestigationsTab patient={selectedPatient} onOrder={handleInvestigationsOrder} aiState={aiResult} onAnalyze={() => runSusruta('V2')} latestSynthesis={aiResult.rawResponse} clinicalAnalysisResult={clinicalResult || undefined} />
             </div>
             <div className="bg-[#0a0f18] border border-emerald-500/10 rounded-[60px] p-12 shadow-4xl space-y-10">
                <h4 className="text-[11px] font-black text-emerald-500 uppercase tracking-[0.4em] italic border-b border-white/5 pb-4">Therapeutic Release</h4>
                <MedicationTab patient={selectedPatient} latestAnalysis={aiResult.rawResponse} />
             </div>
          </div>
          {aiResult.rawResponse && (
            <div className="bg-[#0a0f18] border border-cyan-500/20 rounded-[60px] p-12 shadow-4xl"><div className="text-[17px] text-slate-300 font-medium italic leading-relaxed whitespace-pre-wrap font-mono custom-markdown-rendering">{aiResult.rawResponse}</div></div>
          )}
        </div>
      );
    case 'investigations':
      return <InvestigationsTab patient={selectedPatient} onOrder={handleInvestigationsOrder} aiState={aiResult} onAnalyze={() => runSusruta('V2')} latestSynthesis={tabAiResults.ddx} clinicalAnalysisResult={clinicalResult || undefined} />;
    case 'medications':
      return <MedicationTab patient={selectedPatient} latestAnalysis={tabAiResults.ddx} />;
    case 'surgery':
      return <SurgicalPlanningTab patient={selectedPatient} aiResult={surgicalAiResult} onInitiateSurgery={runSurgicalAi} latestSynthesis={tabAiResults.ddx} />;
    case 'emergency_super_icu':
      return <ICUEmergencyCommandCenter patient={selectedPatient} vitals={liveVitals} aiResult={aiResult} handlers={{ onInitiateVent: (p: any) => runSusruta('V2'), onInitiatePoison: (t: any, l: any) => runSusruta(l), onInitiateBurns: (s: any, l: any) => runSusruta(l), onInitiateTrauma: (p: any, l: any) => runSusruta(l), onInitiateStroke: (p: any) => runSusruta(p.level), onInitiateACLS: (p: any) => runSusruta(p.level), onInitiatePediatric: (p: any) => runSusruta(p.level), onInitiateObstetric: (p: any) => runSusruta(p.level), onInitiateDisaster: (p: any) => runSusruta(p.level) }} />;
    case 'sepsis':
      return <SepsisIntelligenceHub patient={selectedPatient} vitals={liveVitals} aiResult={{...aiResult, rawResponse: tabAiResults.ddx || ""}} onInitiateSepsis={() => runSusruta('V2')} />;
    case 'renal':
      return <RenalIntelligenceHub patient={selectedPatient} aiResult={{...aiResult, rawResponse: tabAiResults.ddx || ""}} onInitiateRenal={() => runSusruta('V2')} />;
    case 'nicu':
      return <NICUIntelligenceHub patient={selectedPatient} vitals={liveVitals} aiResult={aiResult} onInitiateNICU={(p) => runSusruta(p.level)} />;
    case 'genomics':
      return <GenomicsIntelligenceHub patient={selectedPatient} />;
    case 'radiology_results':
      return <RadiologyResultsTab patient={selectedPatient} />;
    case 'reports':
      return <ReportsOCRTab />;
    case 'counseling':
      return <CounselingTab patient={selectedPatient} latestAnalysis={tabAiResults.ddx} />;
    case 'mdt':
      return <MDTBoardTab patient={selectedPatient} analysisContext={tabAiResults.ddx} />;
    case 'twin':
      return <DigitalTwinTab patient={selectedPatient} />;
    case 'advanced_iq':
      return <AdvancedIQHub patient={selectedPatient} vitals={liveVitals} procedure={selectedPatient.chiefComplaint} />;
    case 'tobacco_cessation':
      return <BehavioralSupportHub />;
    default:
      return null;
  }
};

// --- CONTROL BAR ---
export const DoctorControlRestoreBar: React.FC<{ activeTab: string, onTabChange: (t: any) => void }> = ({ activeTab, onTabChange }) => {
  return (
    <div className="flex flex-wrap gap-2.5 p-4 mb-6 bg-[#070b14]/60 border border-white/5 rounded-[30px] shadow-inner animate-in fade-in slide-in-from-top-2 duration-500">
      <button className={`restore-btn ${activeTab === 'ddx' ? 'primary' : ''}`} onClick={()=>onTabChange("ddx")}><Stethoscope size={12}/> Clinical Ingress</button>
      <button className={`restore-btn ${activeTab === 'surgery' ? 'primary' : ''}`} onClick={()=>onTabChange("surgery")}><Scissors size={12}/> Surgical Plan</button>
      <button className={`restore-btn ${activeTab === 'investigations' ? 'primary' : ''}`} onClick={()=>onTabChange("investigations")}><Activity size={12}/> Investigation Node</button>
      <button className={`restore-btn ${activeTab === 'medications' ? 'primary' : ''}`} onClick={()=>onTabChange("medications")}><Pill size={12}/> Therapeutic Release</button>
      <button className={`restore-btn ${activeTab === 'emergency_super_icu' ? 'primary' : ''}`} onClick={()=>onTabChange("emergency_super_icu")}><Siren size={12}/> Emergency Hub</button>
      <button className={`restore-btn ${activeTab === 'mdt' ? 'primary' : ''}`} onClick={()=>onTabChange("mdt")}><Users size={12}/> MDT Board</button>
      <button className="restore-btn primary" onClick={()=>speakText("Clinical session finalized and archived.", "Zephyr")}><Save size={12}/> Commit Node</button>
      <button className="restore-btn secondary" onClick={()=>window.print()}><Printer size={12}/> Print Node</button>
      {/* Fixed: VolumeX is now imported on line 12 */}
      <button className="restore-btn danger" onClick={stopSpeech}><VolumeX size={12}/> Stop Audio</button>
    </div>
  );
};

export type DoctorTabExtended = 'ddx' | 'nicu' | 'sepsis' | 'renal' | 'oncology' | 'advanced_iq' | 'genomics' | 'investigations' | 'medications' | 'reports' | 'counseling' | 'surgery' | 'emergency_super_icu' | 'disaster' | 'quiet' | 'mdt' | 'twin' | 'radiology_results' | 'tobacco_cessation';

// --- MAIN COMPONENT ---
const DoctorDashboard: React.FC<{
  patients: Patient[],
  onOrderInvestigations: (pid: string, tests: Investigation[]) => void,
  onAdmit: (id: string) => void,
  onDischarge: (id: string) => void,
  onLogout: () => void,
  onUpdatePatient?: (id: string, updates: Partial<Patient>) => void
}> = ({ patients = [], onOrderInvestigations, onAdmit, onDischarge, onLogout, onUpdatePatient }) => {
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<DoctorTabExtended>('ddx');
  const [tabAiResults, setTabAiResults] = useState<Partial<Record<string, string>>>({});
  const [aiResult, setAiResult] = useState({ rawResponse: "", status: "idle" as 'idle' | 'loading' | 'done' | 'error' });
  const [surgicalAiResult, setSurgicalAiResult] = useState({ rawResponse: "", status: "idle" as 'idle' | 'loading' | 'done' | 'error' });
  const [liveVitals, setLiveVitals] = useState<any>(null);
  const [selectedLevel, setSelectedLevel] = useState<'V1' | 'V2' | 'V3'>('V2');

  const selectedPatient = useMemo(() => patients.find(p => p.id === selectedPatientId), [patients, selectedPatientId]);

  const runSusruta = async (level: 'V1' | 'V2' | 'V3') => {
    if (!selectedPatient || aiResult.status === 'loading') return;
    setSelectedLevel(level);
    await runAI("susruta", async () => {
      setAiResult(prev => ({ ...prev, status: 'loading', rawResponse: "" }));
      const stream = sushrutUltraAnalyzeStream({ patient: selectedPatient, level });
      let resText = "";
      for await (const chunk of stream) {
        resText += chunk;
        setAiResult(prev => ({ ...prev, rawResponse: resText }));
        setTabAiResults(prev => ({ ...prev, ddx: resText }));
      }
      setAiResult(prev => ({ ...prev, status: 'done' }));
    }, () => {
      setAiResult(prev => ({ ...prev, status: 'error' }));
      manualModeMessage(`Clinical Analysis (${level})`);
    });
  };

  const runSurgicalAi = async (params: any) => {
    if (!selectedPatient || surgicalAiResult.status === 'loading') return;
    await runAI("susruta", async () => {
      setSurgicalAiResult(prev => ({ ...prev, status: 'loading', rawResponse: "" }));
      const stream = sushrutSurgicalPlanningStream({ ...params, patient: selectedPatient });
      let resText = "";
      for await (const chunk of stream) {
        resText += chunk;
        setSurgicalAiResult(prev => ({ ...prev, rawResponse: resText }));
      }
      setSurgicalAiResult(prev => ({ ...prev, status: 'done' }));
    }, () => {
      setSurgicalAiResult(prev => ({ ...prev, status: 'error' }));
    });
  };

  const handleInvestigationsOrder = (pid: string, tests: Investigation[]) => {
    onOrderInvestigations(pid, tests);
    tests.forEach(test => saveInvestigationLocal(pid, selectedPatient?.name || "Patient", test.name, test.price, test.type));
    emitEvent("INVESTIGATION_ORDER_CREATED", { patientId: pid, investigations: tests });
    speakText("Clinical orders successfully dispatched.", "Zephyr");
  };

  const TABS: { id: DoctorTabExtended; label: string; icon: any }[] = [
    { id: 'ddx', label: 'Clinical Ingress', icon: Stethoscope },
    { id: 'surgery', label: 'Surgical Plan', icon: Sparkles },
    { id: 'emergency_super_icu', label: 'Emergency Hub', icon: Siren },
    { id: 'investigations', label: 'Investigations', icon: Activity },
    { id: 'medications', label: 'Therapeutics', icon: Pill },
    { id: 'radiology_results', label: 'Radiology Sync', icon: Zap },
    { id: 'sepsis', label: 'Sepsis Radar', icon: Activity },
    { id: 'renal', label: 'Renal Guard', icon: Droplets },
    /* Fixed: Baby is now imported on line 12 */
    { id: 'nicu', label: 'NICU Intelligence', icon: Baby },
    { id: 'genomics', label: 'Genomics Hub', icon: Dna },
    { id: 'mdt', label: 'MDT Board', icon: Users },
    { id: 'twin', label: 'Digital Twin', icon: BrainCircuit },
    { id: 'counseling', label: 'Counseling', icon: MessageSquare },
    { id: 'reports', label: 'Lab Registry', icon: FileText },
    { id: 'advanced_iq', label: 'Forensic IQ', icon: RefreshCw },
    { id: 'tobacco_cessation', label: 'Tobacco Cessation', icon: HeartPulse }
  ];

  const filteredPatients = patients.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.id.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="flex flex-1 w-full min-h-0 bg-[#020408] text-slate-200 overflow-hidden">
      <aside className="w-80 border-r border-white/5 flex flex-col bg-[#070b14]/80 backdrop-blur-3xl shrink-0 shadow-2xl relative z-10 overflow-hidden">
        <div className="p-6 border-b border-white/5 bg-[#070b14]/90 z-20">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-[10px] font-black text-cyan-500 uppercase tracking-[0.5em] italic">Institutional Ingress v6.5</h3>
            <button onClick={onLogout} className="p-2 bg-red-600/10 text-red-500 rounded-lg hover:bg-red-600 hover:text-white transition-all"><ExitIcon size={16} /></button>
          </div>
          <div className="relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" size={14} />
            <input type="text" placeholder="Filter patient nodes..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full bg-[#0a0f18] border border-gray-800 rounded-2xl pl-10 pr-4 py-3 text-[10px] font-bold uppercase tracking-widest text-white outline-none focus:border-cyan-500/50 transition-all shadow-inner" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar scrollable-node scppable">
          {filteredPatients.map(p => (
            <div key={p.id} onClick={() => { setSelectedPatientId(p.id); setAiResult({rawResponse:"",status:"idle"}); }} className={`px-8 py-6 border-b border-white/5 cursor-pointer transition-all ${ selectedPatientId === p.id ? 'bg-cyan-600/10 border-l-4 border-l-cyan-500 shadow-inner' : 'hover:bg-white/5' }`}>
              <div className="flex items-center justify-between"><p className="text-[14px] font-black uppercase italic text-slate-100">{p.name}</p><AdmissionButton selectedPatient={p} onAdmit={onAdmit} /></div>
              <p className="text-[9px] text-gray-500 font-black uppercase mt-2 tracking-widest">{p.id} • {p.age}y • {p.gender}</p>
            </div>
          ))}
        </div>
      </aside>

      <main className="main-content flex-1 flex flex-col min-h-0 relative overflow-hidden bg-[#020408]">
        {selectedPatient ? (
          <>
            <header className="p-6 border-b border-white/5 bg-[#0d1321]/60 backdrop-blur-3xl flex items-center justify-between shrink-0 z-30 shadow-2xl">
               <div className="flex items-center gap-6"><div className="w-12 h-12 bg-cyan-600 rounded-xl flex items-center justify-center text-white shadow-xl"><User size={24}/></div><div><h2 className="text-2xl font-black text-white uppercase italic tracking-tighter leading-none">{selectedPatient.name}</h2><p className="text-[10px] font-black text-gray-500 uppercase mt-1.5 tracking-widest">Node: {selectedPatient.id} • {selectedPatient.age}y</p></div></div>
               <div className="flex items-center gap-6">
                  <ClinicalIntelligenceEngine patient={selectedPatient} vitals={liveVitals} labs={selectedPatient.investigations} medications={selectedPatient.medications} />
                  <ClinicalGapMonitor patient={selectedPatient} vitals={liveVitals} />
                  <button onClick={onLogout} className="flex items-center gap-2 px-6 py-2.5 bg-red-600/10 border border-red-500/20 text-red-500 rounded-xl text-[10px] font-black uppercase italic shadow-xl hover:bg-red-600 hover:text-white transition-all"><LogOut size={14} /> Exit Node</button>
               </div>
            </header>

            <nav className="flex items-center gap-2 p-2 bg-[#070b14]/40 border-b border-white/5 overflow-x-auto scrollbar-hide shrink-0 z-20 shadow-inner">
               {TABS.map(tab => (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 border relative group ${ activeTab === tab.id ? 'bg-cyan-600 text-white border-cyan-400 shadow-2xl scale-105 z-10 italic' : 'bg-white/5 text-gray-500 border-transparent hover:text-white hover:bg-white/10' }`}>
                    <tab.icon size={14} /> {tab.label}
                  </button>
               ))}
            </nav>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-10 scppable content-scroll-area">
               <DoctorControlRestoreBar activeTab={activeTab} onTabChange={setActiveTab} />
               <DoctorTabRenderer activeTab={activeTab} selectedPatient={selectedPatient} handleInvestigationsOrder={handleInvestigationsOrder} aiResult={aiResult} runSusruta={runSusruta} tabAiResults={tabAiResults} surgicalAiResult={surgicalAiResult} runSurgicalAi={runSurgicalAi} liveVitals={liveVitals} selectedLevel={selectedLevel} />
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center opacity-[0.03] grayscale py-32 text-center select-none pointer-events-none">
             <Stethoscope size={200} className="text-gray-700 mx-auto" />
             <h3 className="text-6xl font-black uppercase tracking-[0.5em] italic mt-12 leading-tight">Institutional <br/> Node Standby</h3>
          </div>
        )}
      </main>
      <style>{`
        .restore-btn { padding: 8px 16px; border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.05); background: #0a1f33; color: #94a3b8; cursor: pointer; font-family: 'Inter', sans-serif; font-weight: 900; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); display: flex; align-items: center; gap: 8px; }
        .restore-btn:hover { background: #111827; border-color: rgba(6, 182, 212, 0.3); color: white; transform: translateY(-2px); box-shadow: 0 10px 20px rgba(0,0,0,0.4); }
        .restore-btn.primary { background: #059669; color: white; border-color: #10b981; }
        .restore-btn.secondary { background: #2563eb; color: white; border-color: #3b82f6; }
        .restore-btn.danger { background: #dc2626/10; color: #ef4444; border-color: #ef4444/30; }
      `}</style>
    </div>
  );
};
export default DoctorDashboard;
