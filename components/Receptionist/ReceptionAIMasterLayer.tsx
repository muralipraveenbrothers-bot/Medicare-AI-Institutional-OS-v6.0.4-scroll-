
import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  Sparkles, Clock, Megaphone, Volume2, HeartPulse, UserCheck, ShieldCheck, Activity
} from "lucide-react";
import { speakText } from "../../geminiService";

interface MasterLayerProps {
  waitingCount: number;
  activePatients: number;
  lastAction?: string; 
  onClearAction: () => void;
}

const STAFF_MOTIVATIONS = [
  "టీం, మీ అంకితభావం రోగుల ప్రాణాలను కాపాడుతుంది. గర్వంగా పని చేయండి. (Team, your dedication saves lives. Work with pride.)",
  "మంచి చిరునవ్వుతో రోగులను పలకరించండి. అది వారికి సగం ధైర్యాన్ని ఇస్తుంది. (Greet with a smile, it gives them half the courage.)",
  "ప్రతి పేషెంట్ ఒక ప్రాణం. మన సేవే వారి ప్రాణధారం. (Every patient is a life. Our service is their lifeline.)",
  "నిర్వహణలో క్రమశిక్షణే మన ఆసుపత్రి కీర్తికి ఆధారం. (Discipline in management is the basis of our hospital's reputation.)"
];

const HEALTH_TIPS = [
  {
    te: "ప్రతిరోజూ కనీసం 3 లీటర్ల నీరు త్రాగండి. ఇది మీ మూత్రపిండాల ఆరోగ్యానికి చాలా మంచిది.",
    en: "Drink at least 3 liters of water daily to maintain peak kidney health.",
    hi: "गुर्दे के स्वास्थ्य के लिए प्रतिदिन कम से कम 3 लीटर पानी पिएं।"
  },
  {
    te: "ఉప్పు వాడకం తగ్గించండి. దీనివల్ల రక్తపోటు (BP) నియంత్రణలో ఉంటుంది.",
    en: "Reduce salt intake to keep your blood pressure under control.",
    hi: "रक्तचाप को नियंत्रित करने के लिए नमक का सेवन कम करें।"
  },
  {
    te: "రోజుకు 30 నిమిషాలు నడవడం గుండె ఆరోగ్యానికి ఎంతో మేలు చేస్తుంది.",
    en: "Walking for 30 minutes daily is great for heart health.",
    hi: "दिल की सेहत के लिए रोज 30 मिनट टहलना बहुत फायदेमंद होता है।"
  },
  {
    te: "జలుబు, జ్వరం వచ్చినప్పుడు సొంత వైద్యం కంటే డాక్టర్ సలహా తీసుకోవడం ఉత్తమం.",
    en: "Always consult a doctor for fever rather than self-medicating.",
    hi: "बुखार के लिए स्व-दवा के बजाय हमेशा डॉक्टर से परामर्श लें।"
  },
  {
    te: "రాత్రివేళ 7 గంటల నిద్ర మీ రోగనిరోధక శక్తిని పెంచుతుంది.",
    en: "7 hours of sleep at night boosts your immune system recovery.",
    hi: "रात में 7 घंटे की नींद आपकी रोग प्रतिरोधक क्षमता को बढ़ाती है।"
  },
  {
    te: "ఆకుకూరలు, పండ్లు ఎక్కువగా తీసుకోవడం వల్ల జీర్ణక్రియ మెరుగుపడుతుంది.",
    en: "High fiber fruits and greens significantly improve digestion.",
    hi: "फाइबर युक्त फल और सब्जियां पाचन में सुधार करती हैं।"
  }
];

const GREETINGS = {
  MORNING: {
    te: "శుభోదయం. డాక్టర్ కన్సల్టేషన్లు సమయానికి జరుగుతున్నాయి. సహకరించినందుకు ధన్యవాదాలు.",
    en: "Good morning. Consultations are on track. Thank you for your cooperation.",
    hi: "सुप्रभात। परामर्श समय पर चल रहे हैं। सहयोग के लिए धन्यवाद।"
  },
  AFTERNOON: {
    te: "నమస్కారం. వేచి ఉన్న వారు దయచేసి ఓపిక పట్టండి. మీకు నీరు కావాలంటే సిబ్బందిని అడగండి.",
    en: "Namaskaram. Patients in waiting, please be patient. Inform staff if you need water.",
    hi: "नमस्ते। प्रतीक्षा कर रहे लोग कृपया धैर्य रखें। पानी चाहिए तो स्टाफ को बताएं।"
  },
  EVENING: {
    te: "దయచేసి రిపోర్టులను కౌంటర్లో అందజేయండి. ఇది కన్సల్టేషన్ వేగాన్ని పెంచుతుంది.",
    en: "Please submit all reports at the counter for faster processing.",
    hi: "कृपया तेजी से परामर्श के लिए सभी रिपोर्ट काउंटर पर जमा करें।"
  }
};

