import React, { useState, useMemo, useEffect } from 'react';
import { 
  Scissors, Activity, Sparkles, Loader2, CheckCircle2, Info, ChevronRight, 
  Zap, AlertTriangle, BookOpen, Layers, Library, ChevronDown, ListFilter, 
  ShieldCheck, Microscope, Cpu, BarChart3, TrendingUp, TrendingDown, History, Globe, Target,
  Scale, Book, MapPin, Clock, ListChecks, Pill, Droplets, MessageSquare, 
  Mic, Volume2, ShieldAlert, FileText, ClipboardList, Eye, Box, AlertCircle,
  Table, BarChart, HeartPulse, Scale as BalanceIcon, Clipboard, HelpCircle,
  Edit3, RefreshCw, GraduationCap, Brain, CheckSquare, Square, Plus, Image as ImageIcon,
  Check, X, ShieldPlus, ClipboardCheck, ArrowUpRight, ZapOff, Wind, 
  ShieldCheck as ShieldIcon, Anchor, Target as FocusIcon, Compass, Printer, Save,
  Package, Barcode, Shield, LayoutGrid, BoxSelect, Maximize, Orbit, Play, Gamepad2,
  Search, Thermometer, FlaskConical, Stethoscope, Briefcase, Code, Dna, FileSearch, Biohazard
} from 'lucide-react';
import { Patient, SurgicalOption, SurgeryKitTemplate } from '../../../types';
import { extractProceduresFromSynthesis, speakText, sushrutPreSurgeryAnalysisStream, sushrutPathophysiologyStream } from '../../../geminiService';
import { approveClinicalContentGuarded, runAI, manualModeMessage } from '../../Shared/AppEventToast';

/* ==========================================================
   DOCTOR DASHBOARD – SURGICAL HUB ULTIMATE v24.3
   FIX: PRECISION CODE & FUTURE APPROACHES RECOVERY
   ADD: FAILURE PREVENTION & DISEASE STAGING
   ========================================================== */

interface SurgicalPlanningTabProps {
  patient: Patient;
  aiResult: { rawResponse: string; status: string };
  onInitiateSurgery: (params: { 
    specialty: string, 
    procedure: string, 
    approach: string,
    level: 'V1' | 'V2' | 'V3',
    comorbidities: string[],
    allergies: string,
    scenario: string,
    manualMeds: string
  }) => void;
  latestSynthesis?: string;
}

const SPECIALTIES = [ 
  'General Surgery', 'Orthopedics', 'OBG', 'Surgical Gastroenterology', 
  'Neurosurgery', 'Urology', 'ENT', 'Plastic Surgery', 'Onco Surgery', 'Others' 
];

const COMMON_PROCEDURES: Record<string, string[]> = {
  'General Surgery': ['Laparoscopic Cholecystectomy', 'Appendectomy', 'Open Hernia Repair', 'Mastectomy', 'Haemorrhoidectomy'],
  'Orthopedics': ['Total Knee Replacement', 'Total Hip Replacement', 'Arthroscopy', 'ORIF Fracture Fixation'],
  'OBG': ['LSCS (C-Section)', 'Total Abdominal Hysterectomy', 'Myomectomy', 'Ovarian Cystectomy'],
  'Surgical Gastroenterology': ['Whipple Procedure', 'Gastrectomy', 'Liver Resection'],
};

const SURGICAL_APPROACHES = [
  { id: 'Laparoscopic', title: 'LAPAROSCOPIC', effectiveness: '98%', risk: 'LOW', aiPriority: true },
  { id: 'Open', title: 'STANDARD OPEN', effectiveness: '94%', risk: 'MED', aiPriority: false },
  { id: 'Robotic', title: 'ROBOTIC', effectiveness: '99%', risk: 'MIN', aiPriority: false },
  { id: 'Conservative', title: 'CONSERVATIVE', effectiveness: '60%', risk: 'VAR', aiPriority: false },
];

const PRE_SURGERY_COMORBIDITIES = ['HTN', 'DM', 'Thyroid', 'Asthma', 'CAD', 'CKD', 'Stroke', 'Liver Disease'];

