'use strict';
/* ══════════════════════════════════════════════════════
   ASSESSMENT — multi-section drafts and explicit save
   ══════════════════════════════════════════════════════ */
import { S } from './state.js';
import { SECTIONS } from './config.js';
import { esc, showToast } from './utils.js';
import { goTo, setLeaveGuard } from './nav.js';
import { render } from './dashboard.js';

const ASPECT_TO_SECTION = {};
Object.entries(SECTIONS).forEach(([section, cfg]) => {
  cfg.aspects.forEach((aspect, index) => {
    ASPECT_TO_SECTION[aspect.key || `${section}_${index}`] = section;
  });
});
const aspectKey = (section, aspect, index) => aspect.key || `${section}_${index}`;

function sectionTotals(assessments) {
  const totals = {};
  const detailedSections = new Set();
  Object.entries(assessments || {}).forEach(([activity, value]) => {
    const section = SECTIONS[activity] ? activity : ASPECT_TO_SECTION[activity];
    if (!section) return;
    if (activity !== section) detailedSections.add(section);
    const points = value && typeof value === 'object'
      ? Object.values(value).reduce((sum, score) => sum + (Number(score) || 0), 0)
      : Number(value) || 0;
    totals[section] = (totals[section] || 0) + points;
  });
  detailedSections.forEach(section => {
    if (Object.hasOwn(assessments || {}, section)) totals[section] -= Number(assessments[section]) || 0;
  });
  return totals;
}

function studentDraft(studentId) {
  S.draft ??= {};
  S.draft[studentId] ??= {};
  return S.draft[studentId];
}

function hasDrafts(studentId = S.activeStu?.id) {
  return Boolean(studentId != null && Object.keys(S.draft?.[studentId] || {}).length);
}

let dirty = false;
let activeSectionDirty = false;
let saving = false;

document.addEventListener('input', event => {
  if (!event.target.closest?.('#assessBody')) return;
  dirty = true;
  activeSectionDirty = true;
});
window.addEventListener('beforeunload', event => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = '';
});

export function beriNilai(id) {
  const student = S.students.find(item => String(item.id) === String(id));
  if (!student) {
    showToast('Data mahasiswa tidak ditemukan.', 'err');
    return;
  }
  S.activeStu = student;
  S.activeSection = Object.keys(SECTIONS)[0];
  activeSectionDirty = false;
  dirty = hasDrafts(student.id);
  document.getElementById('penName').textContent = 'PENILAIAN MAHASISWA: ' + student.nama.toUpperCase();
  document.getElementById('penNIM').textContent = 'NIM ' + student.nim;
  goTo('page-penilaian');
  requestAnimationFrame(() => {
    renderSection(S.activeSection);
    setSbActive(S.activeSection);
  });
  showToast('Membuka penilaian: ' + student.nama, '');
}

function saveCurrentScores() {
  const student = S.activeStu;
  if (!student) return;
  const inputs = document.querySelectorAll('#assessBody .score-inp');
  if (!inputs.length) return;
  const sectionDraft = {};
  inputs.forEach(input => {
    const index = Number(input.dataset.idx);
    const value = Number(input.value);
    if (input.value !== '' && !Number.isNaN(value)) sectionDraft[index] = Math.round(value);
  });
  studentDraft(student.id)[S.activeSection] = sectionDraft;
}

function persistVisibleSectionIfChanged() {
  if (!activeSectionDirty) return;
  saveCurrentScores();
  activeSectionDirty = false;
  dirty = true;
}

