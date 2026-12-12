import { useCallback, useEffect, useRef, useState } from 'react';
import 'esp-web-tools';
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Code2,
  Cpu,
  Download,
  FileArchive,
  FileCode2,
  Gauge,
  Info,
  LoaderCircle,
  Network,
  PlugZap,
  RefreshCw,
  Router,
  Search,
  ShieldCheck,
  Terminal,
  UploadCloud,
  X,
  Zap,
  Trash2,
  Save,
  ExternalLink,
  ChevronDown,
  Wifi,
  WifiOff,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  DEFAULT_SKETCH_CODE,
  getSavedIp,
  isValidDeviceAddress,
  MARKETPLACE_PROJECTS,
  normalizeIp,
  otaService,
  saveIp,
  SKETCH_TEMPLATES,
} from '../api/otaService';

const TABS = [
  { id: 'editor', label: 'Code Editor', icon: Code2 },
  { id: 'marketplace', label: 'Marketplace', icon: Zap },
  { id: 'setup', label: 'First-time Setup', icon: CircleHelp },
];

function formatSignal(rssi) {
  if (typeof rssi !== 'number') return '—';
  if (rssi >= -55) return 'Excellent';
  if (rssi >= -67) return 'Good';
  if (rssi >= -75) return 'Fair';
  return 'Weak';
}

function DeviceHeader({ ip, setIp, board, connecting, onConnect, onHelp }) {
  return (
    <header className="glass-card-strong rounded-3xl p-5 md:p-6 animate-slide-in relative overflow-hidden">
      {/* Subtle accent border top */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 opacity-60" />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between relative z-10">
        {/* Brand Section */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="relative">
            <div className="rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 p-3 text-white shadow-lg shadow-sky-500/25">
              <Router size={24} />
            </div>
            {/* Pulse ring when connected */}
            {board && (
              <div className="absolute -inset-1 rounded-2xl border-2 border-sky-400/30 animate-pulse-soft pointer-events-none" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="section-label">WirelessUpload</p>
              {board && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px] font-semibold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-soft" />
                  Connected
                </span>
              )}
            </div>
            <h1 className="heading-1 mt-0.5 tracking-tight">Local Device Console</h1>
            <p className="body-text mt-1 max-w-xs">Flash projects or custom sketches wirelessly to your ESP board.</p>
          </div>
        </div>

        {/* Connection Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center w-full lg:w-auto lg:flex-nowrap">
          <label className="min-w-0 flex-1 lg:max-w-md">
            <span className="form-label">Board IP / mDNS</span>
            <div className="relative group">
              <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-500/10 to-cyan-500/10 opacity-0 group-focus-within:opacity-100 transition-opacity pointer-events-none" />
              <Network className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-sky-500 transition-colors" size={16} />
              <input
                className="input-glass pl-9 font-mono relative z-10"
                value={ip}
                onChange={(e) => setIp(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onConnect()}
                placeholder="192.168.1.50 or esp-ota.local"
                aria-label="Board local IP address"
              />
              {ip && (
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                  onClick={() => setIp('')}
                  aria-label="Clear IP"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center w-full sm:w-auto">
            <button
              type="button"
              className="btn-primary flex-1 sm:w-auto flex items-center justify-center gap-2 group"
              onClick={onConnect}
              disabled={connecting || !ip.trim()}
            >
              {connecting ? (
                <>
                  <LoaderCircle className="animate-spin" size={17} />
                  Connecting...
                </>
              ) : (
                <>
                  <Search size={17} />
                  Connect
                </>
              )}
              <span className="absolute inset-0 bg-gradient-to-r from-sky-500 to-cyan-500 opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity rounded-xl pointer-events-none" />
            </button>
            <button
              type="button"
              className="btn-ghost flex items-center justify-center gap-2"
              onClick={onHelp}
            >
              <CircleHelp size={17} />
              <span className="hidden sm:inline">HTTPS Help</span>
            </button>
          </div>
        </div>
      </div>

      {/* Board Status Bar - Always visible, compact when disconnected */}
      <div className="mt-5 relative z-10">
        {board ? (
          <BoardStatusBar board={board} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 animate-fade-in">
            <StatusPlaceholder label="Connection" icon={<PlugZap className="text-slate-300" />} />
            <StatusPlaceholder label="Board" icon={<Cpu className="text-slate-300" />} />
            <StatusPlaceholder label="Project" icon={<FileArchive className="text-slate-300" />} />
            <StatusPlaceholder label="Signal" icon={<WifiOff className="text-slate-300" />} />
          </div>
        )}
      </div>
    </header>
  );
}

function StatusPlaceholder({ label, icon }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/30 px-3 py-2.5">
      <div className="w-8 h-8 rounded-xl bg-white/50 flex items-center justify-center">{icon}</div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">{label}</p>
        <p className="truncate text-sm font-medium text-slate-400">—</p>
      </div>
    </div>
  );
}

function BoardStatusBar({ board }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 animate-slide-up" style={{ animationDelay: '0.1s' }}>
      <StatusItem label="Connection" value="Connected" active icon={CheckCircle2} />
      <StatusItem label="Board" value={board.board} icon={Cpu} />
      <StatusItem label="Installed Project" value={board.project || '—'} icon={FileArchive} />
      <StatusItem label="Signal" value={typeof board.rssi === 'number' ? `${board.rssi} dBm` : '—'} icon={Wifi} rssi={board.rssi} />
    </div>
  );
}

