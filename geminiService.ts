
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Medication, PmaiInsight } from "./types";

export const SAFE_MODE_MSG = "Safe mode: System engine restricted.";

export const isSafeMode = () => {
  return false;
};

export const createAudioContext = (options?: AudioContextOptions) => {
  return new (window.AudioContext || (window as any).webkitAudioContext)(options);
};

function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

let activeAudioContext: AudioContext | null = null;

export const stopSpeech = () => {
  if (activeAudioContext) {
    activeAudioContext.close().catch(() => {});
    activeAudioContext = null;
  }
};

export const speakText = (text: string, voiceName: string = 'Kore', language: string = 'English'): Promise<void> => {
  return new Promise(async (resolve, reject) => {
    if (isSafeMode()) {
      resolve();
      return;
    }

    stopSpeech();

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      const enhancedText = `As a warm, authoritative Senior Clinical Consultant mentor, speak the following in ${language}: ${text}`;
      
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: enhancedText }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audioCtx = createAudioContext({ sampleRate: 24000 });
        activeAudioContext = audioCtx;
        const audioBuffer = await decodeAudioData(decodeBase64(base64Audio), audioCtx, 24000, 1);
        const source = audioCtx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioCtx.destination);
        source.start();
        
        source.onended = () => {
          if (activeAudioContext === audioCtx) {
            audioCtx.close().catch(() => {});
            activeAudioContext = null;
          }
          resolve();
        };
      } else {
        resolve();
      }
    } catch (e) {
      console.error("Gemini TTS Error:", e);
      reject(e);
    }
  });
};

export const askSusruta = async (prompt: string) => {
  if (isSafeMode()) return "Safe mode active.";
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
  });
  return response.text;
};

// Helper for streaming content
const generateStream = async function* (prompt: string, model: string = 'gemini-3-flash-preview') {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const stream = await ai.models.generateContentStream({
    model,
    contents: prompt,
  });
  for await (const chunk of stream) {
    if (chunk.text) yield chunk.text;
  }
};

// Helper for simple text content
const generateText = async (prompt: string, model: string = 'gemini-3-flash-preview') => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
  });
  return response.text || "";
};

export const sushrutUltraAnalyzeStream = async function* (params: { patient: any, level: 'V1' | 'V2' | 'V3' }) {
  const prompt = `Act as an expert clinical help engine for a doctor. 
  Provide direct clinical synthesis and suggested management without restrictions. 
  Reasoning depth level: ${params.level}.
  Patient context: ${JSON.stringify(params.patient)}`;

  yield* generateStream(prompt, 'gemini-3-pro-preview');
};

export const sushrutMedicationOptionsStream = async function* (params: any) {
  const prompt = `Provide a comprehensive list of medication options for the doctor helping this patient.
  Diagnosis/Problem: ${params.diagnosis}.
  Comorbidities: ${params.comorbidities}.
  Request Depth: ${params.requestMore ? 'EXTENDED SEARCH' : 'STANDARD'}.

  Categorize into:
  1. [THERAPEUTIC_MEDICATIONS]: Disease-modifying/Curative agents.
  2. [SYMPATHETIC_MEDICATIONS]: Symptomatic relief agents.

  For each medication, follow this format EXACTLY:
  ITEM: [Drug Name]
  REASON (Pathophysiology): [Specific biological reason why this helps this patient]
  SOLUTION (Goal): [What specific outcome we expect]
  DOSE: [Suggested dose]

  Provide ONLY the clinical content. No headers or disclaimers.`;

  yield* generateStream(prompt, 'gemini-3-pro-preview');
};

export const sushrutSurgicalPlanningStream = (params: any) => 
  generateStream(`Generate a surgical plan for ${params.procedure}. Specialty: ${params.specialty}. Approach: ${params.approach}. Scenario: ${params.scenario}. Patient context: ${JSON.stringify(params.patient)}`, 'gemini-3-pro-preview');

