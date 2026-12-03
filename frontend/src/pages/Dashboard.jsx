import { useEffect, useState } from "react";
import { ArrowUpRight, Ambulance, Boxes, BrainCircuit, GitMerge, Home, LayoutDashboard, LoaderCircle, MapPinned, MessageCircle, Radio, RefreshCw, Route, ShieldAlert, UsersRound, Volume2 } from "lucide-react";
import ThemeLanguageControls from "../components/ThemeLanguageControls";
import { usePreferences } from "../utils/i18n";

import {
  healthCheck,
  runCoordination,
  runLiveCoordination,
  runSimulation,
  speakText,
  makeEmergencyCall,
} from "../services/api";

import CoordinationFlow from "../components/CoordinationFlow";
import EmergencyMap from "../components/EmergencyMap";

import {
  IncidentIntakeForm,
  IncidentOverview,
} from "../components/IncidentPanel";

import AgentGrid from "../components/AgentGrid";
import ConflictPanel from "../components/ConflictPanel";
import DecisionPanel from "../components/DecisionPanel";
import ResourcePanel from "../components/ResourcePanel";
import WhatIfPanel from "../components/WhatIfPanel";
import OperationalFeed from "../components/OperationalFeed";
import AssistantPanel from "../components/AssistantPanel";
import SpeechTranscriptionPanel from "../components/SpeechTranscriptionPanel";


const DEFAULT_INCIDENT = {
  incident_id: "BIHAR-FLOOD-2026",
  incident_type: "Bihar Flood Response",
  location: "Bhagalpur · Bihar",
  severity: 9,
  affected_population: 5049000,
  blocked_routes: ["Route A"],
  active_routes: ["Route B", "Route C"],
  // Prototype coordination inputs are simulated because public reports do not
  // expose live hospital/ambulance/shelter capacity for this exact zone.
  available_ambulances: 2,
  available_shelters: 2,
  urgent_needs: ["medical supplies", "food", "water", "evacuation support"],
  scenario_context: {
    evidence_snapshot: "Bihar flood situation reported on 23 Sep 2026",
    affected_districts: 15,
    inundated_gram_panchayats: 576,
    affected_blocks: 88,
    relief_camps: 6,
    people_in_relief_camps: 7714,
    sdrf_teams: 27,
    ndrf_teams: 8,
    boats_deployed: 391,
    rainfall_since_june_mm: 661.9,
    rainfall_vs_normal_percent: -29,
    real_world_note: "Publicly reported Bihar flood figures are used as incident context. Route, ambulance, shelter and agency-level operational values are simulation inputs for this prototype.",
    river_update: "25 Sep 2026 river monitoring included stations above warning/danger levels, including Bagmati at Benibad and Kosi at Birpur.",
  },
};