function unsavedModal() {
  let modal = document.getElementById('unsavedModal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.className = 'modal-bg';
  modal.id = 'unsavedModal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = `
    <div class="panel modal-box">
      <h2 class="modal-title">Nilai belum disimpan</h2>
      <p style="margin:10px 0 18px">Ada perubahan nilai di beberapa kegiatan. Simpan semua perubahan sebelum keluar?</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
        <button class="btn-brn" data-act="stay">Batal</button>
        <button class="btn-brn" data-act="discard">Keluar tanpa simpan</button>
        <button class="btn-brn" data-act="save">Simpan Semua</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  return modal;
}

function confirmLeave(next) {
  persistVisibleSectionIfChanged();
  if (!dirty && !hasDrafts()) { next(); return; }
  const modal = unsavedModal();
  const close = () => modal.classList.remove('open');
  modal.querySelector('[data-act="stay"]').onclick = close;
  modal.querySelector('[data-act="discard"]').onclick = () => {
    close();
    if (S.activeStu) delete S.draft?.[S.activeStu.id];
    dirty = false;
    activeSectionDirty = false;
    renderSection(S.activeSection);
    next();
  };
  modal.querySelector('[data-act="save"]').onclick = () => {
    simpan(next);
  };
  modal.classList.add('open');
}
setLeaveGuard(confirmLeave);

export function switchSection(key) {
  if (key === S.activeSection || !SECTIONS[key]) return;
  // Keep the current activity as an in-memory draft; no per-activity save prompt.
  persistVisibleSectionIfChanged();
  S.activeSection = key;
  activeSectionDirty = false;
  renderSection(key);
  setSbActive(key);
}

export function setSbActive(key) {
  document.querySelectorAll('.sb-card').forEach(card => card.classList.remove('active'));
  document.getElementById('sb-' + key)?.classList.add('active');
}

export function renderSection(key) {
  const cfg = SECTIONS[key];
  if (!cfg) {
    console.error('Section tidak ditemukan:', key);
    return;
  }
  S.draft ??= {};
  S.assessments ??= {};
  document.getElementById('sectionLabel').textContent = cfg.label;

  const student = S.activeStu;
  const draftScores = student?.id ? (S.draft?.[student.id]?.[key] || {}) : {};
  const saved = student?.id ? (S.assessments[student.id] || {}) : {};
  const legacyTotal = typeof saved[key] === 'number' ? saved[key] : null;
  const hasSavedAspects = cfg.aspects.some((aspect, index) => saved[aspectKey(key, aspect, index)] !== undefined);

  document.getElementById('assessBody').innerHTML = cfg.aspects.map((aspect, index) => {
    const value = draftScores[index] ?? saved[aspectKey(key, aspect, index)] ?? '';
    return `<tr>
      <td class="num">${index + 1}</td>
      <td class="asp">${esc(aspect.name)}</td>
      <td class="max-hint">${aspect.max}</td>
      <td class="inp">
        <input class="score-inp" type="number" data-idx="${index}"
          data-key="${aspectKey(key, aspect, index)}" data-max="${aspect.max}"
          value="${value}" placeholder="0-${aspect.max}" min="0" max="${aspect.max}"
          oninput="validateScore(this)" onchange="calcTotal()">
      </td>
    </tr>`;
  }).join('');

  const legacyNotice = legacyTotal !== null && !hasSavedAspects
    ? `<p><strong>Total lama yang tersimpan: ${legacyTotal}/${cfg.noteMax}.</strong> Data lama hanya menyimpan total, bukan rincian aspek. Total ini tidak dapat dibagi otomatis; masukkan rincian aspek untuk memperbarui penilaian.</p>`
    : '';
  document.getElementById('guideBody').innerHTML = cfg.aspects
    .map(aspect => `<p><strong>${esc(aspect.name)}:</strong> ${esc(aspect.guide)}</p>`)
    .join('')
    + `<p style="margin-top:9px"><em>Catatan: Total poin maksimum adalah ${cfg.noteMax} poin.</em></p>`
    + legacyNotice;

  document.getElementById('totalMax').textContent = '/ ' + cfg.noteMax;
  calcTotal();
  if (legacyTotal !== null && !hasSavedAspects && !Object.keys(draftScores).length) {
    document.getElementById('totalVal').textContent = legacyTotal;
  }
}

export function validateScore(element) {
  const max = parseInt(element.dataset.max) || 100;
  if (element.value === '') {
    element.classList.remove('invalid');
    return;
  }
  let value = parseFloat(element.value);
  if (Number.isNaN(value)) {
    element.classList.add('invalid');
    return;
  }
  if (value < 0) {
    value = 0;
    element.value = 0;
  }
  if (value > max) {
    element.classList.add('invalid');
    showToast(`Nilai tidak boleh melebihi ${max} poin!`, 'err', 2000);
    setTimeout(() => {
      element.value = max;
      element.classList.remove('invalid');
      calcTotal();
    }, 800);
    return;
  }
  element.classList.remove('invalid');
  element.value = Math.round(value);
  calcTotal();
}

export function calcTotal() {
  let total = 0;
  document.querySelectorAll('#assessBody .score-inp').forEach(input => {
    const value = parseFloat(input.value);
    if (!Number.isNaN(value) && value >= 0) total += value;
  });
  document.getElementById('totalVal').textContent = Math.round(total);
}

async function postSection(student, section, draftScores) {
  const cfg = SECTIONS[section];
  const scores = Object.fromEntries(cfg.aspects.map((aspect, index) => [
    aspectKey(section, aspect, index),
    draftScores[index] === undefined ? 0 : Math.round(Number(draftScores[index]) || 0),
  ]));
  const response = await fetch(window.__SAVE_URL__, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': window.__CSRF__,
      'Accept': 'application/json',
    },
    credentials: 'same-origin',
    body: JSON.stringify({ mahasiswa_id: student.id, section, scores }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || `Gagal menyimpan ${cfg.label}.`);
  return Object.values(scores).reduce((sum, value) => sum + value, 0);
}

export async function simpan(afterSave) {
  const student = S.activeStu;
  if (!student) {
    showToast('Tidak ada mahasiswa dipilih.', 'err');
    return;
  }
  if (saving) return;

  let invalid = false;
  document.querySelectorAll('#assessBody .score-inp').forEach(input => {
    const max = parseInt(input.dataset.max) || 100;
    const value = parseFloat(input.value);
    if (input.value !== '' && (Number.isNaN(value) || value < 0 || value > max)) {
      input.classList.add('invalid');
      invalid = true;
    }
  });
  if (invalid) {
    showToast('Ada nilai yang tidak valid. Perbaiki sebelum menyimpan.', 'err');
    return;
  }

  // Save visible inputs too, then persist every section drafted for this student.
  saveCurrentScores();
  activeSectionDirty = false;
  dirty = true;
  const drafts = studentDraft(student.id);
  const sectionsToSave = Object.keys(drafts).filter(section => SECTIONS[section]);
  if (!sectionsToSave.length) return;

  saving = true;
  const saveButton = document.querySelector('#page-penilaian .act-row button');
  if (saveButton) saveButton.disabled = true;
  let savedPoints = 0;
  try {
    for (const section of sectionsToSave) {
      const draftScores = drafts[section] || {};
      const points = await postSection(student, section, draftScores);
      savedPoints += points;
      S.assessments[student.id] ??= {};
      delete S.assessments[student.id][section];
      const cfg = SECTIONS[section];
      cfg.aspects.forEach((aspect, index) => {
        S.assessments[student.id][aspectKey(section, aspect, index)] = draftScores[index] === undefined
          ? 0
          : Math.round(Number(draftScores[index]) || 0);
      });
      delete drafts[section];
    }

    if (!Object.keys(drafts).length) delete S.draft[student.id];
    dirty = hasDrafts(student.id);
    const studentIndex = S.students.findIndex(item => String(item.id) === String(student.id));
    if (studentIndex !== -1 && !S.students[studentIndex].status_manual) {
      const done = Object.keys(sectionTotals(S.assessments[student.id])).length;
      S.students[studentIndex].status = done >= Object.keys(SECTIONS).length ? 'selesai' : done >= 1 ? 'proses' : 'belum';
    }

    render();
    if (S.activeStu?.id === student.id) renderSection(S.activeSection);
    showToast(`✓ Semua perubahan tersimpan (${sectionsToSave.length} kegiatan, ${Math.round(savedPoints)} poin).`, 'ok', 4000);
    if (typeof afterSave === 'function') afterSave();
    // Normal save deliberately stays on the assessment page for entering more scores.
  } catch (error) {
    dirty = true;
    showToast(error.message || 'Gagal terhubung ke server.', 'err', 6000);
  } finally {
    saving = false;
    if (saveButton) saveButton.disabled = false;
  }
}

export function riwayat() {
  const student = S.activeStu;
  if (!student) {
    showToast('Pilih mahasiswa terlebih dahulu.', 'err');
    return;
  }
  const assessments = { ...(S.assessments[student.id] || {}) };
  const draft = S.draft?.[student.id] || {};
  Object.entries(draft).forEach(([section, scores]) => {
    const cfg = SECTIONS[section];
    if (!cfg) return;
    cfg.aspects.forEach((aspect, index) => {
      assessments[aspectKey(section, aspect, index)] = scores[index] ?? 0;
    });
  });
  if (!Object.keys(assessments).length) {
    showToast('Belum ada riwayat penilaian untuk ' + student.nama + '.', '');
    return;
  }
  const totals = sectionTotals(assessments);
  const lines = Object.entries(totals).map(([section, total]) => {
    const cfg = SECTIONS[section];
    return cfg ? `${cfg.label}: ${total}/${cfg.noteMax}` : null;
  }).filter(Boolean);
  const grandTotal = Object.values(totals).reduce((sum, value) => sum + value, 0);
  showToast(`Riwayat ${student.nama} → ${lines.join(' | ')} | Total: ${grandTotal}`, 'ok', 6000);
}