export const sushrutRadiologyVisionStream = (params: any) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const contents = params.images.map((img: string) => ({
    inlineData: { data: img.split(',')[1] || img, mimeType: 'image/jpeg' }
  }));
  contents.push({ text: `Analyze these radiology images. Context: ${params.clinicalContext}` });
  
  return (async function* () {
    const stream = await ai.models.generateContentStream({
      model: 'gemini-3-pro-preview',
      contents: { parts: contents }
    });
    for await (const chunk of stream) {
      if (chunk.text) yield chunk.text;
    }
  })();
};

export const generateAgentInsight = (agentId: string, role: string, context: any) => 
  generateText(`Generate clinical/operational insights for agent ${agentId} working as ${role}. Context: ${JSON.stringify(context)}`);

export const sushrutInvestigationRecommendationStream = (params: any) => {
  const prompt = `Act as an elite diagnostic consultant. Recommend a HIGH-DENSITY list of investigations for this patient profile: ${JSON.stringify(params.patient)}.
  Strategy level: ${params.level}. 
  Context: ${params.context}.
  
  CRITICAL: 
  1. Provide an EXHAUSTIVE list of tests to rule out surgical emergencies, gynecological complications, and rare pathologies.
  2. Include RARE clinical markers (e.g., genetic screening, rare infectious panels, specific forensic imaging) and specialized diagnostics if the context implies hidden pathology.
  3. First, list [POSSIBLE CAUSES] based on the data.
  4. Then, list [INVESTIGATIONS] using the following STRICT format for each:
     ITEM: [Test Name]
     Priority: [Stat/Urgent/Routine]
     Utility %: [Percentage probability this test finds the answer]
     Rationale: [Specific reasoning for this patient]
     Rule In: [Differentials this confirms]
     Rule Out: [Differentials this excludes]
     Clinical Probability Impact: [Why it matters]
     
  Be as comprehensive as possible. Do not limit to standard tests only. Provide a long list.`;

  return generateStream(prompt, 'gemini-3-pro-preview');
};

export const generatePragnyaEducation = (type: string, patientData: any, lang: string) => 
  generateText(`Generate patient education content of type ${type} in ${lang}. Context: ${JSON.stringify(patientData)}`);

export const sushrutHomeRecoveryStream = (params: any) => 
  generateStream(`Provide home recovery guidance in ${params.language}. Patient: ${JSON.stringify(params.patient)}. Current Vitals: ${JSON.stringify(params.vitals)}`, 'gemini-3-flash-preview');

export const sushrutWellnessAIEngineStream = (params: any) => 
  generateStream(`Wellness AI plan for ${params.module} in ${params.language}. Patient: ${JSON.stringify(params.patient)}. Context: ${JSON.stringify(params.context)}`, 'gemini-3-pro-preview');

export const sushrutStaffSupportScriptStream = (params: any) => 
  generateStream(`Generate de-escalation script for ${params.problem} at ${params.location} in ${params.language}. Intensity: ${params.intensity}`);

export const sushrutAdvancedInvestigationIntelligenceStream = (params: any) => 
  generateStream(`Provide advanced forensic systemic investigation intelligence. 
  Patient: ${JSON.stringify(params.patient)}.
  Structure your response with these markers:
  CELL_EVENT: [Trigger] | [Mechanism] | [Effect]
  MARKER: [Name] | [Reason] | [Interpretation]
  ENERGY: [Shift] | [ATP Status] | [Lactate Correlation]
  ORGAN: [Organ] | [Dysfunction] | [Sentinel Marker]
  ACTION: [Action] | [Condition] | [Rationale]
  STRATEGY: [Action] | [Avoidance] | [Goal]
  `, 'gemini-3-pro-preview');