export const ReceptionAIMasterLayer: React.FC<MasterLayerProps> = ({ 
  waitingCount, 
  activePatients, 
  lastAction, 
  onClearAction 
}) => {
  const [currentTip, setCurrentTip] = useState<string>("");
  const tipIndexRef = useRef(0);

  useEffect(() => {
    const announce = () => {
      const hour = new Date().getHours();
      let block: 'MORNING' | 'AFTERNOON' | 'EVENING' = 'MORNING';
      if (hour >= 12 && hour < 16) block = 'AFTERNOON';
      else if (hour >= 16) block = 'EVENING';

      const timeIndex = tipIndexRef.current;
      const tipObj = HEALTH_TIPS[timeIndex % HEALTH_TIPS.length];
      const motivation = STAFF_MOTIVATIONS[timeIndex % STAFF_MOTIVATIONS.length];
      
      // Language Logic: Mostly Telugu (70% weight)
      const rand = Math.random();
      let lang: 'te' | 'en' | 'hi' = 'te';
      if (rand > 0.7 && rand <= 0.9) lang = 'en';
      else if (rand > 0.9) lang = 'hi';

      const greeting = GREETINGS[block][lang];
      const tip = tipObj[lang];
      
      const fullSpeech = `Attention Staff: ${motivation} ... For our visitors: ${greeting} ... ${tip}`;
      
      setCurrentTip(tip);
      speakText(fullSpeech, "Zephyr", lang === 'te' ? 'Telugu' : lang === 'hi' ? 'Hindi' : 'English');
      tipIndexRef.current++;
    };

    // Initial Trigger
    const initialTimer = setTimeout(announce, 5000);
    const interval = setInterval(announce, 2 * 60 * 60 * 1000); // 2 Hours

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in duration-700">
      
      {/* 🧬 LIVE ANNOUNCEMENT TICKER */}
      <div className="bg-[#111827] border border-cyan-500/20 rounded-[45px] p-8 shadow-2xl relative overflow-hidden group">
         <div className="absolute top-0 right-0 p-6 opacity-[0.05] group-hover:scale-110 transition-transform"><Megaphone size={80} /></div>
         <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 bg-cyan-600/10 rounded-xl flex items-center justify-center text-cyan-500 border border-cyan-500/20 shadow-inner animate-pulse">
               <Volume2 size={20} />
            </div>
            <span className="text-[10px] font-black text-cyan-500 uppercase tracking-[0.5em] italic">Active Awareness Pulse</span>
         </div>
         <div className="bg-black/40 rounded-[30px] p-6 border border-white/5 shadow-inner">
            <p className="text-lg font-black text-white italic leading-relaxed">
               "{currentTip || "Synchronizing with the next health guidance node..."}"
            </p>
            <div className="flex items-center gap-3 mt-4">
               <Clock size={14} className="text-gray-700" />
               <span className="text-[9px] font-bold text-gray-700 uppercase tracking-widest italic">Cycle triggers every 2 hours</span>
            </div>
         </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
         {/* STAFF MOTIVATION NODE */}
         <div className="bg-[#111827] border border-indigo-500/20 p-8 rounded-[45px] shadow-lg relative overflow-hidden group flex items-center gap-6">
            <div className="w-16 h-16 bg-indigo-600/10 rounded-2xl flex items-center justify-center text-indigo-400 shrink-0 border border-indigo-500/20 shadow-inner">
               <UserCheck size={28} />
            </div>
            <div>
               <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em] mb-1 block italic">STAFF MOTIVATION NODE</span>
               <p className="text-sm font-medium text-slate-300 italic leading-relaxed">"Focus on accuracy and empathy. Your work is the foundation of patient safety."</p>
            </div>
         </div>

         {/* FLOW INTELLIGENCE */}
         <div className="bg-[#111827] border border-emerald-500/20 p-8 rounded-[45px] shadow-lg relative overflow-hidden group flex items-center gap-6">
            <div className="w-16 h-16 bg-emerald-600/10 rounded-2xl flex items-center justify-center text-emerald-400 shrink-0 border border-emerald-500/20 shadow-inner">
               <Activity size={28} />
            </div>
            <div>
               <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.3em] mb-1 block italic">SYSTEM FLOW INTELLIGENCE</span>
               <p className="text-sm font-medium text-slate-300 italic leading-relaxed">
                  {waitingCount > 3 ? "Node traffic rising. Greet waiting attenders and verify reports." : "Registry flow optimal. Minimal latency detected."}
               </p>
            </div>
         </div>
      </div>

    </div>
  );
};
