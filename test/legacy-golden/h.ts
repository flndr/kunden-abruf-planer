import { CalculatorStore } from 'Calc';
import { TerminTyp } from 'Models/Enum/TerminTyp';
export { TerminTyp };
export type In = { rz:any, sz:any, start:string, end:string, az?: any, termine?: any[] };
export function run(i: In) {
  const c = new CalculatorStore();
  c._reststundenRZ = i.rz; c._reststundenSZ = i.sz;
  c._ersterTagAbruf = i.start; c._letzterTagAbruf = i.end;
  if (i.az) c._arbeitszeiten = { ...c._arbeitszeiten, ...i.az };
  c._termine = i.termine ?? [];
  return c;
}
const r = (x:number)=> Math.round(x*1e6)/1e6;
export function summary(c: CalculatorStore, raw=false) {
  const z = c.zusammenfassung; const f = raw ? (x:number)=>x : r;
  const zz = (o:any)=>`${f(o.stunden)}h/${f(o.tage)}d`;
  const out:any = {};
  for (const k of ['zeitGesamt','zeitFeierOderWE','zeitUrlaub','zeitZuArbeiten','zeitGearbeitet','zeitExternGeplant','zeitExternRest','zeitRemote','zeitVorOrtGeplant','zeitVorOrtRest']) out[k]=zz((z as any)[k]);
  out.abrufGesamt = zz(c.abrufZeitenGesamt); out.abgerufen = zz(c.abgerufenZeiten); out.abgerufenRest = zz(c.abgerufenRestZeiten);
  out.saldoAbruf = zz(c.saldoAbruf); out.saldoRest = zz(c.saldoReststunden);
  // stat tiles
  const sr = c.saldoReststunden, sa = c.saldoAbruf;
  const tageSZ = z.zeitVorOrtRest.tage + z.zeitVorOrtGeplant.tage;
  const tageGes = z.zeitRemote.tage + tageSZ;
  out.tile1 = sa.stunden === 0 ? 'Abruf komplett ausgeschoepft' : `Abruf nicht ausgeschoepft: ${sa.stunden} h uebrig`;
  out.tile2 = sr.stunden > 0 ? `${Math.round(sr.tage)} Rest-Tage, ${Math.round(sr.stunden)} h Bank` : 'Gesamt-Zeit ausgeschoepft';
  out.tile3 = `${(tageSZ/(tageGes/5)).toFixed(1)} Tage VorOrt/Woche, ${Math.round(100/tageGes*tageSZ)}%`;
  out.letzterRZ = z.tage.find(t=>t.istLetzterTagRZ)?.dateString; out.letzterSZ = z.tage.find(t=>t.istLetzterTagSZ)?.dateString;
  out.nDays = z.tage.length;
  return out;
}
export function days(c: CalculatorStore, from?:string, to?:string) {
  return c.zusammenfassung.tage.filter(t=>(!from||t.dateString>=from)&&(!to||t.dateString<=to)).map(t=>{
    const flag = t.istFeiertagOderWE?'F':t.istUrlaubstag?'U':t.istExternGanztaegig?'X':'-';
    return `${t.dateString} ${flag} zu=${r(t.stundenZuArbeiten)} gear=${r(t.stundenGearbeitet)} rz=${r(t.stundenRemote)} vG=${r(t.stundenVorOrtGeplant)} vR=${r(t.stundenVorOrtRest)} xG=${r(t.stundenExternGeplant)} xR=${r(t.stundenExternRest)} url=${r(t.stundenUrlaub)}${t.istLetzterTagRZ?' LRZ':''}${t.istLetzterTagSZ?' LSZ':''}`;
  }).join('\n');
}
