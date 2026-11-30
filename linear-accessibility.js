'use strict';
const byId=id=>document.getElementById(id);
const baseline={id:'baseline',name:'Original manuscript baseline',results:[
['FG1 · 4D','Period','Held-out A','R²',0.960,'Manuscript Experiment A results · Ridge'],['FG1 · 4D','Amplitude','Held-out A','R²',0.955,'Manuscript Experiment A results · Ridge'],['AE7 · 4D','Period','Held-out A','R²',0.700,'Manuscript Experiment A results · Ridge, five-seed mean'],['AE7 · 4D','Amplitude','Held-out A','R²',0.379,'Manuscript Experiment A results · Ridge, five-seed mean'],['AE8 · 8D','Period','Held-out A','R²',0.791,'Manuscript Experiment A results · Ridge, five-seed mean'],['AE8 · 8D','Amplitude','Held-out A','R²',0.857,'Manuscript Experiment A results · Ridge, five-seed mean'],
['FG2 · 8D','Damping ratio','Development-validation B','R²',0.505,'Manuscript original retention · Ridge'],['AE8 · 8D','Damping ratio','Development-validation B','R²',0.262,'Manuscript Experiment B results · Ridge, five-seed mean']
],audit:[]};
const draft=(name,mode='local')=>({id:(globalThis.crypto?.randomUUID?.() ?? ('fg-'+Date.now()+'-'+Math.random().toString(36).slice(2))),name,mode,hz:50,seconds:10,left:mode==='padded'?5:0,right:mode==='padded'?5:0,cycles:'Complete only',edges:'Require full bounds',missing:'Training median + report missingness',target:'Mean generating amplitude at true peaks inside the nominal interval.',period:'Specify whether both generating peaks must lie inside the nominal interval or whether the preceding peak may lie outside.',smoothing:'Centered rolling median then mean. Specify each span in samples and seconds, minimum periods and edge behavior before evaluation.',split:'Split by recording before slicing. Reuse IDs, targets and split assignments for both methods.',ae:'Retrain within this condition. Match bottleneck dimension to FeatureGraph and fit preprocessing using training recordings only.',checks:['Identical raw sample indices and masks for both methods','Measurement support fits permitted context','Targets and evaluation IDs match','Training-only preprocessing and disjoint recording splits','Report missingness and evaluate paired coverage'],results:[],audit:[],notes:{}});
const key='fg-context-workspace-v1';
let workspace;
try{workspace=JSON.parse(localStorage.getItem(key));}catch{}
workspace??={experiments:[draft('Window-local extraction'),draft('Shared padded context','padded')],baselineAudit:[]};
let active=workspace.experiments[0]?.id??'baseline', page='Experiment design';
const views=['Experiment design','Python snippets','Results','Window audit','Assumptions','Verified findings','Hypotheses','Limitations','Next actions'];
const current=()=>active==='baseline'?baseline:workspace.experiments.find(e=>e.id===active);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=(msg,error=false)=>{byId('status').textContent=msg;byId('status').className=error?'error':'subtle'};
function save(msg='Saved in this browser.'){try{localStorage.setItem(key,JSON.stringify(workspace));status(msg)}catch{status('Browser storage is unavailable or full. Export the workspace to retain these edits.',true)}}
const table=(heads,rows,empty)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+heads.length+'">'+esc(empty)+'</td></tr>')+'</tbody></table></div>';
const textField=(label,key,value,multi=false)=>'<label>'+label+(multi?'<textarea name="'+key+'">'+esc(value)+'</textarea>':'<input name="'+key+'" value="'+esc(value)+'" required>')+'</label>';
const num=(label,key,v,min)=>'<label>'+label+'<input name="'+key+'" type="number" min="'+min+'" step="any" required value="'+esc(v)+'"></label>';
const select=(label,key,v,choices)=>'<label>'+label+'<select name="'+key+'">'+choices.map(([id,title])=>'<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(title)+'</option>').join('')+'</select></label>';
const same=arr=>arr.map(a=>[a,a]);
const panel=(title,body)=>'<section class="panel"><h2>'+title+'</h2>'+body+'</section>';
function design(e){
if(e===baseline)return panel('Original manuscript baseline','<p><span class="badge">Read-only protocol</span></p><div class="interval"><span>5 s context</span><span>10 s evaluation</span><span>5 s context</span></div>'+table(['Setting','Manuscript specification'],[['Sampling','50 Hz · 1,000 samples over 20 s'],['FeatureGraph','Centered 50-sample median followed by centered 50-sample mean. Cycle peaks select the central interval. Amplitude uses the raw waveform.'],['Retention','Original policy keeps complete cycles with defined peak-to-peak period. Revised Experiment B retention is a separate protocol.'],['Autoencoder','Raw or smoothed waveform or corresponding magnitude spectrum over the 20-second interval. Four- or eight-dimensional bottleneck.'],['Targets','A · generating amplitude at central true peaks and true peak-to-peak period assigned to the later peak. B · generating damping ratio and natural frequency.'],['Missing data','Training-set medians for constructed measurements. Training statistics for standardization.']], ''));
return panel('Experiment design','<form id="design"><div class="grid">'+textField('Experiment name','name',e.name)+select('Observation mode','mode',e.mode,[['local','Window-local extraction'],['padded','Shared padded context']])+num('Sampling resolution (Hz)','hz',e.hz,0.001)+num('Nominal duration (s)','seconds',e.seconds,0.001)+num('Left context (s)','left',e.left,0)+num('Right context (s)','right',e.right,0)+select('Incomplete cycles','cycles',e.cycles,same(['Complete only','Retain independently valid measurements','Record as missing']))+select('Recording edges','edges',e.edges,same(['Require full bounds','Clip both methods identically','Pad both methods with an identical mask']))+select('Missing measurements','missing',e.missing,same(['Training median + report missingness','Matched complete cases','Training median + missingness indicators']))+textField('Target definition','target',e.target,true)+textField('Period target boundary rule','period',e.period,true)+textField('Smoothing and extraction support','smoothing',e.smoothing,true)+textField('Split and paired evaluation','split',e.split,true)+textField('Autoencoder input and training','ae',e.ae,true)+'<div class="wide">'+textField('Validation checks (one per line)','checks',e.checks.join('\n'),true)+'</div></div><p class="actions"><button class="button primary">Save design</button></p></form>');
}
const auditKeys=['window_id','measurement_id','measurement','nominal_start','nominal_stop','support_start','support_stop'];
const auditHeader=auditKeys.join(',');
function auditSummary(rows){
const grouped=new Map();
for(const r of rows){const g=grouped.get(r.measurement)??[0,0,0,0,0];g[0]++;if(r.support_start==null){g[2]++;}else{const l=r.support_start<r.nominal_start, h=r.support_stop>r.nominal_stop;g[1]+=Number(l||h);g[3]+=Number(l);g[4]+=Number(h)}grouped.set(r.measurement,g)}
return [...grouped].sort(([a],[b])=>a.localeCompare(b)).map(([name,[total,out,unknown,left,right]])=>[name,total-unknown,out,unknown,left,right,total>unknown?(100*out/(total-unknown)).toFixed(1)+'%':'—']);
}
const auditRows=e=>e===baseline?workspace.baselineAudit:e.audit;
function audit(e){const rows=auditRows(e);const w=new Set(rows.map(r=>r.window_id));const known=new Set(rows.filter(r=>r.support_start!=null).map(r=>r.window_id));const outside=new Set(rows.filter(r=>r.support_start!=null&&(r.support_start<r.nominal_start||r.support_stop>r.nominal_stop)).map(r=>r.window_id));return panel('Measurement support audit','<p>Use one row per window and measurement occurrence. Use recording-global integer indices and half-open intervals [start, stop). Include upstream dependencies in support, such as the previous peak and the raw samples used by smoothing. Leave both support bounds empty for unknown support.</p><p><code>'+auditHeader+'</code></p><form id="auditForm"><label>Measurement CSV<input name="csv" type="file" accept=".csv,text/csv" required></label><p><button class="button primary">Import and merge</button></p></form><p class="subtle">Import updates matching window and measurement IDs. Rates use rows with known support. Left and right counts can overlap.</p><p>'+w.size+' windows imported · '+known.size+' with known support · '+outside.size+' with an observed extension</p>'+table(['Measurement','Auditable','Outside','Unknown','Left','Right','Outside rate'],auditSummary(rows),'Awaiting measurement provenance. No rate is available.')+(rows.length?'<p><button class="button" id="auditExport">Export audit rows</button></p>':''));}
function results(e){return panel('Results','<p class="subtle">'+(e===baseline?'Selected historical Experiment A and original Experiment B Ridge results. Source: November 2026 FeatureGraph manuscript draft, Experiments A and B.':'Record observed results with the split, metric and evidence needed to trace the run.')+'</p>'+table(['Method','Target','Split','Metric','Value','Evidence'],e.results,'No results recorded for this design.')+(e===baseline?'':'<form id="resultForm"><div class="grid">'+['Method','Target','Split','Metric','Evidence'].map(l=>textField(l,l,'')).join('')+'<label>Value<input name="Value" type="number" step="any" required></label></div><p><button class="button primary">Add result</button></p></form>'));}
const sections={
'Assumptions':['Equivalent observation means identical permitted raw sample indices and masks. For shared padding, FeatureGraph may compute nominal-window outputs from the shared context while the AE encodes that same context.','Keep the target policy fixed across context comparisons. If changing the target boundary convention, treat it as a separate condition.'],
'Verified findings':['The manuscript reports held-out Experiment A Ridge R² of 0.960 for period and 0.955 for amplitude using FG1. The best listed AE Ridge values are 0.791 and 0.857 using AE8.','Under the revised Experiment B retention policy the manuscript reports development-validation damping R² of 0.797 for FeatureGraph and 0.822 for bycycle, both 8D.','The manuscript establishes central-peak assignment and nominal context sizes. Measurement extension frequency remains unmeasured in this workspace.'],
'Hypotheses':['Window-local extraction may reduce complete-cycle availability near boundaries.','Shared padding may change the score gap by changing cycle availability and the waveform available to the autoencoder.','The previous-peak dependency may affect period coverage more than within-cycle amplitude coverage.'],
'Limitations':['Identical raw support leaves differences in inductive bias and training objective.','Experiment A compares generating targets with related analytical measurements. Experiment B tests system parameters that the representation does not directly measure.','A support envelope records the earliest and latest dependency. It does not measure how much each sample influences the output.'],
'Next actions':['Export measurement provenance for the original configuration and import it into the baseline audit.','Freeze paired IDs, target rules and preprocessing for each condition.','Record missingness before imputation and compare matched evaluation coverage.','Enter observed results and link each entry to its evidence.']};
function notes(e){return panel(page,'<ul>'+sections[page].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+ (e===baseline?'':'<form id="notesForm">'+textField(page==='Verified findings'?'Additional findings with source and split':'Experiment notes','note',e.notes[page],true)+'<p><button class="button primary">Save notes</button></p></form>'));}
const pythonAudit=`import csv
import sys
from collections import defaultdict

def summarize(path):
    counts = defaultdict(lambda: dict(known=0, outside=0, unknown=0))
    seen = set()
    with open(path, newline="", encoding="utf-8-sig") as stream:
        for row in csv.DictReader(stream):
            key = (row["window_id"], row["measurement_id"])
            if key in seen:
                raise ValueError(f"Duplicate measurement: {key}")
            seen.add(key)
            group = counts[row["measurement"]]
            start, stop = int(row["nominal_start"]), int(row["nominal_stop"])
            low, high = row["support_start"].strip(), row["support_stop"].strip()
            if start < 0 or start >= stop or bool(low) != bool(high):
                raise ValueError(f"Invalid bounds: {key}")
            if not low:
                group["unknown"] += 1
                continue
            low, high = int(low), int(high)
            if low < 0 or low >= high:
                raise ValueError(f"Invalid support: {key}")
            group["known"] += 1
            group["outside"] += low < start or high > stop
    for name, group in sorted(counts.items()):
        rate = group["outside"] / group["known"] if group["known"] else None
        print(name, group, "outside_rate", rate)

if __name__ == "__main__":
    summarize(sys.argv[1])`;
function pythonInputs(e){
const spec=e===baseline?{hz:50,seconds:10,left:5,right:5,edges:'Require full bounds'}:{...e,left:e.mode==='local'?0:e.left,right:e.mode==='local'?0:e.right};
return `from math import isclose

FS = ${spec.hz}
NOMINAL_S = ${spec.seconds}
LEFT_S = ${spec.left}
RIGHT_S = ${spec.right}
EDGE_POLICY = ${JSON.stringify(spec.edges)}

def samples(seconds):
    value = seconds * FS
    if not isclose(value, round(value), rel_tol=0, abs_tol=1e-8):
        raise ValueError("Duration must resolve to whole samples")
    return round(value)

def shared_observation(signal, nominal_start):
    """Return identical input samples, validity mask, and global indices."""
    nominal_stop = nominal_start + samples(NOMINAL_S)
    if not 0 <= nominal_start < nominal_stop <= len(signal):
        raise ValueError("Nominal bounds outside recording")
    start = nominal_start - samples(LEFT_S)
    stop = nominal_stop + samples(RIGHT_S)
    if EDGE_POLICY == "Require full bounds" and (start < 0 or stop > len(signal)):
        raise ValueError("Insufficient shared context")
    if EDGE_POLICY == "Clip both methods identically":
        start, stop = max(0, start), min(len(signal), stop)
    indices = list(range(start, stop))
    valid = [0 <= i < len(signal) for i in indices]
    observed = [signal[i] if keep else None for i, keep in zip(indices, valid)]
    return observed, valid, indices, (nominal_start, nominal_stop)

# Call once per paired example and pass the same observation to both adapters.
# For masked padding, specify both adapters' handling of masked values.
# For clipping, define batching for variable-length inputs before AE training.
# Apply the saved target and extraction rules in the experiment adapters.`;
}
function snippets(e){return panel('Paired observation slicing','<p>Python standard library. Use the returned indices and mask in both adapters. The adapters implement the saved extraction, target and model rules.</p><button class="button" id="inputPy">Download Python</button><pre>'+esc(pythonInputs(e))+'</pre>')+panel('Audit measurement support','<p>Run locally with <code>python audit_support.py provenance.csv</code>. Use the CSV columns shown in Window audit.</p><button class="button" id="auditPy">Download Python</button><pre>'+esc(pythonAudit)+'</pre>');}
function download(name,value,type){const url=URL.createObjectURL(new Blob([value],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function parseCsv(input){
const parsed=[];let row=[],field='',quoted=false,closed=false;
const source=input.replace(/^\uFEFF/,'');
for(let i=0;i<source.length;i++){
 const c=source[i];
 if(quoted){if(c==='"'&&source[i+1]==='"'){field+='"';i++;}else if(c==='"'){quoted=false;closed=true;}else{field+=c;}continue}
 if(c==='"'&&!field&&!closed){quoted=true;continue}
 if(c===','||c==='\n'||c==='\r'){row.push(field.trim());field='';closed=false;if(c!==','){parsed.push(row);row=[];if(c==='\r'&&source[i+1]==='\n')i++;}continue}
 if(closed||c==='"')throw Error('Invalid CSV quoting.');
 field+=c;
}
if(quoted)throw Error('Unclosed CSV quote.');
if(row.length||field||closed){row.push(field.trim());parsed.push(row)}
const lines=parsed.filter(r=>r.some(Boolean));
const header=lines.shift();
if(!header||header.join(',')!==auditHeader)throw Error('Use the seven CSV columns shown above, in order.');
const rows=lines.map((r,i)=>{
 const bounds=r.slice(3).map(x=>x===''?null:/^\d+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):NaN);
 const [a,b,c,d]=bounds;
 if(r.length!==7||!r.slice(0,3).every(Boolean)||bounds.some(Number.isNaN)||a===null||b===null||b<=a||(c===null)!==(d===null)||(c!==null&&d<=c))throw Error('Invalid identifiers or bounds in data row '+(i+1)+'.');
 return Object.fromEntries(auditKeys.map((k,j)=>[k,j<3?r[j]:bounds[j-3]]));
});
if(!rows.length)throw Error('The CSV has no measurement rows.');
return rows;
}
function render(){
const e=current();
byId('experiment').replaceChildren(...[baseline,...workspace.experiments].map(x=>new Option(x.name,x.id,false,x.id===active)));
byId('nav').innerHTML=views.map(v=>'<button class="button" aria-current="'+(v===page)+'">'+v+'</button>').join('');
byId('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{page=b.textContent;render();[...byId('nav').children].find(n=>n.textContent===page)?.focus()});
const renderers={'Experiment design':design,'Python snippets':snippets,Results:results,'Window audit':audit};
byId('view').innerHTML=(renderers[page]??notes)(e);
const on=(id,event,fn)=>{const el=byId(id);if(el)el[event]=fn};
on('design','onsubmit',ev=>{ev.preventDefault();const data=Object.fromEntries(new FormData(ev.target));data.name=data.name.trim();if(!data.name)return status('Enter an experiment name.',true);
for(const k of ['hz','seconds','left','right'])data[k]=Number(data[k]);
if(data.mode==='local')data.left=data.right=0;
if(['seconds','left','right'].some(k=>{const n=data[k]*data.hz;return !Number.isSafeInteger(Math.round(n))||Math.abs(n-Math.round(n))>1e-8||(k==='seconds'&&Math.round(n)<1)}))return status('Durations must resolve to whole samples, with at least one nominal sample.',true);
data.checks=data.checks.split('\n').map(s=>s.trim()).filter(Boolean);Object.assign(e,data);save();render()});
on('resultForm','onsubmit',ev=>{ev.preventDefault();const d=new FormData(ev.target);const fields=['Method','Target','Split','Metric','Value','Evidence'].map(k=>d.get(k).trim());if(fields.some(x=>!x))return status('Fill in all result fields and provide evidence.',true);e.results.push(fields);save();render()});
on('notesForm','onsubmit',ev=>{ev.preventDefault();e.notes[page]=new FormData(ev.target).get('note');save()});
on('auditForm','onsubmit',async ev=>{ev.preventDefault();try{
const rows=parseCsv(await new FormData(ev.target).get('csv').text());const id=r=>JSON.stringify([r.window_id,r.measurement_id]);
if(new Set(rows.map(id)).size!==rows.length)throw Error('Duplicate window and measurement IDs in CSV.');
const merged=[...new Map([...auditRows(e),...rows].map(r=>[id(r),r])).values()];
const windows=new Map();for(const r of merged){const bounds=JSON.stringify([r.nominal_start,r.nominal_stop]);if(windows.has(r.window_id)&&windows.get(r.window_id)!==bounds)throw Error('Conflicting nominal bounds for '+r.window_id+'.');windows.set(r.window_id,bounds)}
if(e===baseline)workspace.baselineAudit=merged;else e.audit=merged;save('Imported '+rows.length+' audit rows.');render();
}catch(err){status(err.message,true)}});
on('auditExport','onclick',()=>download('measurement-support.csv',auditHeader+'\n'+auditRows(e).map(r=>auditKeys.map(k=>'"'+String(r[k]??'').replaceAll('"','""')+'"').join(',')).join('\n'),'text/csv'));
on('inputPy','onclick',()=>download('shared_observation.py',pythonInputs(e),'text/x-python'));
on('auditPy','onclick',()=>download('audit_support.py',pythonAudit,'text/x-python'));
}
byId('experiment').onchange=ev=>{active=ev.target.value;render()};
byId('new').onclick=()=>{const e=draft('Untitled experiment');workspace.experiments.push(e);active=e.id;page='Experiment design';save();render();byId('design').elements.name.select()};
byId('export').onclick=()=>download('featuregraph-workspace.json',JSON.stringify(workspace,null,2),'application/json');
byId('restore').onclick=()=>byId('backup').click();
function validAudit(rows){if(!Array.isArray(rows))return false;if(!rows.length)return true;try{const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';const parsed=parseCsv(auditHeader+'\n'+rows.map(r=>auditKeys.map(k=>quote(r[k])).join(',')).join('\n'));return JSON.stringify(parsed)===JSON.stringify(rows)}catch{return false}}
byId('backup').onchange=async ev=>{const file=ev.target.files[0];if(!file)return;try{
const data=JSON.parse(await file.text());
const fields=['name','mode','cycles','edges','missing','target','period','smoothing','split','ae'];
if(!Array.isArray(data.experiments)||!validAudit(data.baselineAudit)||data.experiments.some(e=>!e||typeof e.id!=='string'||e.id==='baseline'||fields.some(k=>typeof e[k]!=='string')||!['local','padded'].includes(e.mode)||['hz','seconds','left','right'].some(k=>!Number.isFinite(e[k])||e[k]<0)||e.hz<=0||e.seconds<=0||!Array.isArray(e.checks)||!e.checks.every(x=>typeof x==='string')||!Array.isArray(e.results)||!e.results.every(r=>Array.isArray(r)&&r.length===6&&r.every(x=>typeof x==='string'))||!validAudit(e.audit)||!e.notes||typeof e.notes!=='object')||new Set(data.experiments.map(e=>e.id)).size!==data.experiments.length)throw Error('Choose a valid workspace export.');
if(!confirm('Replace the experiments and audit records in this browser with this backup?'))return;
workspace=data;active=data.experiments[0]?.id??'baseline';save('Workspace restored.');render();
}catch(err){status(err.message,true)}finally{ev.target.value=''}};
render();
