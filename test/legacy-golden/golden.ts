import { run, days, TerminTyp as T, type In } from './h';
import { startOfMonth, endOfMonth } from 'date-fns';
import { stringToDate, dateToString } from 'Util/date';
const f2 = (x:number)=> x.toFixed(2);
function show(name:string, i:In, dayRange?:[string,string]) {
  const c = run(i); const z = c.zusammenfassung;
  const zz = (o:any)=>`${f2(o.stunden)}h/${f2(o.tage)}d`;
  console.log(`=== ${name}`);
  console.log(`Abruf: gesamt ${zz(c.abrufZeitenGesamt)} | -VorOrtGeplant ${zz(z.zeitVorOrtGeplant)} | =Rest ${zz(c.abgerufenRestZeiten)} | -Remote ${zz(z.zeitRemote)} | -VorOrtRest ${zz(z.zeitVorOrtRest)} | =Reststunden ${zz(c.saldoAbruf)}`);
  console.log(`Rest: gesamt ${zz(z.zeitGesamt)} | -FeierWE ${zz(z.zeitFeierOderWE)} | -Urlaub ${zz(z.zeitUrlaub)} | =ZuArbeiten ${zz(z.zeitZuArbeiten)} | -abgerufen ${zz(c.abgerufenZeiten)} | -ExternGeplant ${zz(z.zeitExternGeplant)} | =Saldo ${zz(c.saldoReststunden)}`);
  console.log(`hidden: gearbeitet ${zz(z.zeitGearbeitet)} externRest ${zz(z.zeitExternRest)}`);
  const sa=c.saldoAbruf, sr=c.saldoReststunden;
  const tageSZ = z.zeitVorOrtRest.tage + z.zeitVorOrtGeplant.tage, tageGes = z.zeitRemote.tage + tageSZ;
  console.log(`tile1: ${sa.stunden===0?'ausgeschoepft':'NICHT ausgeschoepft, '+sa.stunden+' h'} | tile2: ${sr.stunden>0?`${Math.round(sr.tage)} Rest-Tage / ${Math.round(sr.stunden)} h`:'Gesamt-Zeit ausgeschoepft'} | tile3: ${(tageSZ/(tageGes/5)).toFixed(1)} Tage/Woche, ${Math.round(100/tageGes*tageSZ)}%`);
  console.log(`istLetzterTagRZ=${z.tage.find(t=>t.istLetzterTagRZ)?.dateString} istLetzterTagSZ=${z.tage.find(t=>t.istLetzterTagSZ)?.dateString} days=${z.tage.length}`);
  const cal = c.monate.map(m=>{ const s=stringToDate(m), a=startOfMonth(s), b=endOfMonth(s); let h=0,n=0; z.tage.forEach(t=>{ const d=stringToDate(t.dateString); if(a<=d&&d<=b&&!t.istFeiertagOderWE){h+=t.stundenZuArbeiten;n++;} }); return `${m.slice(0,7)}:${f2(h)}h/${n}d`; });
  console.log('calendar headers: '+cal.join(' '));
  if (dayRange) console.log(days(c, dayRange[0], dayRange[1]));
}
show('G1 defaults', { rz:580, sz:300, start:'2022-05-01', end:'2022-10-31' }, ['2022-08-11','2022-08-16']);
show('G2 mixed termine', { rz:300, sz:120, start:'2022-06-01', end:'2022-09-30', termine:[
  {typ:T.VORORT, dateStringStart:'2022-06-08', repeat:true},
  {typ:T.EXTERN, dateStringStart:'2022-06-13', stunden:2, repeat:true},
  {typ:T.EXTERN, dateStringStart:'2022-07-05'},
  {typ:T.URLAUB, dateStringStart:'2022-08-01', dateStringEnde:'2022-08-12'},
]}, ['2022-06-01','2022-06-08']);
show('G3 uneven week, year crossing, EXTERN on RZ-transition day', { rz:60, sz:40, start:'2022-12-19', end:'2023-01-13',
  az:{Monday:9,Tuesday:9,Wednesday:9,Thursday:9,Friday:4}, termine:[
  {typ:T.EXTERN, dateStringStart:'2022-12-29', stunden:3},
  {typ:T.VORORT, dateStringStart:'2023-01-10'},
  {typ:T.URLAUB, dateStringStart:'2022-12-30'},
]}, ['2022-12-27','2023-01-03']);
show('G4 VORORT > SZ, Aug15-Sunday, EXTERN>day', { rz:100, sz:8, start:'2027-08-02', end:'2027-08-31', termine:[
  {typ:T.VORORT, dateStringStart:'2027-08-04'},
  {typ:T.VORORT, dateStringStart:'2027-08-05'},
  {typ:T.EXTERN, dateStringStart:'2027-08-10', stunden:10},
]}, ['2027-08-02','2027-08-05']);
show('G5 float residue 38.5h', { rz:125, sz:150, start:'2022-05-02', end:'2022-10-31', az:{Monday:7.7,Tuesday:7.7,Wednesday:7.7,Thursday:7.7,Friday:7.7} });