const SurgicalPlanningTab: React.FC<SurgicalPlanningTabProps> = ({ 
  patient, 
  aiResult, 
  onInitiateSurgery, 
  latestSynthesis = "" 
}) => {
  const [activeSubTab, setActiveSubTab] = useState('ANATOMICAL VISUALIZATION');
  const [specialty, setSpecialty] = useState(SPECIALTIES[0]);
  const [procedure, setProcedure] = useState('');
  const [scenario, setScenario] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<'V1' | 'V2' | 'V3'>('V2');
  const [selectedApproach, setSelectedApproach] = useState<string>('Laparoscopic');
  const [showApproaches, setShowApproaches] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedProcs, setExtractedProcs] = useState<SurgicalOption[]>([]);
  const [isApproved, setIsApproved] = useState(false);

  // Advanced Pre-Surgery State
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showPatho, setShowPatho] = useState(false);
  const [selectedComorbidities, setSelectedComorbidities] = useState<string[]>(
    patient.healthSnapshot?.knownConditions ? patient.healthSnapshot.knownConditions.split(',').map(c => c.trim()) : []
  );
  const [preSurgeryMeds, setPreSurgeryMeds] = useState<any[]>([]);
  const [newMedName, setNewMedName] = useState("");
  const [newMedDose, setNewMedDose] = useState("");
  const [newMedFreq, setNewMedFreq] = useState("");
  const [preSurgeryAnalysis, setPreSurgeryAnalysis] = useState({ text: "", status: 'idle' as 'idle' | 'loading' | 'done' | 'error' });
  const [pathoAnalysis, setPathoAnalysis] = useState({ text: "", status: 'idle' as 'idle' | 'loading' | 'done' | 'error' });
  const [preOpChecklist, setPreOpChecklist] = useState({
    antibiotic: false, steroid: false, insulin: false, anticoagulant: false, antiplatelet: false, antihypertensive: false, time: ""
  });

  useEffect(() => {
    if (latestSynthesis && latestSynthesis.length > 50 && extractedProcs.length === 0) {
      const runExtraction = async () => {
        setIsExtracting(true);
        try {
          const res = await extractProceduresFromSynthesis(latestSynthesis);
          if (Array.isArray(res)) setExtractedProcs(res);
        } catch (e) {
          console.warn("Synthesis Extraction failure.");
        } finally {
          setIsExtracting(false);
        }
      };
      runExtraction();
    }
  }, [latestSynthesis, extractedProcs.length]);

  const handleSelectRecommendation = (item: SurgicalOption) => {
    setSpecialty(item.specialty);
    setProcedure(item.procedure);
    setScenario(item.rationale);
    setShowApproaches(true); 
    speakText(`Selected ${item.procedure}. Verify approach node.`, "Zephyr");
  };

  const handleRun = () => {
    if (!procedure) { alert("Select procedure from registry."); return; }
    if (!showApproaches) setShowApproaches(true);
    
    // Safety Lock Check
    if (showAdvanced && preSurgeryAnalysis.text && (preSurgeryAnalysis.text.includes("MAJOR INTERACTION") || preSurgeryAnalysis.text.includes("BLOCKING_ALERT"))) {
       if(!window.confirm("CRITICAL WARNING: Pre-Surgery Analysis detected potential risks. Proceed anyway?")) return;
    }

    onInitiateSurgery({ 
      specialty, procedure, approach: selectedApproach, scenario, manualMeds: "", level: selectedLevel,
      comorbidities: selectedComorbidities.length > 0 ? selectedComorbidities : (patient.healthSnapshot?.knownConditions ? [patient.healthSnapshot.knownConditions] : []),
      allergies: 'None reported'
    });
  };

  const runPreSurgeryAnalysis = async () => {
    setPreSurgeryAnalysis({ text: "", status: 'loading' });
    try {
      const stream = sushrutPreSurgeryAnalysisStream({ 
        patient, 
        comorbidities: selectedComorbidities, 
        medications: preSurgeryMeds 
      });
      let fullText = "";
      for await (const chunk of stream) {
        fullText += chunk;
        setPreSurgeryAnalysis(prev => ({ ...prev, text: fullText }));
      }
      setPreSurgeryAnalysis(prev => ({ ...prev, status: 'done' }));
    } catch (e) {
      setPreSurgeryAnalysis(prev => ({ ...prev, status: 'error' }));
    }
  };

  const runPathoAnalysis = async () => {
    setPathoAnalysis({ text: "", status: 'loading' });
    try {
      const stream = sushrutPathophysiologyStream({ 
        patient, 
        procedure: procedure || patient.chiefComplaint, 
        comorbidities: selectedComorbidities 
      });
      let fullText = "";
      for await (const chunk of stream) {
        fullText += chunk;
        setPathoAnalysis(prev => ({ ...prev, text: fullText }));
      }
      setPathoAnalysis(prev => ({ ...prev, status: 'done' }));
    } catch (e) {
      setPathoAnalysis(prev => ({ ...prev, status: 'error' }));
    }
  };

  const addPreSurgeryMed = () => {
    if (newMedName) {
      setPreSurgeryMeds([...preSurgeryMeds, { 
        id: Date.now(), name: newMedName, dose: newMedDose, freq: newMedFreq, action: 'Continue' 
      }]);
      setNewMedName(""); setNewMedDose(""); setNewMedFreq("");
    }
  };

  const parsedSections = useMemo(() => {
    if (!aiResult.rawResponse) return {};
    const sections: Record<string, string> = {};
    const markers = [ 
      'CLINICAL NEED ANALYSIS', 'SKIN INCISION', 'DISSECTION PLAN', 
      'VITAL ORGANS AT RISK', 'NEUROVASCULAR BUNDLE AWARENESS', 
      'INTRA-OPERATIVE MEDICATIONS', 'POST-OPERATIVE PLAN', 
      'POST-OP IV FLUIDS', 'POST-OP ANTIBIOTICS', 'POST-OP ANALGESICS',
      'FUTURE ADVANCED APPROACHES', 'MOLECULAR TARGETS', 'PERSONALIZED THERAPY DELIVERY',
      'CLINICAL PRECISION CODE', 'COMPLICATIONS PREVIEW', 'EXPECTED OUTCOMES', 'SURGICAL PROS & CONS',
      'CLINICAL SELECTION RATIONALE', 'BIOLOGICAL RATIONALE'
    ];
    
    markers.forEach((m, idx) => {
      const regex = new RegExp(`${m}\\s*:`, 'i');
      const startMatch = aiResult.rawResponse.match(regex);
      if (!startMatch) return;
      
      const start = startMatch.index! + startMatch[0].length;
      let end = aiResult.rawResponse.length;
      
      for (const nextM of markers) {
        if (nextM === m) continue;
        const nextRegex = new RegExp(`${nextM}\\s*:`, 'i');
        const nextMatch = aiResult.rawResponse.substring(start).match(nextRegex);
        if (nextMatch) {
          const potentialEnd = start + nextMatch.index!;
          if (potentialEnd < end) end = potentialEnd;
        }
      }
      
      sections[m] = aiResult.rawResponse.substring(start, end).trim();
    });
    return sections;
  }, [aiResult.rawResponse]);

  const preSurgeryParsed = useMemo(() => {
    if (!preSurgeryAnalysis.text) return {};
    const data: Record<string, string> = {};
    const markers = ['SECTION 1', 'SECTION 2', 'SECTION 3', 'SECTION 4', 'SECTION 5', 'SECTION 6'];
    markers.forEach((m, idx) => {
      const start = preSurgeryAnalysis.text.indexOf(m);
      if (start === -1) return;
      let end = preSurgeryAnalysis.text.length;
      for (const nextM of markers.slice(idx + 1)) {
        const pos = preSurgeryAnalysis.text.indexOf(nextM);
        if (pos !== -1) {
           if(pos < end) end = pos;
        }
      }
      data[m] = preSurgeryAnalysis.text.substring(start, end).trim();
    });
    return data;
  }, [preSurgeryAnalysis.text]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-700 pb-40 scrollable-node">
      
      {/* 🧬 SURGICAL REGISTRY HUD */}
      <div className="bg-[#111827] border border-indigo-500/20 rounded-[40px] p-8 shadow-4xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none"><LayoutGrid size={200} /></div>
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8 border-b border-white/5 pb-6 relative z-10">
           <div className="flex items-center gap-6">
              <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl">
                 <Scissors size={24} />
              </div>
              <div>
                 <h3 className="text-xl font-black text-white uppercase italic tracking-tighter leading-none">Surgical Registry</h3>
                 <p className="text-[8px] font-black text-indigo-500 uppercase tracking-widest mt-1 italic">V24.3 MASTER COCKPIT</p>
              </div>
           </div>
           
           <div className="flex items-center gap-3 bg-black/40 p-1.5 rounded-xl border border-white/5">
              {['V1', 'V2', 'V3'].map((lvl) => (
                <button 
                  key={lvl} 
                  onClick={() => setSelectedLevel(lvl as any)}
                  className={`px-6 py-2 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${selectedLevel === lvl ? 'bg-indigo-600 text-white shadow-xl italic' : 'text-gray-600 hover:text-white'}`}
                >
                  {lvl}
                </button>
              ))}
           </div>
        </div>

        {/* 🔷 ADVANCED PRE-SURGERY INTELLIGENCE BUTTON */}
        <div className="mb-8 relative z-10">
           <button 
             onClick={() => setShowAdvanced(!showAdvanced)}
             className="w-full py-4 bg-gradient-to-r from-blue-900/40 to-indigo-900/40 border border-blue-500/30 hover:border-blue-500/60 rounded-2xl text-blue-300 font-black uppercase text-[10px] tracking-[0.2em] shadow-lg flex items-center justify-center gap-3 transition-all"
           >
              {showAdvanced ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              ADVANCED PRE-SURGERY INTELLIGENCE
           </button>

           {showAdvanced && (
             <div className="mt-6 p-6 bg-black/40 border border-blue-500/20 rounded-[30px] animate-in slide-in-from-top-4 space-y-8">
                
                {/* SECTION A: COMORBIDITY MATRIX */}
                <div>
                   <h4 className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-3">Comorbidity Matrix</h4>
                   <div className="flex flex-wrap gap-2">
                      {[...PRE_SURGERY_COMORBIDITIES, 'None'].map(c => (
                        <button
                          key={c}
                          onClick={() => {
                             if (c === 'None') setSelectedComorbidities([]);
                             else setSelectedComorbidities(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
                          }}
                          className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase border transition-all ${selectedComorbidities.includes(c) ? 'bg-blue-600 text-white border-blue-500' : 'bg-[#0a0f18] text-gray-500 border-gray-800'}`}
                        >
                           {c}
                        </button>
                      ))}
                   </div>
                </div>

                {/* SECTION A CONTINUED: MEDICATION ENTRY */}
                <div className="bg-[#111827] p-5 rounded-2xl border border-gray-800">
                   <h4 className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3">Current Medication Details</h4>
                   <div className="flex flex-wrap gap-2 mb-3">
                      <input placeholder="Drug Name" value={newMedName} onChange={e => setNewMedName(e.target.value)} className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-[10px] text-white w-32" />
                      <input placeholder="Dose" value={newMedDose} onChange={e => setNewMedDose(e.target.value)} className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-[10px] text-white w-20" />
                      <input placeholder="Freq" value={newMedFreq} onChange={e => setNewMedFreq(e.target.value)} className="bg-black/50 border border-gray-800 rounded-lg px-3 py-2 text-[10px] text-white w-20" />
                      <button onClick={addPreSurgeryMed} className="px-3 py-2 bg-blue-600 rounded-lg text-white"><Plus size={14} /></button>
                   </div>
                   <div className="space-y-2">
                      {preSurgeryMeds.map((m, i) => (
                        <div key={i} className="flex items-center justify-between text-[10px] text-gray-400 bg-white/5 px-3 py-2 rounded-lg">
                           <span>{m.name} {m.dose} {m.freq}</span>
                           <div className="flex gap-2">
                              {['Continue', 'Stop', 'Replace'].map(act => (
                                <button key={act} onClick={() => {
                                   const newMeds = [...preSurgeryMeds];
                                   newMeds[i].action = act;
                                   setPreSurgeryMeds(newMeds);
                                }} className={`px-2 py-0.5 rounded ${m.action === act ? 'bg-blue-600 text-white' : 'bg-gray-800'}`}>{act}</button>
                              ))}
                              <button onClick={() => setPreSurgeryMeds(prev => prev.filter((_, idx) => idx !== i))}><X size={12}/></button>
                           </div>
                        </div>
                      ))}
                   </div>
                </div>

                <div className="flex justify-center">
                   <button 
                     onClick={runPreSurgeryAnalysis}
                     disabled={preSurgeryAnalysis.status === 'loading'}
                     className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-[9px] font-black uppercase tracking-widest shadow-xl flex items-center gap-2"
                   >
                      {preSurgeryAnalysis.status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      AI Optimize Pre-Surgery Intelligence
                   </button>
                </div>

                {/* AI OUTPUT SECTIONS - ENHANCED FOR FAIL PREVENTION & STAGING */}
                {preSurgeryAnalysis.text && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
                     <div className="bg-black/20 p-5 rounded-2xl border border-white/5">
                        <h5 className="text-[10px] font-black text-red-500 uppercase tracking-widest mb-3 flex items-center gap-2"><ShieldAlert size={14} /> Fail Prevention Radar</h5>
                        <div className="prose prose-invert max-w-none text-[11px] text-slate-300 font-medium italic whitespace-pre-wrap">
                           {preSurgeryParsed['SECTION 3'] || "Analyzing risks..."}
                        </div>
                     </div>
                     <div className="bg-black/20 p-5 rounded-2xl border border-white/5">
                        <h5 className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-3 flex items-center gap-2"><Layers size={14} /> Pathological Staging</h5>
                        <div className="prose prose-invert max-w-none text-[11px] text-slate-300 font-medium italic whitespace-pre-wrap">
                           {preSurgeryParsed['SECTION 4'] || "Staging disease process..."}
                        </div>
                     </div>
                     <div className="col-span-2 bg-black/40 p-5 rounded-2xl border border-white/5">
                        <h5 className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-3 flex items-center gap-2"><Droplets size={14} /> Oxygen & Perfusion Radar</h5>
                        <div className="prose prose-invert max-w-none text-[11px] text-slate-300 font-medium italic whitespace-pre-wrap leading-relaxed">
                           {preSurgeryParsed['SECTION 5'] || "Evaluating tissue delivery..."}
                        </div>
                     </div>
                  </div>
                )}

                {/* SECTION D: PERI-OPERATIVE PLAN */}
                <div className="bg-[#111827] p-5 rounded-2xl border border-gray-800">
                   <h4 className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3">Peri-Operative Medication Plan</h4>
                   <div className="grid grid-cols-2 gap-2">
                      {Object.keys(preOpChecklist).filter(k => k !== 'time').map(k => (
                        <label key={k} className="flex items-center gap-2 text-[10px] text-gray-400 cursor-pointer">
                           <input 
                             type="checkbox" 
                             checked={(preOpChecklist as any)[k]} 
                             onChange={e => setPreOpChecklist({...preOpChecklist, [k]: e.target.checked, time: new Date().toLocaleTimeString()})}
                             className="rounded bg-gray-800 border-gray-700 text-blue-600"
                           />
                           {k.replace(/([A-Z])/g, ' $1').toUpperCase()}
                        </label>
                      ))}
                   </div>
                   {preOpChecklist.antibiotic && <p className="text-[8px] text-emerald-500 mt-2">Antibiotic Time: {preOpChecklist.time}</p>}
                </div>
                
                {/* SECTION E: SAFETY LOCK DISPLAY */}
                <div className="flex items-center justify-between bg-emerald-950/20 p-4 rounded-xl border border-emerald-500/20">
                   <div className="flex items-center gap-3">
                      <ShieldCheck size={18} className="text-emerald-500" />
                      <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Surgery Safety Lock</span>
                   </div>
                   <span className="text-[9px] font-bold text-white uppercase">{preSurgeryMeds.length > 0 && preSurgeryAnalysis.text ? "VERIFIED" : "PENDING CLEARANCE"}</span>
                </div>
                
                {/* ADVANCED CLINICAL SCIENCE INTELLIGENCE LAYER */}
                <div className="pt-4 border-t border-white/5">
                   <button 
                     onClick={() => setShowPatho(!showPatho)}
                     className="w-full py-4 bg-gradient-to-r from-purple-900/40 to-pink-900/40 border border-purple-500/30 hover:border-purple-500/60 rounded-2xl text-purple-300 font-black uppercase text-[10px] tracking-[0.2em] shadow-lg flex items-center justify-center gap-3 transition-all"
                   >
                      {showPatho ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      🧬 PATHOPHYSIOLOGY & MOLECULAR INTERPRETATION
                   </button>

                   {showPatho && (
                     <div className="mt-4 p-6 bg-black/40 border border-purple-500/20 rounded-[30px] animate-in slide-in-from-top-4 space-y-6">
                        <div className="flex justify-center">
                           <button 
                             onClick={runPathoAnalysis}
                             disabled={pathoAnalysis.status === 'loading'}
                             className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl text-[9px] font-black uppercase tracking-widest shadow-xl flex items-center gap-2"
                           >
                              {pathoAnalysis.status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <Biohazard size={14} />}
                              Generate Scientific Analysis
                           </button>
                        </div>
                        
                        {pathoAnalysis.text && (
                          <div className="bg-[#111827] p-6 rounded-2xl border border-white/5">
                             <div className="prose prose-invert max-w-none text-xs text-slate-300 font-medium italic whitespace-pre-wrap font-mono custom-markdown-rendering">
                                {pathoAnalysis.text}
                             </div>
                             <button className="mt-6 w-full py-3 bg-white/5 border border-white/10 text-gray-400 hover:text-white rounded-xl text-[9px] font-black uppercase tracking-widest">
                                📄 GENERATE PATHOPHYSIOLOGY REPORT
                             </button>
                          </div>
                        )}
                     </div>
                   )}
                </div>
                
                {/* SECTION F: REPORT GEN */}
                <button className="w-full py-3 bg-white/5 border border-white/10 text-gray-400 hover:text-white rounded-xl text-[9px] font-black uppercase tracking-widest mt-4">
                   Generate Medication Clearance Report
                </button>

             </div>
           )}
        </div>

        {/* 🚀 SINGLE-LINE PRIMARY ACTION GATES */}
        <div className="grid grid-cols-2 gap-4 mb-8 relative z-10">
           <button 
             onClick={() => { setActiveSubTab('FUTURE RESEARCH'); handleRun(); }}
             className={`group bg-gradient-to-r ${activeSubTab === 'FUTURE RESEARCH' ? 'from-amber-600/30 to-indigo-600/20 border-amber-500/60' : 'from-amber-600/10 to-transparent border-amber-500/20'} border hover:border-amber-500/50 p-5 rounded-2xl transition-all flex items-center gap-4 shadow-xl active:scale-95`}
           >
              <div className="w-10 h-10 bg-amber-600 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                 <Microscope size={20} />
              </div>
              <div className="text-left">
                 <h4 className="text-[10px] font-black text-white uppercase italic tracking-widest">Future Approaches</h4>
                 <p className="text-[7px] text-amber-500/60 font-bold uppercase tracking-widest mt-0.5">Molecular Targets Ingress</p>
              </div>
           </button>

           <button 
             onClick={() => { setActiveSubTab('PRECISION CODE'); handleRun(); }}
             className={`group bg-gradient-to-r ${activeSubTab === 'PRECISION CODE' ? 'from-emerald-600/30 to-indigo-600/20 border-emerald-500/60' : 'from-emerald-600/10 to-transparent border-emerald-500/20'} border hover:border-emerald-500/50 p-5 rounded-2xl transition-all flex items-center gap-4 shadow-xl active:scale-95`}
           >
              <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                 <Code size={20} />
              </div>
              <div className="text-left">
                 <h4 className="text-[10px] font-black text-white uppercase italic tracking-widest">Precision Code</h4>
                 <p className="text-[7px] text-emerald-500/60 font-bold uppercase tracking-widest mt-0.5">LOS & Infection Shield</p>
              </div>
           </button>
        </div>

        {/* RECO GRID - TIGHTER */}
        <div className="space-y-4 relative z-10 mb-8">
           <p className="text-[8px] font-black text-cyan-500 uppercase tracking-widest italic flex items-center gap-2">
              <Sparkles size={12} className="animate-pulse" /> 
              Autonomous Case Match
           </p>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {extractedProcs.length > 0 ? extractedProcs.map((item, idx) => (
                <button 
                  key={idx} 
                  onClick={() => handleSelectRecommendation(item)}
                  className={`p-5 rounded-2xl border transition-all text-left group relative overflow-hidden flex flex-col justify-center ${procedure === item.procedure ? 'bg-cyan-600/10 border-cyan-500/40 shadow-xl' : 'bg-[#0a0f18] border-gray-800 hover:border-cyan-500/20'}`}
                >
                   <div className="flex justify-between items-center relative z-10">
                      <p className="text-sm font-black text-white uppercase italic group-hover:text-cyan-400 transition-colors leading-none">{item.procedure}</p>
                      <ArrowUpRight size={14} className="text-gray-700" />
                   </div>
                </button>
              )) : (
                <div className="col-span-2 p-6 bg-black/20 border border-dashed border-gray-800 rounded-2xl text-center opacity-30">
                   <p className="text-[9px] font-black text-gray-700 uppercase tracking-widest">Waiting for logic synthesis...</p>
                </div>
              )}
           </div>
        </div>

        {/* MANUAL SELECTORS - DENSE */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10 mb-8">
           <div className="space-y-2">
             <label className="text-[8px] font-black text-gray-600 uppercase tracking-widest ml-2 italic">Specialty</label>
             <select value={specialty} onChange={e => setSpecialty(e.target.value)} className="w-full bg-[#0a0f18] border border-gray-800 rounded-xl px-4 py-3 text-[10px] font-black uppercase text-white outline-none focus:border-indigo-500 appearance-none shadow-inner">
               {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
             </select>
           </div>
           <div className="space-y-2">
             <label className="text-[8px] font-black text-gray-600 uppercase tracking-widest ml-2 italic">Target Procedure</label>
             <input list="procedures-list" value={procedure} onChange={e => { setProcedure(e.target.value); if(e.target.value.length > 5) setShowApproaches(true); }} placeholder="Designate Procedure..." className="w-full bg-[#0a0f18] border border-gray-800 rounded-xl px-4 py-3 text-[10px] font-black uppercase text-white outline-none focus:border-indigo-500 shadow-inner" />
             <datalist id="procedures-list">{(COMMON_PROCEDURES[specialty] || []).map(p => <option key={p} value={p} />)}</datalist>
           </div>
        </div>

        {/* 📋 SINGLE-LINE AVAILABLE CLINICAL APPROACHES */}
        <div className="space-y-4 relative z-10 mb-8 border-t border-white/5 pt-6">
           <div className="flex items-center justify-between px-2">
              <p className="text-[8px] font-black text-indigo-400 uppercase tracking-widest italic flex items-center gap-2">
                 <Layers size={14} /> Available Clinical Approaches {procedure && `for ${procedure}`}
              </p>
           </div>
           <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-2">
              {SURGICAL_APPROACHES.map(app => (
                <button 
                  key={app.id} 
                  onClick={() => { setSelectedApproach(app.id); setShowApproaches(true); }}
                  className={`min-w-[160px] p-4 rounded-2xl border transition-all text-left group relative overflow-hidden ${selectedApproach === app.id ? 'bg-indigo-600/10 border-indigo-500/40 shadow-xl' : 'bg-[#0a0f18] border-gray-800 hover:border-gray-700'}`}
                >
                   <div className="flex justify-between items-center mb-2">
                      <h4 className={`text-[10px] font-black italic uppercase ${selectedApproach === app.id ? 'text-white' : 'text-gray-400'}`}>{app.title}</h4>
                      {app.aiPriority && <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />}
                   </div>
                   <div className="flex items-center justify-between text-[7px] font-bold text-gray-600 uppercase tracking-widest">
                      <span>Eff: {app.effectiveness}</span>
                      <span className={app.risk === 'LOW' || app.risk === 'MIN' ? 'text-emerald-500' : 'text-amber-500'}>Risk: {app.risk}</span>
                   </div>
                   {selectedApproach === app.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500" />}
                </button>
              ))}
           </div>
        </div>

        <button 
          onClick={handleRun} 
          disabled={aiResult.status === 'loading' || !procedure} 
          className="w-full py-6 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-white rounded-3xl font-black uppercase text-xs tracking-[0.4em] shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-6 border border-white/10 italic group"
        >
          {aiResult.status === 'loading' ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={24} className="group-hover:rotate-12 transition-transform" />} 
          <span>[ INITIATE SURGICAL SYNTHESIS ]</span>
        </button>
      </div>

      {/* 🧬 SUB-TAB NAVIGATION - DENSE */}
      <div className="flex bg-[#0a0f18]/80 backdrop-blur-xl p-1.5 rounded-2xl border border-white/5 shadow-inner overflow-x-auto scrollbar-hide max-w-full shrink-0">
        {[
          { id: 'ANATOMICAL VISUALIZATION', icon: Layers },
          { id: 'PRECISION CODE', icon: Code },
          { id: 'FUTURE RESEARCH', icon: Microscope },
          { id: 'PATHOPHYSIOLOGY', icon: Brain },
          { id: 'SURGICAL STEPS', icon: Scissors },
          { id: 'POST-OP PLAN', icon: HeartPulse }
        ].map(subTab => (
          <button 
            key={subTab.id} 
            onClick={() => setActiveSubTab(subTab.id)}
            className={`px-6 py-2.5 rounded-xl text-[8px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${activeSubTab === subTab.id ? 'bg-indigo-600 text-white shadow-lg italic' : 'text-gray-600 hover:text-gray-300'}`}
          >
             <subTab.icon size={12} />
             {subTab.id}
          </button>
        ))}
      </div>

      {/* 🖼️ RESULTS WORKSPACE */}
      {aiResult.rawResponse ? (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-700">
          
          {activeSubTab === 'PATHOPHYSIOLOGY' && (
            <div className="bg-[#111827] border border-indigo-500/10 rounded-[40px] p-10 shadow-4xl space-y-8 relative overflow-hidden animate-in slide-in-from-right-4">
              <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none scale-150"><Brain size={200} /></div>
              <div className="flex items-center gap-4 mb-2 relative z-10 border-b border-white/5 pb-4">
                <div className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_10px_indigo]" />
                <h3 className="text-xl font-black text-white uppercase italic tracking-tighter leading-none">Biological Rationale</h3>
              </div>
              <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5 shadow-inner min-h-[250px] relative z-10">
                <div className="prose prose-invert max-w-none text-base text-slate-300 font-medium italic leading-relaxed whitespace-pre-wrap font-mono custom-markdown-rendering">
                  {parsedSections['BIOLOGICAL RATIONALE'] || "Modeling pathophysiology logic..."}
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'PRECISION CODE' && (
            <div className="bg-[#111827] border border-cyan-500/20 rounded-[40px] p-10 shadow-4xl space-y-8 relative overflow-hidden animate-in slide-in-from-bottom-4">
               <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none scale-150"><Code size={200} /></div>
               <div className="flex items-center gap-4 mb-2 relative z-10 border-b border-white/5 pb-4">
                <div className="w-10 h-10 bg-cyan-600 rounded-xl flex items-center justify-center text-white shadow-lg">
                   <Code size={20} />
                </div>
                <div>
                   <h3 className="text-xl font-black text-white uppercase italic tracking-tighter leading-none">Clinical Precision Code</h3>
                   <p className="text-[7px] font-black text-cyan-500 uppercase tracking-widest mt-0.5">LOS Reduction | Infection Shield</p>
                </div>
               </div>
               <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5 shadow-inner min-h-[300px] relative z-10">
                  <div className="prose prose-invert max-w-none text-[15px] text-slate-100 font-medium italic leading-relaxed whitespace-pre-wrap font-mono custom-markdown-rendering">
                     {parsedSections['CLINICAL PRECISION CODE'] || "Synthesizing precision protocols..."}
                  </div>
               </div>
            </div>
          )}

          {activeSubTab === 'FUTURE RESEARCH' && (
            <div className="space-y-8 animate-in slide-in-from-right-4 duration-700">
               <div className="bg-[#111827] border border-indigo-500/20 rounded-[40px] p-10 shadow-4xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none rotate-12"><Dna size={200} /></div>
                  <div className="flex items-center gap-4 mb-6 border-b border-white/5 pb-4">
                    <div className="w-10 h-10 bg-indigo-600/20 rounded-xl flex items-center justify-center text-indigo-500 border border-indigo-500/20">
                       <Microscope size={20} />
                    </div>
                    <h3 className="text-xl font-black text-white uppercase italic tracking-tighter leading-none">Future Science Node</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                     <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5 shadow-inner">
                        <h4 className="text-[9px] font-black text-indigo-500 uppercase tracking-widest mb-4">Upcoming Approaches</h4>
                        <div className="prose prose-invert max-w-none text-[13px] text-slate-300 font-medium italic leading-relaxed whitespace-pre-wrap font-mono custom-markdown-rendering">
                           {parsedSections['FUTURE ADVANCED APPROACHES'] || "Scanning global oncology streams..."}
                        </div>
                     </div>
                     <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5 shadow-inner">
                        <h4 className="text-[9px] font-black text-indigo-400 uppercase tracking-widest mb-4">Molecular Targets</h4>
                        <div className="prose prose-invert max-w-none text-[13px] text-slate-300 font-medium italic leading-relaxed whitespace-pre-wrap font-mono custom-markdown-rendering">
                           {parsedSections['MOLECULAR TARGETS'] || "Mapping biomarkers..."}
                        </div>
                     </div>
                  </div>
               </div>
            </div>
          )}

          {activeSubTab === 'SURGICAL STEPS' && (
            <div className="bg-[#111827] border border-white/5 rounded-[40px] p-10 shadow-4xl space-y-8 relative overflow-hidden animate-in slide-in-from-left-4">
              <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none"><Scissors size={200} /></div>
              <div className="flex items-center gap-4 mb-2 relative z-10 border-b border-white/5 pb-4">
                <h3 className="text-xl font-black text-white uppercase italic tracking-tighter leading-none">Intra-Operative Blueprint</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5">
                  <h4 className="text-[9px] font-black text-indigo-500 uppercase tracking-widest mb-4">Incision & Dissection</h4>
                  <div className="text-[13px] text-slate-300 italic leading-relaxed whitespace-pre-wrap">
                    {parsedSections['SKIN INCISION'] && `SKIN: ${parsedSections['SKIN INCISION']}\n\n`}
                    {parsedSections['DISSECTION PLAN'] && `DISSECTION: ${parsedSections['DISSECTION PLAN']}`}
                  </div>
                </div>
                <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5">
                  <h4 className="text-[9px] font-black text-red-500 uppercase tracking-widest mb-4">Organs & Vessels at Risk</h4>
                  <div className="text-[13px] text-slate-300 italic leading-relaxed whitespace-pre-wrap">
                    {parsedSections['VITAL ORGANS AT RISK'] && `ORGANS: ${parsedSections['VITAL ORGANS AT RISK']}\n\n`}
                    {parsedSections['NEUROVASCULAR BUNDLE AWARENESS'] && `NEUROVASCULAR: ${parsedSections['NEUROVASCULAR BUNDLE AWARENESS']}`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'POST-OP PLAN' && (
            <div className="bg-[#111827] border border-white/5 rounded-[40px] p-10 shadow-4xl space-y-8 relative overflow-hidden animate-in slide-in-from-bottom-4">
              <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none"><HeartPulse size={200} /></div>
              <div className="flex items-center gap-4 mb-2 relative z-10 border-b border-white/5 pb-4">
                <h3 className="text-xl font-black text-white uppercase italic tracking-tighter leading-none">Post-Operative Recovery</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5">
                   <h4 className="text-[9px] font-black text-emerald-500 uppercase tracking-widest mb-4">Medications & Fluids</h4>
                   <div className="text-[13px] text-slate-300 italic leading-relaxed whitespace-pre-wrap">
                      {parsedSections['POST-OP ANTIBIOTICS'] && `ANTIBIOTICS: ${parsedSections['POST-OP ANTIBIOTICS']}\n\n`}
                      {parsedSections['POST-OP ANALGESICS'] && `ANALGESICS: ${parsedSections['POST-OP ANALGESICS']}\n\n`}
                      {parsedSections['POST-OP IV FLUIDS'] && `IV FLUIDS: ${parsedSections['POST-OP IV FLUIDS']}`}
                   </div>
                </div>
                <div className="bg-[#05070a] p-8 rounded-[30px] border border-white/5">
                   <h4 className="text-[9px] font-black text-cyan-500 uppercase tracking-widest mb-4">Strategy & Outcome</h4>
                   <div className="text-[13px] text-slate-300 italic leading-relaxed whitespace-pre-wrap">
                      {parsedSections['POST-OPERATIVE PLAN'] && `PLAN: ${parsedSections['POST-OPERATIVE PLAN']}\n\n`}
                      {parsedSections['EXPECTED OUTCOMES'] && `OUTCOMES: ${parsedSections['EXPECTED OUTCOMES']}`}
                   </div>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'ANATOMICAL VISUALIZATION' && (
            <div className="bg-[#0a0f18] p-10 rounded-[40px] border border-indigo-500/20 shadow-4xl relative overflow-hidden">
               <div className="flex items-center gap-3 mb-6">
                  <Target size={14} className="text-indigo-500" />
                  <h4 className="text-[8px] font-black text-gray-500 uppercase tracking-widest italic">Unified Surgical Protocol Synthesis</h4>
               </div>
               <div className="prose prose-invert max-w-none text-base text-slate-300 font-medium italic leading-relaxed whitespace-pre-wrap font-mono custom-markdown-rendering">
                  {aiResult.rawResponse}
               </div>
            </div>
          )}

          <div className="bg-[#111827] border border-indigo-500/20 rounded-[40px] p-10 shadow-3xl text-center">
             <div className="max-w-xl mx-auto space-y-4 mb-8">
                <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">Clinical Authorization</h2>
                <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">
                   Confirmation locks path and dispatches prep tasks to Ward/OT.
                </p>
             </div>

             <button 
                onClick={() => { if(approveClinicalContentGuarded()) setIsApproved(true); }}
                disabled={isApproved || !procedure}
                className={`w-full py-8 rounded-[35px] font-black uppercase text-sm tracking-[0.2em] transition-all duration-500 flex items-center justify-center gap-6 italic border-2 ${isApproved ? 'bg-emerald-600 text-white border-emerald-400 shadow-xl' : 'bg-[#0a0f18] border-gray-800 text-gray-700 hover:border-indigo-500/30'}`}
             >
                {isApproved ? (
                   <>
                      <CheckCircle2 size={32} className="animate-in zoom-in" /> 
                      <span>PATHWAY SECURED</span>
                   </>
                ) : (
                   <span>[ AUTHORIZE SURGERY NODE ]</span>
                )}
             </button>
          </div>
        </div>
      ) : aiResult.status === 'loading' && (
        <div className="py-24 flex flex-col items-center gap-6 opacity-30">
           <Loader2 size={48} className="text-indigo-500 animate-spin" />
           <p className="text-sm font-black text-white uppercase tracking-[0.6em] animate-pulse">Logic Synthesis Inbound...</p>
        </div>
      )}

      {/* CORE SAFETY FOOTER */}
      <div className="p-8 bg-[#0a0f18] border border-white/5 rounded-[40px] flex items-start gap-8 shadow-inner opacity-50">
          <ShieldCheck size={28} className="text-indigo-500/40 shrink-0 mt-1" />
          <p className="text-xs font-black text-white uppercase italic tracking-tight leading-relaxed text-left">
             DISCLAIMER: AI PROVIDES ADVISORY NODES ONLY. INTERVENTIONS REMAIN THE SOLE RESPONSIBILITY OF THE OPERATING CONSULTANT.
          </p>
      </div>
    </div>
  );
};

export default SurgicalPlanningTab;
