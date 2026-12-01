/* ══════════════════════════════════════════════════════
   DASHBOARD — table render, filtering, pagination, status edit, CSV export
   ══════════════════════════════════════════════════════ */
'use strict';
import { S } from './state.js';
import { BADGE_MAP, PAGE_SIZE, BATAS_LULUS, MAX_NILAI, KELULUSAN_BADGE, SECTIONS } from './config.js';
import { esc, showToast } from './utils.js';
import { closeAllDropdowns } from './nav.js';

const ASPECT_TO_SECTION = {};
Object.entries(SECTIONS).forEach(([section, cfg]) => {
  Object.keys(cfg.aspects || {}).forEach((key, index) => {
    ASPECT_TO_SECTION[key] = section;
    if (!cfg.aspects[index]?.key) ASPECT_TO_SECTION[`${section}_${index}`] = section;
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

// Kelulusan langsung dari total poin, tidak menunggu status Selesai.
function getKelulusan(total){
  if(total === null) return KELULUSAN_BADGE.none;
  return total >= BATAS_LULUS ? KELULUSAN_BADGE.lulus : KELULUSAN_BADGE.gagal;
}

function calcGrandTotal(assessments){
  if(!assessments) return null;
  const totals = {};
  const detailed = new Set();
  Object.entries(assessments).forEach(([activity, value])=>{
    const section = SECTIONS[activity] ? activity : ASPECT_TO_SECTION[activity];
    if(!section) return;
    if(activity !== section) detailed.add(section);
    totals[section]=(totals[section]||0)+(Number(value)||0);
  });
  detailed.forEach(section=>{
    if(Object.hasOwn(assessments, section)) totals[section]-=Number(assessments[section])||0;
  });
  return Object.values(totals).reduce((sum,value)=>sum+value,0);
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

export function goPage(dir){
  const rows=getFiltered();
  const totalPages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));
  if(dir==='first') S.curPage=1;
  else if(dir==='prev') S.curPage=Math.max(1,S.curPage-1);
  else if(dir==='next') S.curPage=Math.min(totalPages,S.curPage+1);
  else if(dir==='last') S.curPage=totalPages;
  else S.curPage=Math.min(totalPages,Math.max(1,dir));
  render();
  document.querySelector('.table-card')?.scrollIntoView({behavior:'smooth',block:'nearest'});
}

export function setPill(k){
  S.pill=k; S.curPage=1;
  ['all','selesai','belum'].forEach(p=>{
    const el=document.getElementById('pill-'+p);
    if(el){el.classList.toggle('active',p===k);el.setAttribute('aria-pressed',p===k?'true':'false');}
  });
  document.getElementById('filterSel').value='';
  render();
}

export function lihat(id){
  const s=S.students.find(x=>x.id===id);
  if(!s)return;
  const modal=document.getElementById('mentorBiodata');
  modal.style.display='flex';
  document.getElementById('bioNama').textContent=s.nama;
  document.getElementById('bioNim').textContent=s.nim;
  const wa=document.getElementById('bioWa');
  if(s.no_wa){
    wa.href='https://wa.me/62'+s.no_wa.replace(/^0/,'');
    wa.textContent='Chat WhatsApp';
  }else{
    wa.removeAttribute('href');
    wa.textContent='Belum ada nomor WA';
  }
}

export function tutupBiodata(){document.getElementById('mentorBiodata').style.display='none';}

export function toggleEditDd(e,id){
  e.stopPropagation();
  const menu=document.getElementById('edd-'+id);
  const wasOpen=menu.classList.contains('open');
  closeAllDropdowns();
  if(!wasOpen){
    menu.classList.add('open');
    const button=e.currentTarget||e.target.closest('button');
    const rect=button.getBoundingClientRect();
    menu.style.position='fixed';
    menu.style.top=(rect.bottom+4)+'px';
    menu.style.left='auto';
    menu.style.right=(window.innerWidth-rect.right)+'px';
  }
}

export function setStatus(id,status){
  const idx=S.students.findIndex(s=>s.id===id);
  if(idx===-1)return;
  closeAllDropdowns();
  fetch(window.__STATUS_URL__, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': window.__CSRF__, 'Accept': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ mahasiswa_id: id, status }),
  }).then(async response => {
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || 'Gagal menyimpan status.');
    S.students[idx].status=status;
    S.students[idx].status_manual=true;
    const [,label]=BADGE_MAP[status]||BADGE_MAP.belum;
    showToast(`Status ${S.students[idx].nama} → ${label}`,'ok');
    render();
  }).catch(error => showToast(error.message || 'Gagal terhubung ke server.', 'err', 6000));
}

export function exportCSV(){
  const header=['No','Nama','NIM','Prodi/Offering','Status','Total Poin','Status Kelulusan'];
  const rows=S.students.map((student,index)=>{
    const total=calcGrandTotal(S.assessments[student.id]);
    const [,label]=getKelulusan(total);
    return [index+1,student.nama,student.nim,student.jurusan,BADGE_MAP[student.status]?.[1]||student.status,total??'–',label].join(',');
  });
  const csv=[header.join(','),...rows].join('\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const link=Object.assign(document.createElement('a'),{href:url,download:'positron2026_maba.csv'});
  document.body.appendChild(link);link.click();document.body.removeChild(link);URL.revokeObjectURL(url);
  showToast('Data diekspor ke positron2026_maba.csv','ok');
}
