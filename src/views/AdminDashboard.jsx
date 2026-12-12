import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, CheckCircle2, FileUp, LoaderCircle, LockKeyhole, Plus, Trash2, Save, ExternalLink, Code2, Zap, AlertTriangle, ShieldCheck, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { otaService, SKETCH_TEMPLATES } from '../api/otaService';

const emptyRow = () => ['', ''];

export default function AdminDashboard() {
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Automation');
  const [description, setDescription] = useState('');
  const [board, setBoard] = useState('ESP32');
  const [version, setVersion] = useState('1.0.0');
  const [pinout, setPinout] = useState([emptyRow()]);
  const [file, setFile] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(null);
  const [mode, setMode] = useState('source');
  const [sourceCode, setSourceCode] = useState('');
  const [sourceFile, setSourceFile] = useState(null);
  const [sourceValidation, setSourceValidation] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const editorRef = useRef(null);

  const updateRow = (index, column, value) => {
    setPinout((rows) => rows.map((row, rowIndex) => rowIndex === index
      ? row.map((cell, cellIndex) => cellIndex === column ? value : cell)
      : row));
  };

  const handleSourceFileLoad = async (event) => {
    const f = event.target.files?.[0];
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.ino') && !f.name.toLowerCase().endsWith('.cpp') && !f.name.toLowerCase().endsWith('.txt')) {
      toast.error('Please select an .ino, .cpp, or .txt sketch file');
      return;
    }
    const text = await f.text();
    setSourceCode(text);
    setSourceFile(f);
    setTitle(f.name.replace(/\.[^/.]+$/, ''));
    setSourceValidation(null);
    toast.success(`Loaded ${f.name} into editor`);
  };

  const validateSourceBin = async () => {
    if (!sourceCode.trim()) {
      toast.error('Editor is empty');
      return;
    }
    if (!/void\s+setup\s*\(/.test(sourceCode) || !/void\s+loop\s*\(/.test(sourceCode)) {
      setSourceValidation('error');
      toast.error('Source must contain both setup() and loop()');
      return;
    }
    setSourceValidation('valid');
    toast.success('Source code looks valid (will be wrapped with OTACore.h on server)');
  };

  const handleBinFileLoad = (event) => {
    const f = event.target.files?.[0];
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.bin')) {
      toast.error('Only .bin firmware files are accepted');
      return;
    }
    setFile(f);
    otaService.validateOtaBinary(f)
      .then(() => {
        toast.success(`Validated: ${f.name} (${(f.size / 1024).toFixed(1)} KB) — OTACore detected`);
      })
      .catch((error) => {
        toast.error(error.message);
        setFile(null);
      });
  };

  const loadTemplate = (templateId) => {
    const template = SKETCH_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      setSourceCode(template.code);
      setTitle(template.label);
      setSourceValidation(null);
      toast.success(`Loaded template: ${template.label}`);
    }
  };

  const downloadSource = () => {
    if (!sourceCode.trim()) {
      toast.error('Editor is empty');
      return;
    }
    const blob = new Blob([sourceCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'sketch').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ino`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Downloaded .ino sketch');
  };

  const fetchProjects = async () => {
    setLoadingProjects(true);
    try {
      const data = await otaService.getProjects();
      setProjects(data);
    } catch (error) {
      toast.error('Failed to load projects: ' + error.message);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (!password) return toast.error('Enter the admin password');
    if (!title.trim() || !description.trim() || !version.trim()) return toast.error('Complete the project details');
    if (pinout.some(([component, gpio]) => !component.trim() || !gpio.trim())) return toast.error('Complete or remove every pinout row');

    if (mode === 'source') {
      if (!sourceCode.trim()) return toast.error('Paste or load your .ino source code');
      if (sourceValidation === 'error') return toast.error('Source code validation failed');
    } else {
      if (!file || !file.name.toLowerCase().endsWith('.bin')) return toast.error('Attach a .bin firmware file');
    }

    setPublishing(true);
    setPublished(null);
    try {
      const fields = {
        title: title.trim(),
        category: category.trim() || 'Hardware',
        description: description.trim(),
        board,
        version: version.trim(),
        pinout: JSON.stringify(pinout),
      };

      let project;
      if (mode === 'source') {
        project = await otaService.publishProject({
          password,
          fields,
          sourceCode,
        });
      } else {
        project = await otaService.publishProject({
          password,
          fields,
          file,
        });
      }

      setPublished(project);
      setTitle('');
      setDescription('');
      setVersion('1.0.0');
      setPinout([emptyRow()]);
      setFile(null);
      setSourceCode('');
      setSourceFile(null);
      setSourceValidation(null);
      event.target.reset();
      toast.success('Project published to the marketplace');
      fetchProjects();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async (projectId) => {
    if (!window.confirm('Delete this project from the marketplace? This cannot be undone.')) return;
    try {
      await otaService.deleteProject({ password, id: projectId });
      toast.success('Project deleted');
      fetchProjects();
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="page-container animate-fade-in bg-grid-pattern">
      <a href="#" className="btn-ghost inline-flex items-center gap-2 px-0"><ArrowLeft size={16} /> Back to marketplace</a>

      <div className="card-elevated rounded-3xl p-6 md:p-8">
        <div className="flex items-start gap-4 divider pb-6">
          <div className="rounded-2xl bg-gradient-to-br from-violet-100 to-violet-200 p-3 text-violet-600"><LockKeyhole size={23} /></div>
          <div>
            <p className="section-label text-violet-600">Creator Workspace</p>
            <h1 className="heading-1">Publish a Closed-Source Firmware Project</h1>
            <p className="body-text">The server stores the binary privately and publishes only its download URL and wiring metadata.</p>
          </div>
        </div>

        <form className="mt-6 space-y-6" onSubmit={submit}>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="form-label">Admin Password</span>
              <input className="input-glass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Set ADMIN_PASSWORD in the server environment" />
            </label>
            <label className="block">
              <span className="form-label">Category</span>
              <input className="input-glass" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={48} placeholder="e.g. Robotics, Sensors, Lighting" />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block"><span className="form-label">Project Title</span><input className="input-glass" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="e.g. Smart Garden Controller" /></label>
            <label className="block"><span className="form-label">Version</span><input className="input-glass" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={40} placeholder="1.0.0" /></label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="form-label">Target Board</span>
              <select className="select-glass" value={board} onChange={(e) => setBoard(e.target.value)}>
                <option>ESP32</option>
                <option>ESP8266</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="form-label">Description</span>
            <textarea className="input-glass min-h-28 resize-y" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="Explain what the project does and what hardware it needs." />
          </label>

          <fieldset className="divider pt-6">
            <legend className="heading-3 mb-3">Publishing Mode</legend>
            <div className="flex gap-4 mb-4">
              <label className={`flex-1 flex items-center gap-3 rounded-xl border-2 p-4 cursor-pointer transition ${mode === 'source' ? 'border-violet-400 bg-violet-50/50' : 'border-slate-200/60 hover:border-violet-300'}`} onClick={() => setMode('source')}>
                <input type="radio" name="mode" value="source" checked={mode === 'source'} onChange={() => setMode('source')} className="sr-only" />
                <Code2 size={22} className={mode === 'source' ? 'text-violet-600' : 'text-slate-400'} />
                <div>
                  <p className="font-semibold text-slate-800">Auto-Compile Secret .ino Sketch <span className="text-xs font-normal text-emerald-600 ml-2">(Recommended)</span></p>
                  <p className="text-xs text-slate-500 mt-0.5">Paste or upload .ino source → server wraps with OTACore.h → compiles → publishes .bin only</p>
                </div>
              </label>
              <label className={`flex-1 flex items-center gap-3 rounded-xl border-2 p-4 cursor-pointer transition ${mode === 'binary' ? 'border-emerald-400 bg-emerald-50/50' : 'border-slate-200/60 hover:border-emerald-300'}`} onClick={() => setMode('binary')}>
                <input type="radio" name="mode" value="binary" checked={mode === 'binary'} onChange={() => setMode('binary')} className="sr-only" />
                <FileUp size={22} className={mode === 'binary' ? 'text-emerald-600' : 'text-slate-400'} />
                <div>
                  <p className="font-semibold text-slate-800">Upload Pre-Compiled .bin File</p>
                  <p className="text-xs text-slate-500 mt-0.5">Attach a .bin file → client validates OTACore → publishes</p>
                </div>
              </label>
            </div>

            {mode === 'source' && (
              <div className="space-y-4 animate-slide-up">
                <div className="flex flex-wrap gap-2">
                  <label className="flex items-center gap-2">
                    <input type="file" accept=".ino,.cpp,.txt" className="hidden" ref={(el) => { if (el) el.onchange = handleSourceFileLoad; }} onChange={handleSourceFileLoad} />
                    <button type="button" className="btn-secondary flex items-center gap-1 px-3 py-2 text-xs" onClick={() => document.querySelector('input[type=file][accept=".ino,.cpp,.txt"]').click()}>
                      <FileCode2 size={14} /> Load .ino File
                    </button>
                  </label>
                  <select className="select-glass py-1.5 px-3 text-sm" onChange={(e) => loadTemplate(e.target.value)} defaultValue="">
                    <option value="">— Load Template —</option>
                    {SKETCH_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                  <button type="button" className="btn-secondary flex items-center gap-1 px-3 py-2 text-xs" onClick={validateSourceBin}>
                    <ShieldCheck size={14} /> Validate Source
                  </button>
                  <button type="button" className="btn-secondary flex items-center gap-1 px-3 py-2 text-xs" onClick={downloadSource} disabled={!sourceCode.trim()}>
                    <Save size={14} /> Download .ino
                  </button>
                </div>
                <div className="relative">
                  <textarea
                    ref={editorRef}
                    className="code-editor h-64 w-full p-4"
                    value={sourceCode}
                    onChange={(e) => { setSourceCode(e.target.value); setSourceValidation(null); }}
                    spellCheck={false}
                    placeholder="// Paste your secret .ino sketch here\n// It will be wrapped with OTACore.h and compiled on the server\n// The .ino source is NEVER saved — only the compiled .bin is published\n\nvoid setup() {\n  // Your setup code\n}\n\nvoid loop() {\n  // Your loop code\n}"
                  />
                  {sourceValidation === 'valid' && (
                    <div className="absolute top-3 right-3 flex items-center gap-1 text-emerald-600 text-xs">
                      <ShieldCheck size={12} /> Valid (setup/loop found)
                    </div>
                  )}
                  {sourceValidation === 'error' && (
                    <div className="absolute top-3 right-3 flex items-center gap-1 text-red-600 text-xs">
                      <AlertTriangle size={12} /> Missing setup() or loop()
                    </div>
                  )}
                </div>
              </div>
            )}

            {mode === 'binary' && (
              <label className="block animate-slide-up">
                <span className="form-label">Compiled .bin file (must include OTACore.h)</span>
                <input className="input-glass p-2" type="file" accept=".bin,application/octet-stream" onChange={handleBinFileLoad} />
                {file && (
                  <p className="mt-2 text-xs text-emerald-600 flex items-center gap-1">
                    <ShieldCheck size={12} /> {file.name} ({(file.size / 1024).toFixed(1)} KB) — validated OK
                  </p>
                )}
              </label>
            )}

          </fieldset>

          <fieldset>
            <div className="flex items-center justify-between gap-3 mb-3">
              <legend className="heading-3">Pinout Wiring Table</legend>
              <button type="button" className="btn-secondary flex items-center gap-1 px-3 py-2 text-xs" onClick={() => setPinout((rows) => [...rows, emptyRow()])}>
                <Plus size={14} /> Add Row
              </button>
            </div>
            <div className="space-y-2">
              {pinout.map(([component, gpio], index) => (
                <div className="flex gap-2" key={`pin-${index}`}>
                  <input className="input-glass" value={component} onChange={(e) => updateRow(index, 0, e.target.value)} placeholder="Component pin (e.g. Sensor VCC)" aria-label={`Component pin ${index + 1}`} />
                  <input className="input-glass" value={gpio} onChange={(e) => updateRow(index, 1, e.target.value)} placeholder="Board pin (e.g. 3V3)" aria-label={`Board pin ${index + 1}`} />
                  <button type="button" className="btn-ghost shrink-0 p-2 text-red-500" onClick={() => setPinout((rows) => rows.length === 1 ? rows : rows.filter((_, rowIndex) => rowIndex !== index))} aria-label={`Remove pinout row ${index + 1}`}>
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          </fieldset>

          <button type="submit" className="btn-primary flex w-full items-center justify-center gap-2" disabled={publishing}>
            {publishing ? <LoaderCircle className="animate-spin" size={17} /> : mode === 'source' ? <Zap size={17} /> : <FileUp size={17} />}
            {publishing ? 'Publishing...' : mode === 'source' ? 'Compile & Publish Closed-Source .bin' : 'Publish Project'}
          </button>
        </form>

        {published && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200/60 bg-emerald-50/50 p-4 text-sm text-emerald-800 animate-slide-up">
            <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
            <div><p className="font-semibold">Published Successfully</p><p className="mt-1 break-all mono-sm">Binary URL: {published.binUrl}</p></div>
          </div>
        )}

        <div className="mt-10 divider pt-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="heading-1 text-xl">Published Marketplace Projects</h2>
            <button type="button" className="btn-ghost flex items-center gap-1" onClick={fetchProjects} disabled={loadingProjects}>
              <RefreshCw size={16} className={loadingProjects ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
          {loadingProjects ? (
            <div className="flex items-center justify-center py-8 text-slate-500">Loading projects...</div>
          ) : projects.length === 0 ? (
            <div className="text-center py-8 text-slate-500">No projects published yet.</div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/60">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/50 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Board</th>
                    <th className="px-4 py-3">Version</th>
                    <th className="px-4 py-3">Binary URL</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.id} className="border-t border-slate-100 hover:bg-white/30 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-800">{project.title}</td>
                      <td className="px-4 py-3"><span className="badge badge-primary">{project.board}</span></td>
                      <td className="px-4 py-3 mono-md">v{project.version}</td>
                      <td className="px-4 py-3">
                        <a href={project.binUrl} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline flex items-center gap-1 text-xs">
                          <ExternalLink size={12} /> {project.filename}
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="btn-ghost p-2 text-red-500 hover:bg-red-50/50 rounded-xl"
                          onClick={() => handleDelete(project.id)}
                          disabled={publishing}
                          aria-label={`Delete ${project.title}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}