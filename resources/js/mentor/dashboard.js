import { S } from './state.js';
import { BADGE_MAP, PAGE_SIZE, BATAS_LULUS, MAX_NILAI, KELULUSAN_BADGE, SECTIONS } from './config.js';
import { esc, showToast } from './utils.js';
import { closeAllDropdowns } from './nav.js';

const ASPECT_TO_SECTION = {};
Object.entries(SECTIONS).forEach(([section, cfg]) => {
  (cfg.aspects || []).forEach((aspect, index) => {
    const key = aspect.key || `${section}_${index}`;
    ASPECT_TO_SECTION[key] = section;
  });
});

export function getFiltered(){
  const q=(document.getElementById('searchQ')?.value||'').toLowerCase().trim();
  const sf=document.getElementById('filterSel')?.value||'';
  return S.students.filter(s=>{
    const qOk=!q||s.nama.toLowerCase().includes(q)||s.nim.includes(q);
    const sfOk=!sf||s.status===sf;
    const pfOk=S.pill==='all'||s.status===S.pill;
    return qOk&&sfOk&&pfOk;
  });
}

function getKelulusan(total){
  if(total === null) return KELULUSAN_BADGE.none;
  return total >= BATAS_LULUS ? KELULUSAN_BADGE.lulus : KELULUSAN_BADGE.gagal;
}

function calcGrandTotal(assessments){
  if(!assessments) return null;

  let total = 0;
  Object.entries(assessments).forEach(([activity, value])=>{
    if(SECTIONS[activity]) {
      // Legacy section totals are ignored whenever detailed aspect rows exist.
      const hasDetail = Object.keys(assessments).some(key => ASPECT_TO_SECTION[key] === activity);
      if(!hasDetail) total += Number(value) || 0;
    } else if(ASPECT_TO_SECTION[activity]) {
      total += Number(value) || 0;
    }
  });
  return total;
}

export function render(){
  const rows=getFiltered();
  const total=rows.length;
  const totalPages=Math.max(1,Math.ceil(total/PAGE_SIZE));
  if(S.curPage>totalPages) S.curPage=totalPages;
  const start=(S.curPage-1)*PAGE_SIZE;
  const pageRows=rows.slice(start,start+PAGE_SIZE);

  const tbody=document.getElementById('tblBody');
  if(!pageRows.length){
    tbody.innerHTML=`<tr><td colspan="7" style="text-align:center;padding:28px;font-style:italic;color:var(--txt-mid);opacity:.7">Tidak ada data yang sesuai.</td></tr>`;
  }else{
    tbody.innerHTML=pageRows.map((s,i)=>{
      const [bc,bl]=BADGE_MAP[s.status]||BADGE_MAP.belum;
      const a=S.assessments[s.id];
      const scoreTip=calcGrandTotal(a);
      const [kc,kl]=getKelulusan(scoreTip);
      return `<tr>
        <td class="td-no">${start+i+1}</td>
        <td class="td-nm">${esc(s.nama)}</td>
        <td class="td-nim">${esc(s.nim)}</td>
        <td>${esc(s.jurusan)}</td>
        <td><span class="badge ${bc}" title="${scoreTip!==null?'Total: '+scoreTip+' poin':'Belum dinilai'}">${bl}</span></td>
        <td>
          <div class="act-g">
            <button class="btn-sm" onclick="lihat(${s.id})">Lihat</button>
            <button class="btn-sm" onclick="beriNilai(${s.id})">Beri Nilai</button>
            <div class="edit-dd-wrap">
              <button class="btn-sm" onclick="toggleEditDd(event,${s.id})" aria-haspopup="true">Edit ▾</button>
              <div class="edit-dd-menu" id="edd-${s.id}" role="menu">
                <div class="edit-dd-item" onclick="setStatus(${s.id},'selesai')"><span class="ds" style="background:#1a9050"></span>Selesai</div>
                <div class="edit-dd-item" onclick="setStatus(${s.id},'proses')"><span class="ds" style="background:#c88020"></span>Proses</div>
                <div class="edit-dd-item" onclick="setStatus(${s.id},'revisi')"><span class="ds" style="background:#8a7030"></span>Revisi</div>
                <div class="edit-dd-item" onclick="setStatus(${s.id},'belum')"><span class="ds" style="background:#c03020"></span>Belum</div>
              </div>
            </div>
          </div>
        </td>
        <td><span class="badge ${kc}" title="${'Batas lulus: '+BATAS_LULUS+' / '+MAX_NILAI+' poin'}">${kl}</span></td>
      </tr>`;
    }).join('');
  }

  const pgNums=document.getElementById('pgNums');
  const maxVisible=5;
  let pnHTML='';
  let startP=Math.max(1,S.curPage-Math.floor(maxVisible/2));
  let endP=Math.min(totalPages,startP+maxVisible-1);
  if(endP-startP<maxVisible-1) startP=Math.max(1,endP-maxVisible+1);
  for(let p=startP;p<=endP;p++) pnHTML+=`<button class="pg-btn${p===S.curPage?' cur':''}" onclick="goPage(${p})" aria-current="${p===S.curPage?'page':'false'}">${p}</button>`;
  pgNums.innerHTML=pnHTML;
  document.getElementById('pgInfo').textContent=`Menampilkan ${total===0?0:start+1}–${Math.min(start+PAGE_SIZE,total)} dari ${total} mahasiswa`;
}