export default function Dashboard({ user, accessToken, onLogout }) {

  const { language } = usePreferences();

  // =========================================================
  // INCIDENT
  // =========================================================

  const [incidentDraft, setIncidentDraft] =
    useState(DEFAULT_INCIDENT);

  const [coordinationResult, setCoordinationResult] =
    useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);


  // =========================================================
  // SIMULATION
  // =========================================================

  const [simulationResult, setSimulationResult] =
    useState(null);

  const [simulationLoading, setSimulationLoading] =
    useState(false);

  const [simulationError, setSimulationError] =
    useState(null);


  // =========================================================
  // SYSTEM STATUS
  // =========================================================

  const [systemStatus, setSystemStatus] =
    useState("checking");


  // =========================================================
  // VOICE
  // =========================================================

  const [voiceLoading, setVoiceLoading] =
    useState(false);

  const [voiceLanguage, setVoiceLanguage] =
    useState("en");

  const [voiceError, setVoiceError] =
    useState(null);

  const [callLoading, setCallLoading] = useState(false);
  const [callStatus, setCallStatus] = useState(null);


  // =========================================================
  // HEALTH CHECK
  // =========================================================

  useEffect(() => {

    let cancelled = false;

    healthCheck()
      .then(() => {

        if (!cancelled) {
          setSystemStatus("operational");
        }

      })
      .catch(() => {

        if (!cancelled) {
          setSystemStatus("offline");
        }

      });

    return () => {
      cancelled = true;
    };

  }, []);


  // =========================================================
  // RUN COORDINATION
  // =========================================================

  const handleRunCoordination = async () => {

    setLoading(true);
    setError(null);

    setSimulationResult(null);
    setSimulationError(null);
    setVoiceError(null);

    try {

      const result =
        await runCoordination(incidentDraft);

      setCoordinationResult(result);

      setSystemStatus("operational");

    } catch (err) {

      setError(err.message);

      if (err.status === null) {
        setSystemStatus("offline");
      }

    } finally {

      setLoading(false);

    }

  };


  // =========================================================
  // =========================================================
  // RECALCULATE FROM LIVE AGENCY UPDATES
  // =========================================================

  const handleRunLiveCoordination = async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const result = await runLiveCoordination(incidentDraft, accessToken);
      setIncidentDraft(result.incident);
      setCoordinationResult(result);
      setSystemStatus("operational");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };



  // RUN SIMULATION
  // =========================================================

  const handleRunSimulation = async (
    simulatedChanges
  ) => {

    setSimulationLoading(true);
    setSimulationError(null);

    try {

      const result =
        await runSimulation(
          coordinationResult.incident,
          simulatedChanges
        );

      setSimulationResult(result);

    } catch (err) {

      setSimulationError(err.message);

    } finally {

      setSimulationLoading(false);

    }

  };


  // =========================================================
  // SPEAK COORDINATOR DECISION
  // =========================================================

  const handleSpeakDecision = async () => {

    if (!coordinationResult?.response_plan) {
      return;
    }

    setVoiceLoading(true);
    setVoiceError(null);

    try {

      const plan =
        coordinationResult.response_plan;


      const text = [

        "Emergency response decision.",

        `Overall priority is ${plan.overall_priority} out of 10.`,

        ...(plan.selected_actions?.length
          ? [
              "Selected actions.",
              ...plan.selected_actions,
            ]
          : []),

        ...(plan.reasoning?.length
          ? [
              "Decision reasoning.",
              ...plan.reasoning,
            ]
          : []),

      ].join(" ");


      console.log(
        "Generating voice:",
        {
          language: voiceLanguage,
          text,
        }
      );


      const audioBlob =
        await speakText(
          text,
          voiceLanguage
        );


      if (!audioBlob || audioBlob.size === 0) {
        throw new Error(
          "The voice service returned empty audio."
        );
      }


      const audioUrl =
        URL.createObjectURL(audioBlob);

      const audio =
        new Audio(audioUrl);

      audio.volume = 1.0;

      audio.onended = () => {

        URL.revokeObjectURL(
          audioUrl
        );

      };

      audio.onerror = () => {

        console.error(
          "Audio playback failed."
        );

        URL.revokeObjectURL(
          audioUrl
        );

        setVoiceError(
          "Audio was generated but could not be played."
        );

        setVoiceLoading(false);

      };


      await audio.play();

    } catch (err) {

      console.error(
        "Voice generation/playback error:",
        err
      );

      setVoiceError(
        err?.message ||
        "Unable to generate or play the emergency voice."
      );

    } finally {

      setVoiceLoading(false);

    }

  };


  const handleEmergencyCall = async () => {
    if (!coordinationResult?.response_plan) return;

    setCallLoading(true);
    setCallStatus(null);
    setVoiceError(null);

    try {
      const plan = coordinationResult.response_plan;
      const text = [
        "Emergency response briefing.",
        `Bihar flood response zone: ${coordinationResult.incident.location}.`,
        `Overall priority is ${plan.overall_priority} out of 10.`,
        ...(plan.selected_actions?.length
          ? ["Priority actions.", ...plan.selected_actions.slice(0, 4)]
          : []),
        "This is an AI-assisted decision-support briefing. Human authorization is required for operational action.",
      ].join(" ");

      const result = await makeEmergencyCall(text, voiceLanguage);
      setCallStatus(result);
    } catch (err) {
      setCallStatus({ error: err?.message || "Unable to initiate the emergency briefing call." });
    } finally {
      setCallLoading(false);
    }
  };

  // =========================================================
  // COORDINATION PHASE
  // =========================================================

  const phase =
    loading
      ? "running"
      : coordinationResult
      ? "done"
      : "idle";


  // =========================================================
  // UI / MODULE NAVIGATION
  // =========================================================

  const [activeModule, setActiveModule] = useState("command");
  const [assistantOpen, setAssistantOpen] = useState(false);

  const modules = [
    { id: "command", label: "Command Center", icon: ShieldAlert },
    { id: "assistant", label: "AI Assistant", icon: MessageCircle },
    { id: "voice", label: "Voice Briefing", icon: Volume2 },
    { id: "agents", label: "Agent Intelligence", icon: BrainCircuit },
    { id: "conflicts", label: "Conflict Resolution", icon: GitMerge },
    { id: "resources", label: "Resource Allocation", icon: Boxes },
    { id: "simulation", label: "What-If Simulation", icon: RefreshCw },
    { id: "map", label: "Live Response Map", icon: MapPinned },
  ];

  const openModule = (id) => {
    if (!coordinationResult && id !== "command") return;
    setActiveModule(id);
    if (id === "assistant") setAssistantOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderModule = () => {
    if (!coordinationResult) {
      return (
        <section className="command-grid-bg animate-rise overflow-hidden rounded-[28px] border border-border bg-[#09111e] shadow-[0_30px_100px_rgba(0,0,0,.32)]">
          <div className="grid min-h-[calc(100vh-150px)] lg:grid-cols-[1.05fr_1.25fr]">
            <div className="relative flex flex-col justify-between overflow-hidden border-b border-border p-7 sm:p-10 lg:border-b-0 lg:border-r lg:p-12">
              <div className="absolute -right-28 -top-28 h-72 w-72 rounded-full bg-coordinator/10 blur-3xl" />
              <div className="relative">
                <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-safe/20 bg-safe/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-safe"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-safe" /> Coordination network online</div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-gold">Emergency response intelligence</p>
                <h1 className="mt-4 max-w-xl text-4xl font-semibold tracking-[-0.045em] text-white sm:text-5xl">Coordinate the response <span className="text-coordinator">before dispatch.</span></h1>
                <p className="mt-5 max-w-xl text-sm leading-7 text-text-secondary">Bring hospital, police, transport, relief and government signals into one operational picture. Run the coordinator only when the incident context is ready.</p>
                <div className="mt-9 grid gap-3 sm:grid-cols-3">{[["05","specialist agents"],["01","coordinator engine"],["24/7","response model"]].map(([value,label]) => (<div key={label} className="rounded-2xl border border-border bg-white/[0.025] p-4"><p className="mono-tabular text-2xl font-semibold text-white">{value}</p><p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-text-tertiary">{label}</p></div>))}</div>
              </div>
              <div className="relative mt-10 rounded-2xl border border-gold/20 bg-gold/[0.045] p-5"><div className="flex items-start gap-3"><div className="mt-0.5 grid h-9 w-9 place-items-center rounded-xl border border-gold/20 bg-gold/10 text-gold"><ShieldAlert size={17}/></div><div><p className="text-xs font-semibold text-gold">Human-in-the-loop command</p><p className="mt-1 text-xs leading-5 text-text-secondary">AI recommends and explains. An authorized human remains responsible for real-world action.</p></div></div></div>
            </div>
            <div className="p-5 sm:p-8 lg:p-10"><IncidentIntakeForm draft={incidentDraft} onChange={setIncidentDraft} onSubmit={handleRunCoordination} submitting={loading}/></div>
          </div>
        </section>
      );
    }

    switch (activeModule) {
      case "assistant":
        return (
          <section className="animate-rise">
            <ModuleHeader
              eyebrow="GROUNDED COMMAND SUPPORT"
              title="AI Response Assistant"
              description="Ask questions about the current incident, agent reports, conflicts and coordinator decision."
              icon={MessageCircle}
            />
            <AssistantPanel
              incident={coordinationResult.incident}
              responsePlan={coordinationResult.response_plan}
              agentReports={coordinationResult.agent_reports}
            />
          </section>
        );

      case "voice":
        return (
          <section className="animate-rise">
            <ModuleHeader
              eyebrow="MULTILINGUAL DECISION BRIEFING"
              title="Voice Response Briefing"
              description="Turn the current coordinator decision into a concise spoken briefing for response teams."
              icon={Volume2}
            />
            <div className="rounded-3xl border border-coordinator/20 bg-gradient-to-br from-coordinator/[0.12] via-surface to-surface p-6 shadow-2xl shadow-coordinator/5">
              <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-center">
                <div>
                  <div className="mb-4 flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-coordinator/15 text-coordinator ring-1 ring-coordinator/20">
                      {voiceLoading ? <LoaderCircle className="animate-spin" size={22} /> : <Volume2 size={22} />}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-text-primary">Coordinator briefing ready</p>
                      <p className="text-xs text-text-tertiary">Human review remains required before real-world dispatch.</p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-border bg-base/40 p-4">
                      <p className="text-[10px] uppercase tracking-widest text-text-tertiary">Priority</p>
                      <p className="mt-1 text-xl font-bold text-text-primary">{coordinationResult.response_plan?.overall_priority ?? "—"}/10</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-base/40 p-4">
                      <p className="text-[10px] uppercase tracking-widest text-text-tertiary">Actions</p>
                      <p className="mt-1 text-xl font-bold text-text-primary">{coordinationResult.response_plan?.selected_actions?.length ?? 0}</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-base/40 p-4">
                      <p className="text-[10px] uppercase tracking-widest text-text-tertiary">Language</p>
                      <p className="mt-1 text-xl font-bold text-text-primary">{voiceLanguage === "ta" ? "தமிழ்" : voiceLanguage === "hi" ? "हिन्दी" : "English"}</p>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-base/60 p-4">
                  <label htmlFor="voice-language" className="mb-2 block text-[10px] font-semibold uppercase tracking-widest text-text-tertiary">Briefing language</label>
                  <select
                    id="voice-language"
                    value={voiceLanguage}
                    onChange={(e) => { setVoiceLanguage(e.target.value); setVoiceError(null); }}
                    disabled={voiceLoading}
                    className="mb-3 w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-text-primary outline-none focus:border-coordinator/50"
                  >
                    <option value="en">English</option>
                    <option value="ta">தமிழ்</option>
                    <option value="hi">हिन्दी</option>
                  </select>
                  <div className="grid gap-2">
                    <button
                      onClick={handleSpeakDecision}
                      disabled={voiceLoading || callLoading}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-coordinator px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-coordinator/20 transition-all hover:-translate-y-0.5 hover:bg-coordinator/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {voiceLoading ? <><LoaderCircle className="animate-spin" size={16} /> Generating...</> : <><Volume2 size={16} /> Speak Decision</>}
                    </button>
                    <button
                      onClick={handleEmergencyCall}
                      disabled={voiceLoading || callLoading}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-gold/30 bg-gold/[0.08] px-4 py-3 text-sm font-semibold text-gold transition-all hover:-translate-y-0.5 hover:bg-gold/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {callLoading ? <><LoaderCircle className="animate-spin" size={16} /> Initiating call...</> : <><Radio size={16} /> Call authorized number</>}
                    </button>
                  </div>
                  {voiceError && <p className="mt-3 rounded-xl border border-critical/20 bg-critical/5 p-3 text-xs text-critical">{voiceError}</p>}
                  {callStatus?.error && <p className="mt-3 rounded-xl border border-critical/20 bg-critical/5 p-3 text-xs text-critical">{callStatus.error}</p>}
                  {callStatus?.success && <p className="mt-3 rounded-xl border border-safe/20 bg-safe/5 p-3 text-xs text-safe">Call initiated to the configured authorized number.</p>}
                </div>
              </div>
            </div>
          </section>
        );

      case "agents":
        return (
          <section className="animate-rise">
            <ModuleHeader eyebrow="05 SPECIALISTS · PARALLEL ANALYSIS" title="Agent Intelligence" description="Independent specialist reports are reconciled by the coordinator before the response plan is produced." icon={BrainCircuit} />
            <AgentGrid reports={coordinationResult.agent_reports} loading={loading} />
          </section>
        );

      case "conflicts":
        return (
          <section className="animate-rise">
            <ModuleHeader eyebrow="CROSS-AGENCY COORDINATION ENGINE" title="Conflict Resolution" description="Inspect competing recommendations and how the coordinator reconciled resource, route and priority constraints." icon={GitMerge} />
            <ConflictPanel detected={coordinationResult.response_plan?.detected_conflicts} resolved={coordinationResult.response_plan?.resolved_conflicts} />
            <div className="mt-5">
              <DecisionPanel plan={coordinationResult.response_plan} />
            </div>
          </section>
        );

      case "resources":
        return (
          <section className="animate-rise">
            <ModuleHeader eyebrow="RESOURCE ALLOCATION" title="Response Resources" description="Review allocations and simulate safe local dispatch commands. External messaging is not sent by this prototype." icon={Boxes} />
            <ResourcePanel
              incident={coordinationResult.incident}
              allocations={coordinationResult.response_plan?.resource_allocations}
              responsePlan={coordinationResult.response_plan}
            />
          </section>
        );

      case "simulation":
        return (
          <section className="animate-rise">
            <ModuleHeader eyebrow="DYNAMIC RE-PLANNING" title="What-If Simulation" description="Change a route, resource or capacity constraint and see how the response plan changes." icon={RefreshCw} />
            <WhatIfPanel
              incident={coordinationResult.incident}
              onRunSimulation={handleRunSimulation}
              loading={simulationLoading}
              result={simulationResult}
              error={simulationError}
            />
          </section>
        );

      case "map":
        return (
          <section className="animate-rise">
            <ModuleHeader eyebrow="SITUATIONAL AWARENESS" title="Live Response Map" description="A focused operational view of the incident location and emergency resources." icon={MapPinned} />
            <div className="overflow-hidden rounded-[26px] border border-border bg-surface shadow-[0_24px_70px_rgba(0,0,0,.22)]">
              <div className="h-[min(72vh,720px)] w-full"><EmergencyMap /></div>
            </div>
          </section>
        );

      default:
        return (
          <section className="animate-rise space-y-5">
            <div className="relative overflow-hidden rounded-[26px] border border-border bg-gradient-to-br from-[#12213a] via-[#0e1829] to-[#0b111c] p-7 shadow-[0_24px_80px_rgba(0,0,0,.24)] sm:p-8">
              <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-critical" /> ACTIVE EMERGENCY
                  </div>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-text-primary">{coordinationResult.incident.incident_id} · {coordinationResult.incident.location}</h2>
                  <p className="mt-1 text-sm text-text-secondary">{coordinationResult.incident.incident_type} response coordination · {coordinationResult.incident.affected_population?.toLocaleString?.() ?? coordinationResult.incident.affected_population} people affected</p>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-gold/20 bg-gold/5 px-4 py-3 shadow-[0_0_30px_rgba(216,177,90,.06)]">
                  <ShieldAlert size={18} className="text-critical" />
                  <div><p className="text-[10px] uppercase tracking-widest text-text-tertiary">Severity</p><p className="text-lg font-bold text-gold">{coordinationResult.incident.severity}/10</p></div>
                </div>
              </div>
            </div>

            {user?.role === "government" && accessToken && (
              <OperationalFeed accessToken={accessToken} onRecalculate={handleRunLiveCoordination} />
            )}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Affected", coordinationResult.incident.affected_population?.toLocaleString?.() ?? "—", UsersRound],
                ["Ambulances", coordinationResult.incident.available_ambulances ?? "—", Ambulance],
                ["Shelters", coordinationResult.incident.available_shelters ?? "—", Home],
                ["Blocked routes", coordinationResult.incident.blocked_routes?.length ?? 0, Route],
              ].map(([label, value, Icon]) => (
                <div key={label} className="group relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-2/90 to-surface/90 p-6 shadow-[0_14px_40px_rgba(0,0,0,.14)] transition-all hover:-translate-y-1 hover:border-coordinator/35 hover:shadow-[0_20px_50px_rgba(25,82,170,.12)]">
                  <Icon size={16} className="text-coordinator transition-transform group-hover:scale-110" />
                  <p className="mt-4 text-[10px] uppercase tracking-widest text-text-tertiary">{label}</p>
                  <p className="mt-1 text-2xl font-bold text-text-primary">{value}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-5 xl:grid-cols-[1.55fr_0.75fr]">
              <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl">
                <div className="border-b border-border bg-white/[0.015] px-6 py-5">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-safe"><span className="h-2 w-2 animate-pulse rounded-full bg-safe" /> Live response map</div>
                  <h3 className="mt-1 text-base font-semibold text-text-primary">Situational awareness</h3>
                </div>
                <div className="h-[min(56vh,680px)] min-h-[520px]"><EmergencyMap /></div>
              </div>
              <div className="relative overflow-hidden rounded-[26px] border border-coordinator/25 bg-gradient-to-b from-[#111f34] to-surface p-7 shadow-[0_24px_70px_rgba(0,0,0,.2)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-coordinator">AI-assisted response command</p>
                <div className="mt-5 flex items-center justify-between">
                  <div><p className="text-xs text-text-tertiary">Overall priority</p><p className="mt-1 text-4xl font-bold text-text-primary">{coordinationResult.response_plan?.overall_priority ?? "—"}<span className="text-base text-text-tertiary">/10</span></p></div>
                  <div className="rounded-full border border-warning/20 bg-warning/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-warning">Human review</div>
                </div>
                <p className="mt-5 text-sm leading-6 text-text-secondary">{coordinationResult.response_plan?.reasoning?.[0] || "Coordinator has reconciled specialist recommendations into a response plan."}</p>
                <button onClick={() => openModule("conflicts")} className="mt-5 flex w-full items-center justify-between rounded-xl border border-border bg-base/40 px-4 py-3 text-xs font-semibold text-text-primary transition-all hover:border-coordinator/40 hover:bg-coordinator/5">Inspect decision reasoning <ArrowUpRight size={15} /></button>
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-end justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-text-tertiary">Response modules</p><h3 className="mt-1 text-base font-semibold text-text-primary">Open a focused workspace</h3></div><span className="text-[11px] text-text-tertiary">Select any module</span></div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {modules.filter((m) => m.id !== "command").map(({id,label,icon:Icon}, index) => (
                  <button key={id} onClick={() => openModule(id)} style={{ animationDelay: `${index * 55}ms` }} className="group animate-rise relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-2/90 to-surface p-6 text-left shadow-[0_12px_34px_rgba(0,0,0,.12)] transition-all duration-200 hover:-translate-y-1 hover:border-coordinator/45 hover:shadow-[0_18px_44px_rgba(25,82,170,.16)]">
                    
                    <div className="relative flex items-start justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-surface-2 text-coordinator ring-1 ring-border transition-all group-hover:scale-105 group-hover:ring-coordinator/30"><Icon size={18} /></span><span className="text-[10px] font-mono text-text-tertiary">0{index+1}</span></div>
                    <p className="relative mt-5 text-sm font-semibold text-text-primary">{label}</p>
                    <p className="relative mt-1 text-[11px] leading-5 text-text-tertiary">Open focused view <ArrowUpRight size={12} className="ml-1 inline transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        );
    }
  };

  const ModuleHeader = ({ eyebrow, title, description, icon: Icon }) => (
    <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-border bg-surface px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-coordinator/20 bg-coordinator/[0.07] text-coordinator"><Icon size={20} /></span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-coordinator">{eyebrow}</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-text-primary">{title}</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-text-secondary">{description}</p>
        </div>
      </div>
      <button onClick={() => openModule("command")} className="flex items-center justify-center gap-2 rounded-lg border border-border bg-base/30 px-3.5 py-2.5 text-xs font-semibold text-text-secondary transition-colors hover:border-coordinator/30 hover:text-text-primary"><LayoutDashboard size={14} /> Command Center</button>
    </div>
  );

  return (
    <div className="min-h-screen bg-base app-shell-glow">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[326px] shrink-0 border-r border-border bg-[#0b1320]/96 backdrop-blur-xl lg:flex lg:flex-col">
          <div className="flex items-center gap-3 border-b border-border bg-white/[0.015] px-7 py-7">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-coordinator/25 bg-gradient-to-br from-coordinator/20 to-gold/10 text-coordinator shadow-[0_0_30px_rgba(79,140,255,.12)]"><ShieldAlert size={21} /></span>
            <div><p className="text-[15px] font-bold tracking-tight text-text-primary">Emergency AI</p><p className="text-[10px] text-text-tertiary">Coordinator · v2.0</p></div>
          </div>
          <div className="px-5 pt-7">
            <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">Operations</div>
            <nav className="space-y-2">
              {modules.map(({id,label,icon:Icon}) => (
                <button key={id} onClick={() => openModule(id)} disabled={!coordinationResult && id !== "command"} className={`group flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-[13px] font-medium transition-all duration-200 ${activeModule === id ? "bg-coordinator/10 text-text-primary ring-1 ring-coordinator/20" : "text-text-secondary hover:bg-surface-2 hover:text-text-primary"} disabled:cursor-not-allowed disabled:opacity-40`}>
                  <Icon size={16} className={activeModule === id ? "text-coordinator" : "text-text-tertiary transition-transform group-hover:scale-105"} />
                  <span>{label}</span>
                  {activeModule === id && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-coordinator shadow-[0_0_12px_rgba(109,106,246,0.8)]" />}
                </button>
              ))}
            </nav>
          </div>
          <div className="mt-auto border-t border-border p-5">
            <div className="flex items-center gap-2 rounded-2xl border border-border bg-base/50 p-4">
              <span className={`h-2 w-2 rounded-full ${systemStatus === "operational" ? "bg-safe animate-pulse-slow" : systemStatus === "offline" ? "bg-critical" : "bg-text-tertiary animate-pulse-slow"}`} />
              <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-widest text-text-tertiary">System</p><p className={`text-xs font-semibold ${systemStatus === "operational" ? "text-safe" : systemStatus === "offline" ? "text-critical" : "text-text-secondary"}`}>{systemStatus === "operational" ? "Operational" : systemStatus === "offline" ? "Offline" : "Checking..."}</p></div>
            </div>
            <p className="mt-3 truncate px-1 text-[10px] text-text-tertiary">{user?.organization || user?.name || "Authorized operator"}</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-border bg-surface/90 shadow-[0_12px_40px_rgba(0,0,0,.18)] backdrop-blur-2xl">
            <div className="flex min-h-[74px] items-center gap-4 px-4 sm:px-6">
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-3 lg:hidden">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-coordinator/15 text-coordinator"><ShieldAlert size={17} /></span>
                  <div className="min-w-0"><p className="truncate text-sm font-bold text-text-primary">Emergency AI Coordinator</p><p className="text-[10px] text-text-tertiary">Command interface</p></div>
                </div>
                <div className="hidden min-w-0 items-center gap-3 lg:flex">
                  <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-tertiary">Current workspace</p><p className="mt-0.5 truncate text-sm font-semibold text-text-primary">{modules.find((m) => m.id === activeModule)?.label}</p></div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button onClick={() => openModule("voice")} disabled={!coordinationResult} className="group hidden items-center gap-2 rounded-full border border-coordinator/25 bg-coordinator/5 px-3 py-2 text-[11px] font-semibold text-text-primary transition-all hover:-translate-y-0.5 hover:border-coordinator/50 hover:bg-coordinator/10 disabled:cursor-not-allowed disabled:opacity-40 sm:flex"><span className="grid h-5 w-5 place-items-center rounded-full bg-coordinator/15 text-coordinator"><Volume2 size={11} /></span><span>Voice briefing</span></button>
                <ThemeLanguageControls compact />
                <div className="hidden items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-[10px] font-semibold uppercase tracking-wider sm:flex"><span className={`h-1.5 w-1.5 rounded-full ${systemStatus === "operational" ? "bg-safe animate-pulse-slow" : systemStatus === "offline" ? "bg-critical" : "bg-text-tertiary animate-pulse-slow"}`} />{systemStatus === "operational" ? "Live" : systemStatus === "offline" ? "Offline" : "Checking"}</div>
                {user?.name && (
                  <div className="hidden max-w-[180px] min-w-0 text-right md:block">
                    <p className="truncate text-xs font-semibold text-text-primary">{user.name}</p>
                    <p className="truncate text-[10px] text-text-tertiary">{user.organization || "Government / Disaster Management"}</p>
                  </div>
                )}
                {onLogout && (
                  <button onClick={onLogout} title="Sign out" aria-label="Sign out" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border bg-surface text-text-tertiary transition-colors hover:border-critical/30 hover:text-critical"><span className="text-xs">↪</span></button>
                )}
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto border-t border-border px-4 py-2 lg:hidden">
              {modules.map(({id,label,icon:Icon}) => <button key={id} onClick={() => openModule(id)} disabled={!coordinationResult && id !== "command"} className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold transition-all ${activeModule === id ? "border-coordinator/40 bg-coordinator/10 text-text-primary" : "border-border bg-surface text-text-tertiary"} disabled:opacity-40`}><Icon size={12} />{label}</button>)}
            </div>
          </header>

          <main className="command-grid-bg mx-auto w-full space-y-6 px-5 py-7 sm:px-7 lg:px-9 xl:px-10 2xl:px-12">
            {error && (
              <div className="animate-rise flex items-start gap-3 rounded-2xl border border-critical/30 bg-critical/10 p-4">
                <Radio size={16} className="mt-0.5 shrink-0 text-critical" />
                <div><p className="text-xs font-semibold text-critical">Coordination Failed</p><p className="mt-0.5 text-xs text-text-secondary">{error}</p></div>
              </div>
            )}
            {loading && !coordinationResult && (
              <div className="animate-rise rounded-3xl border border-coordinator/20 bg-surface p-8 text-center shadow-xl">
                <LoaderCircle className="mx-auto animate-spin text-coordinator" size={28} />
                <p className="mt-3 text-sm font-semibold text-text-primary">Coordinating specialist agents...</p>
                <p className="mt-1 text-xs text-text-tertiary">Reconciling routes, resources and response priorities.</p>
              </div>
            )}
            {renderModule()}
            <SpeechTranscriptionPanel />
          </main>
        </div>
      </div>

    </div>
  );
}