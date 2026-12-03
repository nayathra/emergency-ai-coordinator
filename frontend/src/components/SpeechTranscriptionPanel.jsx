import { useState } from "react";
import { AudioLines, Clipboard, FileAudio, LoaderCircle, Languages, CheckCircle2 } from "lucide-react";
import { transcribeAudio } from "../services/api";

export default function SpeechTranscriptionPanel() {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("auto");
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (!file) return;
    setStatus("loading");
    setError("");
    setResult(null);
    try {
      const data = await transcribeAudio(file, language);
      setResult(data);
      setStatus("success");
    } catch (err) {
      setError(err.message || "Unable to transcribe this recording.");
      setStatus("error");
    }
  };

  const copyTranscript = async () => {
    if (result?.text) await navigator.clipboard.writeText(result.text);
  };

  return (
    <section className="mt-5 rounded-[24px] border border-[#243653] bg-gradient-to-br from-[#122139] to-[#0d1726] p-6 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#35d9d1]/10 text-[#35d9d1]"><AudioLines size={19}/></div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#35d9d1]">Speech intelligence</p>
          <h2 className="mt-1 text-lg font-semibold">Transcribe an emergency voice report</h2>
          <p className="mt-1 text-xs leading-5 text-[#7d90aa]">Convert an audio report into text using Whisper. Choose English, Tamil, or automatic language detection.</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 grid gap-3 md:grid-cols-[1fr_180px_auto] md:items-end">
        <label className="block">
          <span className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-[#8da1bc]">Audio recording</span>
          <span className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#3a5579] bg-[#0b1422] px-3 py-2 text-xs text-[#a7b7ca] hover:border-[#35d9d1]/60">
            <FileAudio size={16} className="shrink-0 text-[#35d9d1]"/>
            <span className="truncate">{file ? file.name : "Choose WAV, MP3, M4A, WebM, OGG or FLAC"}</span>
            <input type="file" accept="audio/*,.flac" className="sr-only" onChange={(e) => {setFile(e.target.files?.[0] || null);setResult(null);setError("");setStatus("idle");}}/>
          </span>
          <span className="mt-1 block text-[10px] text-[#647894]">Maximum file size: 20 MB</span>
        </label>
        <label className="block">
          <span className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-[#8da1bc]">Language</span>
          <span className="relative block">
            <Languages size={14} className="pointer-events-none absolute left-3 top-3 text-[#7d90aa]"/>
            <select value={language} onChange={(e)=>setLanguage(e.target.value)} className="w-full rounded-xl border border-[#243653] bg-[#0b1422] py-3 pl-9 pr-3 text-xs text-white outline-none focus:border-[#35d9d1]/50">
              <option value="auto">Auto-detect</option>
              <option value="en">English</option>
              <option value="ta">Tamil</option>
            </select>
          </span>
        </label>
        <button disabled={!file || status==="loading"} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#168f8b] px-5 py-3 text-xs font-semibold text-white hover:bg-[#1aa6a0] disabled:cursor-not-allowed disabled:opacity-50">
          {status==="loading"?<><LoaderCircle size={15} className="animate-spin"/>Transcribing…</>:<><AudioLines size={15}/>Transcribe audio</>}
        </button>
      </form>

      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-xs text-rose-200">{error}</p>}
      {result && <div className="mt-5 rounded-xl border border-[#35d9d1]/20 bg-[#071b20]/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#69e1d8]"><CheckCircle2 size={14}/>Transcription complete</div>
          <button type="button" onClick={copyTranscript} className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a6665] px-3 py-1.5 text-[10px] font-semibold text-[#a7deda] hover:bg-[#35d9d1]/10"><Clipboard size={12}/>Copy transcript</button>
        </div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#d4e3e8]">{result.text}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#7dabb0]">
          <span>Detected language: {result.language}</span>
          {typeof result.duration === "number" && <span>Audio duration: {result.duration.toFixed(1)}s</span>}
          <span>Engine: {result.provider} · {result.model}</span>
        </div>
      </div>}
    </section>
  );
}
