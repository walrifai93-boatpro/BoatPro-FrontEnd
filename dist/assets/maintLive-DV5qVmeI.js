import{c as i,r,aB as p,b0 as d}from"./index-SCTzxCHm.js";/**
 * @license lucide-react v0.453.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=i("Stethoscope",[["path",{d:"M11 2v2",key:"1539x4"}],["path",{d:"M5 2v2",key:"1yf1q8"}],["path",{d:"M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1",key:"rb5t3r"}],["path",{d:"M8 15a6 6 0 0 0 12 0v-3",key:"x18d4x"}],["circle",{cx:"20",cy:"10",r:"2",key:"ts1r5v"}]]),f=["maint:request:new","maint:request:updated","maint:workorder:updated","maint:invoice:updated"];function m(a,s=f){const c=r.useRef(a);c.current=a;const o=s.join("|");r.useEffect(()=>{const e=()=>c.current(),u=o.split("|").map(n=>p(n,e)),t=d();return t==null||t.on("connect",e),()=>{u.forEach(n=>n()),t==null||t.off("connect",e)}},[o])}export{y as S,m as u};