function StatusItem({ label, value, active = false, icon: Icon, rssi }) {
  const signalQuality = typeof rssi === 'number'
    ? rssi >= -55 ? 'excellent' : rssi >= -67 ? 'good' : rssi >= -75 ? 'fair' : 'weak'
    : 'unknown';

  const signalColors = {
    excellent: 'text-emerald-500',
    good: 'text-sky-500',
    fair: 'text-amber-500',
    weak: 'text-red-500',
    unknown: 'text-slate-300',
  };

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/40 px-3 py-2.5">
      {rssi !== undefined ? (
        <Wifi size={17} className={signalColors[signalQuality]} />
      ) : (
        <Icon size={17} className={active ? 'text-emerald-500' : 'text-slate-400'} />
      )}
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">{label}</p>
        <p className="truncate text-sm font-medium text-slate-700 flex items-center gap-1">
          {value}
          {rssi !== undefined && typeof rssi === 'number' && (
            <span className={`text-[10px] font-medium capitalize ${signalColors[signalQuality]}`}>
              · {signalQuality}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

function ProgressPanel({ progress, logs, uploading }) {
  const logContainerRef = useRef(null);
  useEffect(() => {
    const container = logContainerRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [logs]);

  return (
    <section className="sidebar-card animate-slide-up">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 heading-3"><Terminal size={16} /> Activity Log</h2>
        {uploading && <span className="mono-md">{progress}%</span>}
      </div>
      {uploading && (
        <div className="mt-3 progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      )}
      <div ref={logContainerRef} className="mt-4 max-h-52 min-h-32 overflow-y-auto rounded-2xl bg-slate-900/[0.03] p-3 font-mono text-[11px]">
        {logs.length ? (
          logs.map((log, index) => (
            <p key={`${log.time}-${index}`} className={log.type === 'error' ? 'text-red-500' : log.type === 'success' ? 'text-emerald-500' : 'text-slate-400'}>
              <span className="text-slate-500">[{log.time}]</span> {log.message}
            </p>
          ))
        ) : (
          <p className="flex h-24 items-center justify-center text-center text-slate-400">Build and OTA upload logs will appear here.</p>
        )}
      </div>
    </section>
  );
}

function WiringModal({ project, onClose }) {
  if (!project) return null;
  return (
    <div className="modal-overlay" role="presentation" onMouseDown={onClose}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="wiring-title" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-label">Wiring Diagram</p>
            <h2 id="wiring-title" className="heading-2">{project.title}</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <p className="mt-4 body-text">Connect the hardware exactly as shown before powering the board.</p>
        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200/60">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/50 text-xs uppercase tracking-wider text-slate-400">
              <tr><th className="px-4 py-3">Component Pin</th><th className="px-4 py-3">Board Connection</th></tr>
            </thead>
            <tbody>
              {project.pinout.map(([component, gpio]) => (
                <tr key={component} className="border-t border-slate-100">
                  <td className="px-4 py-3 text-slate-600">{component}</td>
                  <td className="px-4 py-3 font-mono font-medium text-sky-700">{gpio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn-primary mt-6 w-full" onClick={onClose}>Got it</button>
      </div>
    </div>
  );
}

function ProjectCard({ project, disabled, onWiring, onFlash, board }) {
  const boardMismatch = board && board.board !== project.board;

  return (
    <article className="card-interactive flex flex-col rounded-3xl p-5 animate-slide-up stagger-children">
      <div className="flex items-start justify-between gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-sky-100 to-sky-200 p-3 text-sky-600"><Zap size={21} /></div>
        <span className="badge badge-primary">{project.board}</span>
      </div>
      <div className="mt-5 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="heading-2 truncate">{project.title}</h3>
          <span className="badge badge-secondary">{project.category || 'Hardware'}</span>
        </div>
        <p className="mt-2 body-text">{project.description}</p>
      </div>
      {boardMismatch && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
          <AlertTriangle size={16} className="shrink-0" />
          <span>Board mismatch: connected <strong>{board.board}</strong>, project is for <strong>{project.board}</strong>. Flashing may brick the device.</span>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between divider pt-4">
        <span className="mono-sm">v{project.version}</span>
        <button type="button" className="btn-ghost flex items-center gap-1 px-2 py-1 text-xs" onClick={() => onWiring(project)}>
          <Info size={14} /> Pinout
        </button>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        <button
          type="button"
          className="btn-primary flex w-full items-center justify-center gap-2"
          disabled={disabled || boardMismatch || !board}
          onClick={() => onFlash(project)}
        >
          {disabled ? <LoaderCircle className="animate-spin" size={16} /> : <Zap size={16} />}
          {disabled ? 'Flashing...' : boardMismatch ? 'Board Mismatch' : !board ? 'Connect Board First' : '1-Click OTA Flash'}
        </button>
        <a href={project.binUrl} download={`${project.id}.bin`} className="btn-secondary flex w-full items-center justify-center gap-2">
          <Download size={16} /> Download .bin
        </a>
      </div>
    </article>
  );
}

function Marketplace({ board, busy, onFlash, onWiring, projects }) {
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="section-header">
        <div>
          <p className="section-label">Closed-source Project Store</p>
          <h2 className="heading-1">Install a Project</h2>
          <p className="body-text">The browser streams the binary directly to your board. Source code stays private.</p>
        </div>
        <span className="badge badge-success flex items-center gap-1"><ShieldCheck size={14} /> OTA-protected builds</span>
      </div>
      {!board && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200/60 bg-amber-50/80 p-4 text-sm text-amber-800">
          <AlertTriangle size={18} /> Connect a board above before starting a flash.
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} disabled={busy} onWiring={onWiring} onFlash={onFlash} board={board} />
        ))}
      </div>
    </div>
  );
}

function CodeEditorTab({ sketchCode, setSketchCode, sketchTitle, setSketchTitle, onBuildAndFlash, onBuildAndDownload, onBinUpload, busy, board, targetBoard, setTargetBoard }) {
  const inoInputRef = useRef(null);
  const binInputRef = useRef(null);
  const [binFile, setBinFile] = useState(null);
  const [draggingBin, setDraggingBin] = useState(false);
  const [binValidation, setBinValidation] = useState(null);

  const handleInoFileLoad = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.ino') && !file.name.toLowerCase().endsWith('.cpp') && !file.name.toLowerCase().endsWith('.txt')) {
      toast.error('Please select an .ino, .cpp, or .txt sketch file');
      return;
    }
    const text = await file.text();
    setSketchCode(text);
    setSketchTitle(file.name.replace(/\.[^/.]+$/, ''));
    toast.success(`Loaded ${file.name} into editor`);
  };

  const downloadIno = () => {
    const blob = new Blob([sketchCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(sketchTitle || 'sketch').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ino`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Downloaded .ino sketch');
  };

  const handleTemplateChange = (templateId) => {
    const template = SKETCH_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      setSketchCode(template.code);
      setSketchTitle(template.label);
      toast.success(`Loaded template: ${template.label}`);
    }
  };

  const acceptBin = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.bin')) {
      toast.error('Only .bin firmware files are accepted');
      return;
    }
    setBinFile(file);
    setBinValidation(null);
    validateBinFile(file);
    toast.success(`Selected ${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
  };

  const validateBinFile = async (file) => {
    try {
      await otaService.validateOtaBinary(file);
      setBinValidation('valid');
    } catch (error) {
      setBinValidation('invalid');
    }
  };

  const handleBinUpload = () => {
    if (binFile) {
      onBinUpload(binFile);
      setBinFile(null);
      setBinValidation(null);
    }
  };

  useEffect(() => {
    if (board && board.board) setTargetBoard(board.board);
  }, [board]);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="section-header">
        <div>
          <p className="section-label">Automatic OTACore Wrapper</p>
          <h2 className="heading-1">Arduino Sketch Compiler</h2>
          <p className="body-text">Write or upload standard <code className="rounded bg-sky-50 px-1 font-mono text-xs">setup()</code> and <code className="rounded bg-sky-50 px-1 font-mono text-xs">loop()</code> code. The server injects <code className="rounded bg-sky-50 px-1 font-mono text-xs">OTACore.h</code> so you never lose Wi-Fi.</p>
        </div>
        <div className="flex gap-2">
          <input ref={inoInputRef} type="file" accept=".ino,.cpp,.txt" className="hidden" onChange={handleInoFileLoad} />
          <button type="button" className="btn-secondary flex items-center gap-2 text-xs" onClick={() => inoInputRef.current?.click()}><FileCode2 size={15} /> Load .ino</button>
          <button type="button" className="btn-secondary flex items-center gap-2 text-xs" onClick={downloadIno} disabled={!sketchCode.trim()}><Save size={15} /> Download .ino</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/60 bg-white/50 p-3">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">Template:</label>
          <select className="select-glass py-1.5 px-3 text-sm" onChange={(e) => handleTemplateChange(e.target.value)} defaultValue="">
            <option value="">— Select Template —</option>
            {SKETCH_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 border-l border-slate-200/60 pl-3">
          <label className="text-xs font-medium text-slate-600">Target Board:</label>
          <select className="select-glass py-1.5 px-3 text-sm" value={targetBoard} onChange={(e) => setTargetBoard(e.target.value)}>
            <option value="ESP32">ESP32</option>
            <option value="ESP8266">ESP8266</option>
          </select>
        </div>
        {board && board.board && (
          <span className={`badge ${board.board === targetBoard ? 'badge-success' : 'badge-amber'}`}>
            Connected: {board.board}
          </span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="form-label">Sketch / Project Name</span>
          <input className="input-glass" value={sketchTitle} onChange={(e) => setSketchTitle(e.target.value)} placeholder="My Custom Sketch" />
        </label>
        <div className="flex items-end">
          <div className="w-full rounded-2xl border border-emerald-200/60 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800">
            <strong>Auto-Wrap Enabled:</strong> Your <code>setup()</code> and <code>loop()</code> are merged with <code>OTACore</code> on build.
          </div>
        </div>
      </div>

      <div className="card-elevated overflow-hidden rounded-3xl border border-slate-200/80 p-1">
        <textarea
          className="code-editor h-80 w-full p-4"
          value={sketchCode}
          onChange={(e) => setSketchCode(e.target.value)}
          spellCheck={false}
          placeholder="void setup() { ... } void loop() { ... }"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" className="btn-primary flex-1 flex items-center justify-center gap-2" disabled={busy || !board} onClick={onBuildAndFlash}>
          {busy ? <LoaderCircle className="animate-spin" size={17} /> : <Zap size={17} />}
          {busy ? 'Compiling & Flashing...' : 'Build & Flash OTA to Board'}
        </button>
        <button type="button" className="btn-secondary flex items-center justify-center gap-2" disabled={busy} onClick={onBuildAndDownload}>
          <Download size={17} /> Compile & Download Safe .bin
        </button>
      </div>

      <div className="divider pt-5 mt-1" />

      <div className="section-header">
        <div>
          <p className="section-label text-emerald-600">Or Upload a Pre-compiled Binary</p>
          <h3 className="heading-2">Custom .bin OTA Upload</h3>
          <p className="body-text">Send a locally compiled, OTA-capable <code className="rounded bg-emerald-50 px-1 font-mono text-xs">.bin</code> file straight to the device.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200/60 bg-amber-50/60 p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 shrink-0 text-amber-500" size={18} />
          <div className="flex-1 text-sm text-amber-900">
            <strong>Protect your next update.</strong> The firmware must include <code className="rounded bg-amber-100 px-1 font-mono text-xs">#include "OTACore.h"</code>, call <code className="rounded bg-amber-100 px-1 font-mono text-xs">OTACore::begin()</code> in setup, and call <code className="rounded bg-amber-100 px-1 font-mono text-xs">OTACore::handle()</code> in loop.
          </div>
          <a className="btn-ghost flex shrink-0 items-center gap-1 px-2 py-1 text-xs" href="/firmware/OTACore.h" download><Download size={14} /> Header</a>
        </div>
      </div>

      <button
        type="button"
        className={`drop-zone ${draggingBin ? 'active' : ''} ${binFile && binValidation === 'valid' ? 'border-emerald-300 bg-emerald-50/50' : binFile && binValidation === 'invalid' ? 'border-red-300 bg-red-50/50' : ''}`}
        onClick={() => binInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDraggingBin(true); }}
        onDragLeave={() => setDraggingBin(false)}
        onDrop={(e) => { e.preventDefault(); setDraggingBin(false); acceptBin(e.dataTransfer.files[0]); }}
      >
        <input ref={binInputRef} className="hidden" type="file" accept=".bin,application/octet-stream" onChange={(e) => acceptBin(e.target.files[0])} />
        <UploadCloud size={36} className={binFile ? (binValidation === 'valid' ? 'text-emerald-500' : binValidation === 'invalid' ? 'text-red-500' : 'text-sky-500') : 'text-slate-300'} />
        <p className="mt-3 font-medium text-slate-700">{binFile ? binFile.name : 'Drop a .bin file here'}</p>
        <p className="mt-1 text-sm text-slate-400">{binFile ? `${(binFile.size / 1024).toFixed(1)} KB ready to flash` : 'or click to browse your computer'}</p>
      </button>

      {binFile && binValidation && (
        <div className={`mt-3 flex items-center gap-2 rounded-xl p-3 ${binValidation === 'valid' ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
          {binValidation === 'valid' ? (
            <>
              <ShieldCheck size={18} className="shrink-0" />
              <span className="text-sm font-medium">Verified OTA-Safe Binary (0xE9 + OTACore detected — Wi-Fi will stay connected)</span>
            </>
          ) : (
            <>
              <AlertTriangle size={18} className="shrink-0" />
              <span className="text-sm font-medium">Invalid binary — missing OTACore.h or wrong format. Flashing this will brick Wi-Fi!</span>
            </>
          )}
        </div>
      )}

      <button type="button" className="btn-primary mt-3 flex w-full items-center justify-center gap-2" disabled={!binFile || !board || busy || binValidation === 'invalid'} onClick={handleBinUpload}>
        {busy ? <LoaderCircle className="animate-spin" size={17} /> : <UploadCloud size={17} />}
        {busy ? 'Uploading firmware...' : binValidation === 'invalid' ? 'Binary Invalid — Cannot Flash' : 'Flash Binary OTA'}
      </button>
    </div>
  );
}

function SetupGuide() {
  const steps = [
    ['01', 'Flash the base firmware', 'Connect the board over USB, choose the matching chip below, and install the pre-compiled OTA firmware from Chrome or Edge. The board will auto-reset after flashing.'],
    ['02', 'Configure Wi-Fi', 'On first boot, connect your computer or phone to the ESP-OTA-Setup access point and select your home network in the captive portal.'],
    ['03', 'Find the board IP', 'Read the assigned local IP in Serial Monitor (or use esp-ota.local), then enter it in the connection field at the top of this page.'],
    ['04', 'Install projects wirelessly', 'Connect the board, review a project pinout, and use 1-Click OTA Flash. Every compatible build keeps OTACore for the next update.'],
  ];

  const baseFirmwareIno = `/*
  Base_Firmware
  Flash once over USB. Every later firmware must include OTACore.h and call
  OTACore::begin() and OTACore::handle() to retain wireless update support.

  Version 2.0.0 - Now includes OTACore v2.0 with FreeRTOS Core 0 background task
  on ESP32 for non-blocking OTA server operation.
*/

#include "OTACore.h"

#if defined(ESP32)
const uint8_t OTA_BASE_STATUS_LED_PIN = 2;
#elif defined(ESP8266)
const uint8_t OTA_BASE_STATUS_LED_PIN = LED_BUILTIN;
#endif

void setup() {
  Serial.begin(115200);
  pinMode(OTA_BASE_STATUS_LED_PIN, OUTPUT);
  digitalWrite(OTA_BASE_STATUS_LED_PIN, LOW);
  OTACore::begin("Base OTA Firmware", "2.0.0");
}

void loop() {
  OTACore::handle();

  static uint32_t lastBlink = 0;
  static bool ledState = false;
  if (millis() - lastBlink >= 1000) {
    lastBlink = millis();
    ledState = !ledState;
    digitalWrite(OTA_BASE_STATUS_LED_PIN, ledState ? HIGH : LOW);
  }
}
`;

  const downloadBaseIno = () => {
    const blob = new Blob([baseFirmwareIno], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Base_Firmware.ino';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Downloaded Base_Firmware.ino');
  };

  const downloadOTACoreH = () => {
    const a = document.createElement('a');
    a.href = '/firmware/OTACore.h';
    a.download = 'OTACore.h';
    a.click();
    toast.success('Downloaded OTACore.h');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <p className="section-label text-violet-600">First-time Onboarding</p>
        <h2 className="heading-1">From USB to Wireless</h2>
        <p className="body-text">One wired setup is all the board needs.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 stagger-children">
        {steps.map(([number, title, description]) => (
          <div key={number} className="card-interactive rounded-3xl p-5">
            <span className="font-mono text-sm font-bold text-violet-500">{number}</span>
            <h3 className="mt-3 heading-2">{title}</h3>
            <p className="mt-2 body-text">{description}</p>
          </div>
        ))}
      </div>

      <div className="card-elevated rounded-3xl border border-sky-200/60 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="rounded-2xl bg-gradient-to-br from-sky-100 to-sky-200 p-3 text-sky-600"><PlugZap size={21} /></div>
          <div className="flex-1">
            <h3 className="heading-2">Install Base OTA OS via USB</h3>
            <p className="mt-1 body-text">Use Chrome or Edge on HTTPS or localhost. This erases the board, installs the correct image, and the board auto-resets into Wi-Fi setup mode.</p>
          </div>
          <esp-web-install-button manifest="/firmware/base-firmware-manifest.json">
            <button type="button" slot="activate" className="btn-primary flex items-center justify-center gap-2 whitespace-nowrap">
              <PlugZap size={16} /> Install via USB
            </button>
            <span slot="unsupported" className="text-sm text-amber-700">Use Chrome or Edge on HTTPS or localhost to enable WebSerial.</span>
          </esp-web-install-button>
        </div>
      </div>

      <div className="card-elevated rounded-3xl border border-violet-200/60 bg-violet-50/50 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="rounded-2xl bg-white/70 p-3 text-violet-600"><Download size={21} /></div>
          <div className="flex-1">
            <p className="font-semibold text-violet-900">Arduino IDE Base Sketch Package</p>
            <p className="text-sm text-violet-700">Download the source files and upload once via Arduino IDE. All future updates are wireless.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary flex items-center justify-center gap-2" onClick={downloadBaseIno}>
              <FileCode2 size={16} /> Base_Firmware.ino
            </button>
            <button type="button" className="btn-secondary flex items-center justify-center gap-2" onClick={downloadOTACoreH}>
              <FileCode2 size={16} /> OTACore.h
            </button>
          </div>
        </div>
        <div className="mt-4 rounded-xl bg-white/50 p-4 text-xs text-violet-800">
          <p className="font-semibold mb-2">Arduino IDE Instructions:</p>
          <ol className="space-y-1 list-decimal list-inside">
            <li>Install ESP32 or ESP8266 board package in Arduino IDE Board Manager</li>
            <li>Install <code>WiFiManager</code> library via Library Manager</li>
            <li>Place <code>Base_Firmware.ino</code> and <code>OTACore.h</code> in the same folder</li>
            <li>Select your board (ESP32 Dev Module / Generic ESP8266) and port</li>
            <li>Click Upload — board will boot into Wi-Fi setup mode (AP: ESP-OTA-Setup)</li>
          </ol>
        </div>
      </div>

      <div className="card-interactive rounded-3xl border border-slate-200/60 bg-white/50 p-5 sm:flex sm:items-center">
        <div className="rounded-2xl bg-slate-100 p-3 text-slate-600"><ExternalLink size={21} /></div>
        <div className="flex-1">
          <p className="font-semibold text-slate-800">Pre-compiled Images (Fallback)</p>
          <p className="text-sm text-slate-600">If WebSerial is unavailable, download the OTA app binary (0xE9 header) for your chip.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn-secondary flex items-center justify-center gap-2" href="/firmware/Base_Firmware_ESP32.bin" download><Download size={16} /> ESP32 OTA App Binary</a>
          <a className="btn-secondary flex items-center justify-center gap-2" href="/firmware/Base_Firmware_ESP8266.bin" download><Download size={16} /> ESP8266 OTA App Binary</a>
        </div>
      </div>
    </div>
  );
}

function MixedContentModal({ onClose }) {
  return (
    <div className="modal-overlay" role="presentation" onMouseDown={onClose}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="mixed-content-title" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div><p className="section-label">Connection Help</p><h2 id="mixed-content-title" className="heading-2">HTTPS to Local IP</h2></div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <p className="mt-4 body-text">Your browser is the secure bridge between this website and the board. If this page is hosted on HTTPS, the browser may block requests to the board's local HTTP address.</p>
        <div className="mt-5 space-y-3">
          <div className="rounded-2xl bg-slate-50/80 p-4"><p className="font-semibold text-slate-700">Chrome</p><p className="mt-1 text-sm text-slate-500">Open the site information icon → Site settings, then allow insecure content and local network access for this trusted local flashing session.</p></div>
          <div className="rounded-2xl bg-slate-50/80 p-4"><p className="font-semibold text-slate-700">Edge</p><p className="mt-1 text-sm text-slate-500">Open the lock icon → Permissions for this site and allow insecure content, then reload the page.</p></div>
        </div>
        <p className="mt-4 flex gap-2 text-xs text-slate-400"><ShieldCheck size={14} className="shrink-0" /> Only allow this for a site and network you trust. A local board should never be exposed to the public internet.</p>
      </div>
    </div>
  );
}

export default function OTACodeUploader() {
  const [ip, setIp] = useState(getSavedIp);
  const [board, setBoard] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [tab, setTab] = useState('editor');
  const [sketchCode, setSketchCode] = useState(DEFAULT_SKETCH_CODE);
  const [sketchTitle, setSketchTitle] = useState('Custom Web Sketch');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState([]);
  const [wiringProject, setWiringProject] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [projects, setProjects] = useState(MARKETPLACE_PROJECTS);
  const [targetBoard, setTargetBoard] = useState('ESP32');

  const log = useCallback((message, type = 'info') => {
    setLogs((current) => [...current, { message, type, time: new Date().toLocaleTimeString() }]);
  }, []);

  const connect = useCallback(async () => {
    const address = normalizeIp(ip);
    if (!isValidDeviceAddress(address)) {
      toast.error('Enter a valid local IP address or mDNS hostname');
      return;
    }
    setIp(address);
    saveIp(address);
    setConnecting(true);
    try {
      const data = await otaService.pingBoard(address);
      setBoard(data);
      toast.success(`${data.board} is online at ${address}`);
    } catch (error) {
      setBoard(null);
      toast.error(error.message);
    } finally {
      setConnecting(false);
    }
  }, [ip]);

  useEffect(() => {
    if (getSavedIp()) connect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    otaService.getProjects()
      .then((publishedProjects) => {
        if (publishedProjects.length) setProjects(publishedProjects);
      })
      .catch(() => {
        log('Build server offline or unreachable; showing bundled marketplace catalog.');
      });
  }, [log]);

  const addUploadLog = (message, type) => log(message, type);

  const runFlash = async (blob, filename, label) => {
    if (!board) {
      toast.error('Connect a board before flashing');
      return;
    }
    setBusy(true);
    setProgress(0);
    try {
      addUploadLog(`Preparing ${label}...`);
      await otaService.uploadBinary({ ip, blob, filename, onProgress: setProgress, onLog: addUploadLog });
      setProgress(100);
      addUploadLog('Firmware uploaded successfully. Board is rebooting...', 'success');
      addUploadLog('Waiting for board to reconnect (auto-reset in progress)...');
      const refreshedBoard = await otaService.waitForBoard(ip, addUploadLog);
      setBoard(refreshedBoard);
      toast.success('Firmware installed successfully — board auto-reset complete!');
    } catch (error) {
      addUploadLog(error.message, 'error');
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const flashProject = async (project) => {
    if (!board) {
      toast.error('Connect your board at the top first');
      return;
    }
    if (board.board !== project.board) {
      toast.error(`Board mismatch: connected ${board.board}, project is for ${project.board}`);
      return;
    }
    try {
      setBusy(true);
      setLogs([]);
      addUploadLog(`Preparing ${project.title}...`);
      const { blob, filename } = await otaService.fetchProjectBinary(project, addUploadLog);
      await runFlash(blob, filename, project.title);
    } catch (error) {
      setBusy(false);
      addUploadLog(error.message, 'error');
      toast.error(error.message);
    }
  };

  const handleBuildAndFlash = async () => {
    if (!board) {
      toast.error('Connect your board at the top first');
      return;
    }
    try {
      setBusy(true);
      setProgress(0);
      setLogs([]);
      const { blob, filename } = await otaService.compileSketch({
        code: sketchCode,
        title: sketchTitle || 'Custom Web Sketch',
        version: '1.0.0',
        board: targetBoard,
        onLog: addUploadLog,
      });
      await runFlash(blob, filename, sketchTitle || 'Custom Web Sketch');
    } catch (error) {
      setBusy(false);
      addUploadLog(error.message, 'error');
      toast.error(error.message);
    }
  };

  const handleBuildAndDownload = async () => {
    try {
      setBusy(true);
      setLogs([]);
      const { blob } = await otaService.compileSketch({
        code: sketchCode,
        title: sketchTitle || 'Custom Web Sketch',
        version: '1.0.0',
        board: targetBoard,
        onLog: addUploadLog,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(sketchTitle || 'sketch').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ota-safe.bin`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Downloaded OTA-safe .bin file!');
    } catch (error) {
      addUploadLog(error.message, 'error');
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const handleBinUpload = (file) => {
    setLogs([]);
    runFlash(file, file.name, file.name);
  };

  return (
    <div className="page-container animate-fade-in bg-grid-pattern">
      <DeviceHeader ip={ip} setIp={setIp} board={board} connecting={connecting} onConnect={connect} onHelp={() => setShowHelp(true)} />

      <nav className="glass-light flex flex-wrap gap-1 rounded-2xl p-1.5" aria-label="Main navigation">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${tab === id ? 'bg-white text-sky-600 shadow-sm' : 'text-slate-500 hover:bg-white/50'}`} onClick={() => setTab(id)}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </nav>

      <main className="content-grid">
        <section className="min-w-0">
          {tab === 'editor' && (
            <CodeEditorTab
              sketchCode={sketchCode}
              setSketchCode={setSketchCode}
              sketchTitle={sketchTitle}
              setSketchTitle={setSketchTitle}
              onBuildAndFlash={handleBuildAndFlash}
              onBuildAndDownload={handleBuildAndDownload}
              onBinUpload={handleBinUpload}
              busy={busy}
              board={board}
              targetBoard={targetBoard}
              setTargetBoard={setTargetBoard}
            />
          )}
          {tab === 'marketplace' && <Marketplace board={board} busy={busy} onFlash={flashProject} onWiring={setWiringProject} projects={projects} />}
          {tab === 'setup' && <SetupGuide />}
        </section>

        <aside className="space-y-5">
          <ProgressPanel progress={progress} logs={logs} uploading={busy} />
          <div className="sidebar-card">
            <h2 className="flex items-center gap-2 heading-3"><Gauge size={16} /> Safe Flashing Checklist</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-500">
              <li className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 text-emerald-500" /> Board is on the same Wi-Fi network.</li>
              <li className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 text-emerald-500" /> Correct pinout is reviewed first.</li>
              <li className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 text-emerald-500" /> Power stays connected during upload.</li>
              <li className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 text-emerald-500" /> Board auto-resets after OTA flash.</li>
            </ul>
          </div>
        </aside>
      </main>

      <p className="flex items-center justify-center gap-2 text-center text-xs text-slate-400"><RefreshCw size={13} /> The browser communicates directly with your private board IP; no cloud relay is used.</p>
      {wiringProject && <WiringModal project={wiringProject} onClose={() => setWiringProject(null)} />}
      {showHelp && <MixedContentModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}