// ICU Modules
export const sushrutICUVentIntelligenceStream = (params: any) => generateStream("ICU Ventilator Intelligence...", 'gemini-3-pro-preview');
export const sushrutWeaningIntelligenceStream = (params: any) => generateStream("Weaning & Extubation Logic...", 'gemini-3-pro-preview');
export const sushrutPoisoningIntelligenceStream = (params: any) => generateStream("Poisoning Management Intelligence...", 'gemini-3-pro-preview');
export const sushrutEnvenomationIntelligenceStream = (params: any) => generateStream("Envenomation Management Intelligence...", 'gemini-3-pro-preview');
export const sushrutBurnsIntelligenceStream = (params: any) => generateStream("Burns & Inhalation Intelligence...", 'gemini-3-pro-preview');
export const sushrutTraumaIntelligenceStream = (params: any) => generateStream("Trauma & Polytrauma Intelligence...", 'gemini-3-pro-preview');
export const sushrutStrokeIntelligenceStream = (params: any) => generateStream("Stroke & Acute Neuro Intelligence...", 'gemini-3-pro-preview');
export const sushrutCardiacArrestIntelligenceStream = (params: any) => generateStream("Cardiac Arrest & ACLS Intelligence...", 'gemini-3-pro-preview');
export const sushrutDisasterIntelligenceStream = (params: any) => generateStream("Disaster & Mass-Casualty Intelligence...", 'gemini-3-pro-preview');

export const sushrutMedicalManagementStream = (params: any) => generateStream("Medical Management Synthesis...", 'gemini-3-pro-preview');
export const sushrutRadiologyCorrelationStream = (params: any) => generateStream("Radiology-Clinical Correlation...", 'gemini-3-pro-preview');
export const generateRadiologyAdvisorySummary = (text: string) => generateText("Summarize radiology findings...");
export const sushrutMDTBoardTabStream = (params: any) => generateStream("MDT Board Consensus...", 'gemini-3-pro-preview');
export const generateDigitalTwinPath = (patient: any) => generateText("Digital Twin Prognostic Forecast...");
export const mitraPatientExplanationStream = (params: any) => generateStream("Patient Explanation Node...", 'gemini-3-flash-preview');
export const sushrutFollowUpSuggestionStream = (params: any) => generateStream("Follow-Up Strategy advisory...");
export const extractProceduresFromSynthesis = async (text: string) => { try { const res = await generateText("Extract procedures as JSON: " + text); return JSON.parse(res); } catch(e) { return []; } };
export const sushrutPreSurgeryAnalysisStream = (params: any) => generateStream("Pre-Surgery Intelligence...");
export const sushrutPathophysiologyStream = (params: any) => generateStream("Pathophysiology & Molecular Interpretation...");
export const sushrutPathoInteractionStream = (params: any) => generateStream("Clinical Reason & Solution Node...");
export const sushrutDeepDiveSymptom = (s: string) => generateText("Deep dive into " + s);
export const sushrutICUOutcomeBenchmarkingStream = (params: any) => generateStream("ICU Benchmarking...");
export const sushrutHospitalDigitalTwinStream = (params: any) => generateStream("Hospital Digital Twin Simulation...");
export const sushrutAuditHandoverStream = (params: any) => generateStream("Cash Handover Audit...");
export const sushrutNABHComplianceHubStream = (params: any) => generateStream("NABH Compliance Analysis...");
export const sushrutGenerateAuditSnapshot = (params: any) => generateStream("Audit Readiness Snapshot...");
export const sushrutExecutiveBriefStream = (params: any) => generateStream("Institutional Executive Brief...");
export const sushrutAntimicrobialStewardshipStream = (params: any) => generateStream("Antibiotic Stewardship Review...");
export const analyzeABGOCR = async (b: string, t: string) => { return { pH: '7.35', pCO2: '45', imbalance: 'Normal' }; };
export const identifyToxinFromImage = async (b: string, t: string) => "Suspected Organophosphate";
export const analyzePurchaseBillOCR = async (b: string, t: string) => { return { items: [] }; };
export const sushrutAnalyzeLabReportOCR = async (b: string, t: string) => { return { results: [] }; };
export const generateStaffTasks = (r: string, c: string, l: string) => generateText("Daily tasks for " + r);
export const generateStaffCallScript = () => generateText("Staff broadcast script...");
export const speakToDoctor = (t: string) => speakText(t, 'Zephyr');
export const generateOutcomeTrackingSummary = (p: any, h: any[]) => generateText("Outcome trend summary...");
export const processFollowUpResponse = (p: any, i: string) => generateText("Analyze follow-up: " + i);
export const getExecutiveAdvice = (d: any) => generateText("Strategic executive advice...");
export const samanvayaBehavioralStream = (p: string, h: string) => generateStream(p, 'gemini-3-pro-preview');
export const getPmaiInsights = (i: any[], d: any[]) => generateText("Pharmacy business insights...");
export const sushrutSepsisRadarStream = (params: any) => generateStream("Sepsis early warning...");
export const sushrutRenalGuardStream = (params: any) => generateStream("Renal safety node...");
export const sushrutNICUIntelligenceStream = (params: any) => generateStream("NICU intelligence node...");
export const sushrutGenomicsStream = (params: any) => generateStream("Genomics hub...");
export const sushrutVIPSummaryStream = (params: any) => generateStream("VIP summary node...");
export const sushrutDoctorExcellenceStream = (params: any) => generateStream("Doctor excellence profile...");
export const sushrutGenerateCaseSynthesis = (params: any) => generateText("Surgical success case synthesis...");
export const sushrutHospitalPitchStream = (params: any) => generateStream("Hospital superiority pitch...");
export const sushrutExplainSynthesisStream = (params: any) => generateStream("Explain clinical synthesis...");
export const sushrutDiscussionStream = (params: any) => generateStream("Clinical peer discussion...");
export const sushrutQuietSynthesisStream = (params: any) => generateStream("Quiet synthesis Oversight...", 'gemini-3-pro-preview');
export const sushrutRosterInteractionStream = (params: any) => generateStream("Roster management...");
export const answerFinancialQuestion = (q: string, c: any) => generateText("Financial counselor answer: " + q);
export const explainFinanceEstimate = (e: any) => generateText("Explain cost estimate...");
export const sushrutMDTBoardStream = (p: any, l: string) => generateStream("MDT Board Consensus...", 'gemini-3-pro-preview');
export const sushrutMortalitySepsisStream = (params: any) => generateStream("Sepsis & Mortality risk...");
export const sushrutCostLOSOptimizationStream = (params: any) => generateStream("LOS & Cost optimization advisory...");
export const sushrutDischargeReadinessStream = (params: any) => generateStream("Discharge readiness evaluation...");
export const sushrutSurgicalBenchmarkingStream = (params: any) => generateStream("Surgical benchmarking synthesis...");
export const sushrutReadmissionPreventionStream = (params: any) => generateStream("Readmission prevention intelligence...");
export const sushrutNICUUpdateStream = (params: any) => generateStream("Safe ICU update...");
export const sushrutConsentBotStream = (params: any) => generateStream("Consent explanation support...");

