'use client';
import { fitTechnicalSymbol } from '../../lib/diagrams/technical-symbols';
import { useState } from 'react';
import { initialInverters } from '../../lib/diagrams/inverters';
import { automaticAC, type EngineeringPreferences } from '../../lib/diagrams/engineering';
import { Plus, Trash2, Cable, PanelTop, Network } from 'lucide-react';
import { usePanels } from '../../hooks/use-panels';
import { connectionProblem, deviceLabels, electricalNodes, electricalNotices, newString, newSystem, systemTotals, type ElectricalDesign, type ElectricalSystem, type Connection, type DeviceKind } from '../../lib/diagrams/electrical';
import { symbolNames, type SymbolKind } from '../../lib/diagrams/symbols';
import { sceneToSvg } from '../../lib/diagrams/svg';
import type { ProjectReference } from '../../lib/diagrams/types';
export function SymbolLibrary() {
    return <details className="document-details"><summary>Biblioteca de símbolos</summary><p>Geometría vectorial determinista. Un símbolo aparece en el plano solo si has definido ese equipo. No certifica cumplimiento normativo.</p><div className="electrical-symbols">{Object.entries(symbolNames).map(([kind, name]) => <div key={kind}><div aria-hidden="true" dangerouslySetInnerHTML={{ __html: sceneToSvg({ version: '2', documentId: '', profileId: '', width: 20, height: 14, elements: fitTechnicalSymbol(kind as SymbolKind, 2, 2, 16, 10), sheet: 1, total: 1, kind: 'red' }) }}/><span>{name}</span></div>)}</div></details>;
}
export default function ElectricalEditor({ value, onChange, source, preferences }: {
    preferences?: EngineeringPreferences;
    value: ElectricalDesign;
    onChange: (value: ElectricalDesign) => void;
    source: ProjectReference | null;
}) {
    const [section, setSection] = useState<'systems' | 'equipment' | 'connections'>('systems');
    const [active, setActive] = useState(value.systems[0]?.id ?? ''), [error, setError] = useState('');
    const [from, setFrom] = useState(''), [to, setTo] = useState(''), [kind, setKind] = useState<Connection['kind']>('power'), [label, setLabel] = useState('');
    const [deviceKind, setDeviceKind] = useState<DeviceKind>('panel');
    const { panels } = usePanels();
    const system = value.systems.find(s => s.id === active) ?? value.systems[0], nodes = electricalNodes(value), notices = electricalNotices(value, source);
    const ac = system ? automaticAC(system, preferences) : null;
    function updateSystem(patch: Partial<ElectricalSystem>) { if (system)
        onChange({ ...value, systems: value.systems.map(s => s.id === system.id ? { ...s, ...patch } : s) }); }
    function removeNode(id: string) { onChange({ ...value, systems: value.systems.filter(s => s.id !== id), devices: value.devices.filter(n => n.id !== id).map(n => n.measurementPointId === id ? { ...n, measurementPointId: null } : n), connections: value.connections.filter(c => c.from !== id && c.to !== id) }); }
    function addConnection() {
        const c: Connection = { id: crypto.randomUUID(), from, to, kind, label };
        const problem = connectionProblem(value, c);
        if (problem) {
            setError(problem);
            return;
        }
        if (value.connections.some(e => e.from === from && e.to === to && e.kind === kind)) {
            setError('Esta conexión ya está definida.');
            return;
        }
        if (value.systems.some(s => (kind === 'control' ? s.id === to : s.id === from) && value.connections.some(e => e.kind === kind && (kind === 'control' ? e.to === to : e.from === from)))) {
            setError('Este inversor ya tiene esa conexión. Elimina la anterior para cambiarla.');
            return;
        }
        onChange({ ...value, connections: [...value.connections, c] });
        setError('');
        setLabel('');
    }
    return <div className="electrical-editor">
        <nav className="electrical-sections" aria-label="Configuración eléctrica">{([['systems', 'Sistemas', PanelTop], ['equipment', 'Equipos', Network], ['connections', 'Conexiones', Cable]] as const).map(([key, text, Icon]) => <button key={key} aria-pressed={section === key} onClick={() => setSection(key)}><Icon size={15}/>{text}<span>{key === 'systems' ? value.systems.length : key === 'equipment' ? value.devices.length : value.connections.length}</span></button>)}</nav>
        {section === 'systems' ? <>
            <p className="drawing-help">Un sistema por inversor. Los planos físicos este/oeste no determinan los strings eléctricos.</p>
            <div className="electrical-system-tabs">{value.systems.map(s => <button key={s.id} aria-pressed={system?.id === s.id} onClick={() => setActive(s.id)}>{s.name || 'Sin nombre'}<small>{s.mode === 'red' ? 'A red' : 'Inyección cero'}{s.existingEdenorte ? ' · Existente' : ''}</small></button>)}</div>
            <button className="secondary electrical-add" disabled={value.systems.length >= 12} onClick={() => { const s = newSystem(value.systems.length + 1); if (source?.panels?.length === 1) {
            s.panelModel = source.panels[0].model;
            s.panelWatts = source.panels[0].watts;
            s.panelSource = 'Proyecto solar de origen';
        } onChange({ ...value, systems: [...value.systems, s] }); setActive(s.id); }}><Plus size={15}/> Añadir sistema</button>
            {system && <div className="electrical-system-form" key={system.id}>
                <label className="field">Nombre del sistema<input maxLength={40} value={system.name} onChange={e => updateSystem({ name: e.target.value })}/></label>
                <label className="field">Tipo de inyección<select value={system.mode} onChange={e => updateSystem({ mode: e.target.value as ElectricalSystem['mode'] })}><option value="red">Inyección a red</option><option value="zero">Inyección cero</option></select></label>
                <label className="drawing-check"><input type="checkbox" checked={system.existingEdenorte} onChange={e => updateSystem({ existingEdenorte: e.target.checked })}/>Existente registrado en EDENORTE</label>
                <label className="field">Panel de la biblioteca<select value="" onChange={e => { if (e.target.value.startsWith('source:')) {
                const p = source?.panels?.[Number(e.target.value.slice(7))];
                if (p)
                    updateSystem({ panelModel: p.model, panelWatts: p.watts, panelSource: 'Proyecto solar de origen' });
                return;
            } const p = panels.find(p => p.id === e.target.value); if (p)
                updateSystem({ panelModel: `${p.brand} ${p.model}`.slice(0, 60), panelWatts: p.watts, panelSource: p.sourceName }); }}><option value="">Seleccionar para completar datos</option>{source?.panels?.map((p, i) => <option key={i} value={`source:${i}`}>Proyecto: {p.label} / {p.model || "Panel manual"} / {p.watts} W</option>)}{panels.map(p => <option key={p.id} value={p.id}>{p.brand} {p.model} / {p.watts} W</option>)}</select></label>
                <label className="field">Modelo de panel<input maxLength={60} value={system.panelModel} onChange={e => updateSystem({ panelModel: e.target.value, panelSource: 'Entrada manual' })}/></label>
                <label className="field">Potencia de cada panel (W)<input type="number" min="1" max="2000" value={system.panelWatts ?? ''} onChange={e => updateSystem({ panelWatts: e.target.value === '' ? null : Number(e.target.value) })}/></label>
                <label className="field">Inversor de la biblioteca<select value={system.inverterSpec?.id ?? ''} onChange={e => { const inv=initialInverters.find(i=>i.id===e.target.value); if(inv) updateSystem({inverterSpec:structuredClone(inv),inverterModel:`${inv.brand} ${inv.model}`.slice(0,60),inverterKW:inv.nominalPowerW/1000,outputMode:'auto'}); }}><option value="">Seleccionar inversor</option>{initialInverters.map(i=><option key={i.id} value={i.id}>{i.model} / {i.nominalPowerW/1000} kW / {i.variant}</option>)}</select></label>
                {system.inverterSpec && <p className="drawing-help"><a href={`${system.inverterSpec.source.url}#page=${system.inverterSpec.source.page}`} target="_blank" rel="noreferrer">Ver ficha del fabricante</a> · {system.inverterSpec.trackers.length} MPPT. La salida AC se completa abajo.</p>}
                <details className="document-details"><summary>Inversor fuera de biblioteca</summary><p className="drawing-help">Usa la entrada manual para un equipo sin ficha registrada.</p><label className="field">Modelo de inversor<input maxLength={60} value={system.inverterModel} placeholder="Introduce el modelo real" onChange={e => updateSystem({ inverterModel: e.target.value, inverterSpec:undefined, outputMode:'manual' })}/></label>
                <label className="field">Potencia del inversor (kW AC)<input type="number" min="0.01" step="0.01" max="10000" value={system.inverterKW ?? ''} onChange={e => updateSystem({ inverterKW: e.target.value === '' ? null : Number(e.target.value), inverterSpec:undefined, outputMode:'manual' })}/></label></details>
                {ac && <section className="electrical-ac" aria-label="Salida AC"><div className="electrical-ac-heading"><h3>Salida AC</h3><span>{ac.mode==='auto'?'Automática':'Manual'}</span></div><p className="drawing-help">Datos de la ficha del inversor y de la configuración general adoptada en este documento.</p><dl className="electrical-ac-values">{([['voltage','Voltaje AC'],['phases','Fases'],['acBreaker','Interruptor propuesto'],['acConductor','Conductor propuesto']] as const).map(([k,label])=><div key={k}><dt>{label}</dt><dd>{ac[k] || 'Pendiente'}</dd></div>)}</dl>{ac.mode==='auto' && <><a className="text-button" href="/diagramas/configuracion">Cambiar criterios en Configuración</a><details className="document-details"><summary>Cómo se calcula</summary>{ac.currentA!==null && <p>Corriente de ficha: {ac.currentA} A. Base al 125 %: {ac.requiredA?.toFixed(2)} A.</p>}<ul>{ac.assumptions.map(t=><li key={t}>{t}</li>)}</ul><p>CEN dominicano 2025: 705.60, 240.6, 310.15 y 110.14. Propuesta preliminar; requiere revisión técnica.</p></details></>}{ac.issues.length>0 && <ul className="drawing-help">{ac.issues.map(t=><li key={t}>{t}</li>)}</ul>}<label className="drawing-check"><input type="checkbox" checked={ac.mode==='manual'} onChange={e=>updateSystem(e.target.checked?{outputMode:'manual',voltage:ac.voltage,phases:ac.phases,acBreaker:ac.acBreaker,acConductor:ac.acConductor}:{outputMode:'auto'})}/>Modificar manualmente esta salida</label>{ac.mode==='manual' && <div>{([['voltage','Voltaje AC'],['phases','Fases'],['acBreaker','Interruptor AC'],['acConductor','Conductor AC']] as const).map(([k,label])=><label className="field" key={k}>{label}<input maxLength={k==='voltage'||k==='phases'?20:38} value={system[k]} onChange={e=>updateSystem({[k]:e.target.value})}/></label>)}<label className="field">Motivo de la modificación<input maxLength={200} value={system.manualReason ?? ''} onChange={e=>updateSystem({manualReason:e.target.value})}/></label><p className="drawing-help">Volver a automático recupera el cálculo de la ficha y la configuración.</p></div>}</section>}

                <div className="electrical-total"><span>Configuración DC</span><b>{systemTotals(system).modules} módulos / {systemTotals(system).powerKW?.toFixed(3) ?? '—'} kWp</b></div>
                <h3>Strings y entradas MPPT</h3>
                {!system.strings.length && <p className="drawing-help">Añade los strings reales. Ninguna conexión se presupone.</p>}
                {system.strings.map((b, i) => {
                    const change = (patch: Partial<typeof b>) => updateSystem({ strings: system.strings.map(s => s.id === b.id ? { ...s, ...patch } : s) });
                    return <fieldset className="electrical-string" key={b.id}><legend>{b.name || `String ${i + 1}`}</legend><label className="field">Etiqueta<input maxLength={24} value={b.name} onChange={e => change({ name: e.target.value })}/></label><div className="drawing-two-fields"><label className="field">Módulos en serie<input type="number" min="1" max="1000" value={b.modules ?? ''} onChange={e => change({ modules: e.target.value === '' ? null : Number(e.target.value) })}/></label><label className="field">Strings iguales en paralelo<input type="number" min="1" max="50" value={b.parallel} onChange={e => change({ parallel: Number(e.target.value) })}/></label></div><label className="field">Entrada MPPT<input maxLength={16} value={b.mppt} placeholder="Ej.: 1" onChange={e => change({ mppt: e.target.value })}/></label><label className="drawing-check"><input type="checkbox" checked={b.connected} onChange={e => change({ connected: e.target.checked })}/>Conectar este grupo a la entrada MPPT indicada</label><details><summary>Conductores y protecciones manuales</summary><p className="drawing-help">Completa solo equipos presentes. No se calculan calibres ni capacidades en esta fase.</p>{([['conductor', 'Conductor DC'], ['fuse', 'Fusible DC'], ['isolator', 'Seccionador DC']] as const).map(([k, label]) => <label className="field" key={k}>{label}<input maxLength={k === 'conductor' ? 38 : 30} value={b[k]} onChange={e => change({ [k]: e.target.value })}/></label>)}</details><button className="text-button electrical-remove" onClick={() => updateSystem({ strings: system.strings.filter(s => s.id !== b.id) })}><Trash2 size={13}/> Quitar string</button></fieldset>;
                })}
                <button className="secondary electrical-add" disabled={system.strings.length >= 12} onClick={() => updateSystem({ strings: [...system.strings, newString(system.strings.length + 1)] })}><Plus size={15}/> Añadir string</button>

                <details className="document-details"><summary>Quitar este sistema</summary><p>Se quitarán sus strings y las conexiones que lo mencionan.</p><button className="secondary" onClick={() => removeNode(system.id)}>Quitar sistema y conexiones</button></details>
            </div>}
        </> : section === 'equipment' ? <>
            <p className="drawing-help">Registra cada equipo físico una sola vez. Si lo usan varios sistemas, conéctalos al mismo equipo. Los equipos AC se integran en la hoja del sistema; el resto utiliza detalles con referencias.</p>
            <label className="field">Equipo que vas a añadir<select value={deviceKind} onChange={e => setDeviceKind(e.target.value as DeviceKind)}>{Object.entries(deviceLabels).map(([k, label]) => <option value={k} key={k}>{label}</option>)}</select></label>
            <button className="secondary electrical-add" disabled={value.devices.length >= 16} onClick={() => onChange({ ...value, devices: [...value.devices, { id: crypto.randomUUID(), kind: deviceKind, label: deviceLabels[deviceKind], mode: system?.mode ?? 'red', specification: '' }] })}><Plus size={15}/> Añadir equipo</button>
            {value.devices.map(n => <fieldset className="electrical-string" key={n.id}><legend>{deviceLabels[n.kind]}</legend><label className="field">Identificador<input maxLength={40} value={n.label} onChange={e => onChange({ ...value, devices: value.devices.map(d => d.id === n.id ? { ...d, label: e.target.value } : d) })}/></label><label className="field">Hoja donde se representa<select value={n.mode} onChange={e => onChange({ ...value, devices: value.devices.map(d => d.id === n.id ? { ...d, mode: e.target.value as typeof n.mode } : d) })}><option value="red">Inyección a red</option><option value="zero">Inyección cero</option></select></label>{n.kind === 'ct' && <label className="field">Punto donde mide el CT<select value={n.measurementPointId ?? ''} onChange={e => onChange({ ...value, devices: value.devices.map(d => d.id === n.id ? { ...d, measurementPointId: e.target.value || null } : d) })}><option value="">Pendiente de definir</option>{nodes.filter(d => !['ct', 'controller', 'earth'].includes(d.kind)).map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></label>}<label className="field">Especificación manual<input maxLength={60} value={n.specification} placeholder="Solo datos confirmados" onChange={e => onChange({ ...value, devices: value.devices.map(d => d.id === n.id ? { ...d, specification: e.target.value } : d) })}/></label><button className="text-button electrical-remove" onClick={() => removeNode(n.id)}><Trash2 size={13}/> Quitar equipo y conexiones</button></fieldset>)}
        </> : <>
            <p className="drawing-help">Cada conexión que añades es una decisión explícita. Potencia, control y puesta a tierra se identifican por separado.</p>
            <label className="field">Tipo de conexión<select value={kind} onChange={e => { setKind(e.target.value as Connection['kind']); setError(''); }}><option value="power">Circuito de potencia AC</option><option value="control">Medición / control</option><option value="earth">Puesta a tierra</option></select></label>
            <label className="field">Desde<select value={from} onChange={e => setFrom(e.target.value)}><option value="">Seleccionar origen</option>{nodes.map(n => <option key={n.id} value={n.id}>{n.label || 'Sin nombre'} / {n.mode === 'red' ? 'Red' : 'Cero'}</option>)}</select></label>
            <label className="field">Hasta<select value={to} onChange={e => setTo(e.target.value)}><option value="">Seleccionar destino</option>{nodes.filter(n => n.id !== from).map(n => <option key={n.id} value={n.id}>{n.label || 'Sin nombre'} / {n.mode === 'red' ? 'Red' : 'Cero'}</option>)}</select></label>
            <label className="field">Etiqueta / conductor manual<input value={label} maxLength={38} onChange={e => setLabel(e.target.value)}/></label>
            <button className="secondary electrical-add" disabled={!from || !to || value.connections.length >= 48} onClick={addConnection}><Plus size={15}/> Confirmar conexión</button>
            {error && <p className="drawing-error" role="alert">{error}</p>}
            <div className="electrical-connections">{value.connections.map(c => <div key={c.id}><small>{c.kind === 'power' ? 'Potencia AC' : c.kind === 'control' ? 'Medición / control' : 'Tierra'}</small><b>{nodes.find(n => n.id === c.from)?.label} → {nodes.find(n => n.id === c.to)?.label}</b>{c.label && <span>{c.label}</span>}<button className="text-button" aria-label={`Quitar conexión de ${nodes.find(n => n.id === c.from)?.label} a ${nodes.find(n => n.id === c.to)?.label}`} onClick={() => onChange({ ...value, connections: value.connections.filter(e => e.id !== c.id) })}>Quitar conexión</button></div>)}</div>
        </>}
        <details className="document-details"><summary>Datos pendientes ({notices.length})</summary>{notices.length ? <ul className="electrical-notices">{notices.map(n => <li key={n}>{n}</li>)}</ul> : <p>No hay pendientes de captura. La revisión eléctrica sigue siendo necesaria.</p>}</details>
        <SymbolLibrary />
    </div>;
}