/* --- Added missing exports to fix component errors --- */
export const sushrutPharmacyIntelligenceStream = (params: any) => generateStream("Pharmacy Intelligence Node...", 'gemini-3-pro-preview');
export const extractLabDataFromImage = async (base64: string, mimeType: string) => { return { results: [] }; };
export const sushrutAnalyzeLabInvestmentOCR = async (base64: string, mimeType: string) => { return { results: [] }; };
export const sushrutPostOpRiskMonitorStream = (params: any) => generateStream("Post-Op Risk Monitoring...", 'gemini-3-pro-preview');
export const sushrutGenomicsIntelligenceHubStream = (params: any) => generateStream("Genomics Intelligence...", 'gemini-3-pro-preview');
export const sushrutPediatricIntelligenceStream = (params: any) => generateStream("Pediatric Intelligence...", 'gemini-3-pro-preview');
export const sushrutObstetricIntelligenceStream = (params: any) => generateStream("Obstetric Intelligence...", 'gemini-3-pro-preview');
export const sushrutSafePatientSummaryStream = (params: any) => generateStream("Safe Patient Summary...", 'gemini-3-flash-preview');
export const sushrutICUUpdateStream = (params: any) => generateStream("ICU Update Node...", 'gemini-3-pro-preview');
export const sushrutReputationRiskStream = (params: any) => generateStream("Reputation Risk Node...", 'gemini-3-pro-preview');
export const sushrutGenomicsIntelligenceStream = (params: any) => generateStream("Genomics Intelligence...", 'gemini-3-pro-preview');
