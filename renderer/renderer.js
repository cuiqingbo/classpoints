const tabs = document.querySelectorAll('.tab');
const views = document.querySelectorAll('.view');

tabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    tabs.forEach((b) => b.classList.remove('active'));
    views.forEach((v) => v.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.getAttribute('data-tab');
    const view = document.getElementById(`view-${tab}`);
    if (view) view.classList.add('active');
    if (tab === 'home') renderCards();
  });
});

const backupBtn = document.getElementById('backupBtn');
backupBtn.addEventListener('click', async () => {
  const res = await window.api.system.backup();
  if (res && res.ok) {
    alert(`已备份到:\n${res.file}\nSHA-256: ${res.sha256}`);
  } else {
    alert('备份失败');
  }
});

async function refreshStudents() {
  const rows = await window.api.students.list();
  const tbody = document.getElementById('studentTableBody');
  tbody.innerHTML = '';
  if (!rows || rows.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.setAttribute('colspan', '6');
    td.style.textAlign = 'center';
    td.style.color = '#888';
    td.textContent = '暂无数据';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }
  rows.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.name || ''}</td><td>${r.student_no || ''}</td><td>${r.class_id || ''}</td><td>${r.contact_phone || ''}</td><td>${r.score_total || 0}</td><td><button class="btn btn-sm" data-action="edit" data-id="${r.id}">编辑</button> <button class="btn btn-sm" data-action="delete" data-id="${r.id}">删除</button></td>`;
    tbody.appendChild(tr);
  });

  // bind edit/delete
  tbody.querySelectorAll('button[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => openEditStudentModal(parseInt(btn.getAttribute('data-id'),10)) );
  });
  tbody.querySelectorAll('button[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.getAttribute('data-id'),10);
      if (!confirm('确认删除该学生？此操作不可撤销')) return;
      const ret = await window.api.students.remove(id);
      if (!ret || !ret.ok) { alert('删除失败'); return; }
      await refreshStudents();
    });
  });

  // populate dropdowns
  const quickSel = document.getElementById('quickStudent');
  const detailsSel = document.getElementById('detailsStudent');
  if (quickSel) {
    quickSel.innerHTML = '';
    rows.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = `${r.name}`;
      quickSel.appendChild(opt);
    });
  }
  if (detailsSel) {
    const keepFirst = detailsSel.querySelector('option[value=""]');
    detailsSel.innerHTML = '';
    if (keepFirst) detailsSel.appendChild(keepFirst);
    rows.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = `${r.name}`;
      detailsSel.appendChild(opt);
    });
  }
  // refresh home cards too
  renderCards(rows);
}

refreshStudents();

// Buttons
const btnExport = document.getElementById('btnExport');
const btnImport = document.getElementById('btnImport');
const btnAddStudent = document.getElementById('btnAddStudent');

btnExport?.addEventListener('click', async () => {
  const ret = await window.api.students.export();
  if (ret && ret.ok) {
    alert(`已导出到:\n${ret.file}`);
  } else {
    alert('导出失败');
  }
});

btnImport?.addEventListener('click', async () => {
  const ret = await window.api.students.import();
  if (ret && ret.ok) {
    alert(`导入成功，新增 ${ret.count} 条`);
    refreshStudents();
  } else {
    alert(ret?.message || '导入失败');
  }
});

btnAddStudent?.addEventListener('click', () => openModal('addStudentModal'));
// ensure clean fields when opening create modal from button
document.getElementById('btnAddStudent')?.addEventListener('click', () => {
  document.getElementById('formName').value = '';
  document.getElementById('formNo').value = '';
  document.getElementById('formClass').value = '';
  document.getElementById('formGender').value = '';
  document.getElementById('formPhone').value = '';
  document.getElementById('formParent').value = '';
  // ensure inputs are editable
  ['formName','formNo','formGender','formPhone','formParent'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.readOnly = false; el.disabled = false; }
  });
  // rebind save to create mode
  bindCreateSaveHandler();
});

// Quick scoring handlers
async function quickScore(delta) {
  const sel = document.getElementById('quickStudent');
  if (!sel || !sel.value) { alert('请先选择学生'); return; }
  const student_id = parseInt(sel.value, 10);
  const reason_text = delta > 0 ? `快捷加分${delta}` : `快捷扣分${delta}`;
  await window.api.points.add({ student_id, score_delta: delta, reason_text });
  await refreshStudents();
  await refreshDetails();
}

document.getElementById('btnPlus1')?.addEventListener('click', () => quickScore(1));
document.getElementById('btnPlus2')?.addEventListener('click', () => quickScore(2));
document.getElementById('btnMinus1')?.addEventListener('click', () => quickScore(-1));
document.getElementById('btnCustom')?.addEventListener('click', async () => {
  const sel = document.getElementById('quickStudent');
  if (!sel || !sel.value) { alert('请先选择学生'); return; }
  const id = parseInt(sel.value, 10);
  openScoreModal(id);
});

// Details view
async function refreshDetails() {
  const sel = document.getElementById('detailsStudent');
  const student_id = sel && sel.value ? parseInt(sel.value, 10) : null;
  const rows = await window.api.points.list({ student_id });
  const tbody = document.getElementById('detailsTableBody');
  tbody.innerHTML = '';
  if (!rows || rows.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.setAttribute('colspan', '5');
    td.style.textAlign = 'center';
    td.style.color = '#888';
    td.textContent = '暂无数据';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.occurred_at?.slice(0,19).replace('T',' ') || ''}</td><td>${r.student_name || ''}</td><td>${r.score_delta > 0 ? '+'+r.score_delta : r.score_delta}</td><td>${r.reason_text || ''}</td><td></td>`;
    tbody.appendChild(tr);
  });
}

document.getElementById('detailsStudent')?.addEventListener('change', () => refreshDetails());
document.getElementById('btnExportDetails')?.addEventListener('click', async () => {
  const sel = document.getElementById('detailsStudent');
  const student_id = sel && sel.value ? parseInt(sel.value, 10) : null;
  const ret = await window.api.points.export({ student_id });
  if (ret && ret.ok) alert(`已导出到:\n${ret.file}`); else alert('导出失败');
});

// Ranking
function rangeToDates(range) {
  const now = new Date();
  let from = null, to = null;
  if (range === 'week') {
    const day = now.getDay() || 7; // Monday=1, Sunday=7 - adapt to Monday start
    const monday = new Date(now);
    monday.setDate(now.getDate() - (day-1));
    monday.setHours(0,0,0,0);
    from = monday.toISOString();
    to = new Date().toISOString();
  } else if (range === 'month') {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    first.setHours(0,0,0,0);
    from = first.toISOString();
    to = new Date().toISOString();
  } else {
    // term: not stored yet; fallback to all-time
    from = null; to = null;
  }
  return { from, to };
}

async function refreshRank() {
  const range = document.getElementById('rankRange').value;
  const { from, to } = rangeToDates(range);
  const rows = await window.api.ranking.get({ from, to });
  const tbody = document.getElementById('rankTableBody');
  tbody.innerHTML = '';
  if (!rows || rows.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.setAttribute('colspan', '3');
    td.style.textAlign = 'center';
    td.style.color = '#888';
    td.textContent = '暂无数据';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }
  rows.forEach((r, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${idx+1}</td><td>${r.student_name}</td><td>${r.total}</td>`;
    tbody.appendChild(tr);
  });
}

document.getElementById('btnRefreshRank')?.addEventListener('click', () => refreshRank());

// initial loads
refreshDetails();
refreshRank();

// Cards (home)
async function renderCards(data) {
  const rows = data || await window.api.students.list();
  const host = document.getElementById('cards');
  if (!host) return;
  host.innerHTML = '';
  if (!rows || rows.length === 0) {
    const div = document.createElement('div');
    div.className = 'placeholder';
    div.textContent = '暂无学生，请先在“学生管理”新增或导入';
    host.appendChild(div);
    return;
  }
  rows.forEach((r) => {
    const card = document.createElement('div');
    card.className = 'card';
    const badge = computeBadge(r.score_total || 0);
    card.innerHTML = `
      ${badge ? `<div class="badge">${badge}</div>` : ''}
      <div class="name">${r.name}</div>
      <div class="info">学号：${r.student_no || '-'} | 班级：${r.class_id || '-'}</div>
      <div class="score">总积分：${r.score_total || 0}</div>
      <div class="ops">
        <button class="btn" data-op="-1" data-id="${r.id}">-1</button>
        <button class="btn" data-op="+1" data-id="${r.id}">+1</button>
        <button class="btn" data-op="custom" data-id="${r.id}">自定义</button>
        <button class="btn" data-op="details" data-id="${r.id}">明细</button>
        <button class="btn" data-op="delete" data-id="${r.id}">删除</button>
      </div>
    `;
    host.appendChild(card);
  });
  host.querySelectorAll('button[data-op]')?.forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.getAttribute('data-id'), 10);
      const op = btn.getAttribute('data-op');
      if (op === 'custom') {
        openScoreModal(id);
      } else if (op === 'details') {
        // open modal details for this student
        await openDetailsModal(id);
      } else if (op === 'delete') {
        if (!confirm('确认删除该学生？(软删除)')) return;
        const ret = await window.api.students.remove(id);
        if (!ret || !ret.ok) { alert('删除失败'); return; }
        await refreshStudents();
      } else {
        const delta = op === '+1' ? 1 : -1;
        await window.api.points.add({ student_id: id, score_delta: delta, reason_text: '卡片快捷记分' });
      }
      await refreshStudents();
      await refreshDetails();
    });
  });
}

document.getElementById('btnDownloadTemplate')?.addEventListener('click', async () => {
  const ret = await window.api.students.template();
  if (ret && ret.ok) alert(`已生成模板：\n${ret.file}`); else alert('生成失败');
});

// Modal helpers
function openModal(id) {
  const overlay = document.getElementById('modalOverlay');
  const modal = document.getElementById(id);
  if (!overlay || !modal) return;
  overlay.style.display = 'block';
  modal.style.display = 'block';
  modal.setAttribute('tabindex', '-1');
  overlay.style.pointerEvents = 'auto';
  modal.style.pointerEvents = 'auto';
  // focus first input/select for immediate typing
  setTimeout(() => {
    const focusable = modal.querySelector('input, select, textarea, button');
    if (focusable && typeof focusable.focus === 'function') focusable.focus();
  }, 0);
}
function closeModals() {
  document.getElementById('modalOverlay').style.display = 'none';
  document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
}
document.getElementById('modalOverlay')?.addEventListener('click', closeModals);
document.querySelectorAll('[data-close]')?.forEach(btn => btn.addEventListener('click', closeModals));

// Add student modal submit
document.getElementById('btnSaveStudent')?.addEventListener('click', async () => {
  const name = document.getElementById('formName').value.trim();
  if (!name) { alert('姓名必填'); return; }
  const payload = {
    name,
    student_no: document.getElementById('formNo').value.trim() || null,
    class_name: document.getElementById('formClass').value.trim() || null,
    gender: document.getElementById('formGender').value || null,
    contact_phone: document.getElementById('formPhone').value.trim() || null,
    parent_name: document.getElementById('formParent').value.trim() || null,
    class_id: null
  };
  await window.api.students.create(payload);
  closeModals();
  await refreshStudents();
});

function bindCreateSaveHandler() {
  const old = document.getElementById('btnSaveStudent');
  const clone = old.cloneNode(true);
  old.parentNode.replaceChild(clone, old);
  clone.addEventListener('click', async () => {
    const name = document.getElementById('formName').value.trim();
    if (!name) { alert('姓名必填'); return; }
    const payload = {
      name,
      student_no: document.getElementById('formNo').value.trim() || null,
      class_name: document.getElementById('formClass').value.trim() || null,
      gender: document.getElementById('formGender').value || null,
      contact_phone: document.getElementById('formPhone').value.trim() || null,
      parent_name: document.getElementById('formParent').value.trim() || null,
      class_id: null
    };
    await window.api.students.create(payload);
    closeModals();
    await refreshStudents();
  }, { once: true });
}

function openScoreModal(studentId) {
  const sel = document.getElementById('scoreStudent');
  sel.innerHTML = '';
  const quickSel = document.getElementById('quickStudent');
  // Reuse options from quickSel for efficiency
  quickSel?.querySelectorAll('option')?.forEach(opt => sel.appendChild(opt.cloneNode(true)));
  if (studentId) sel.value = String(studentId);
  document.getElementById('scoreDelta').value = '';
  document.getElementById('scoreReason').value = '';
  openModal('scoreModal');
}

document.getElementById('btnSubmitScore')?.addEventListener('click', async () => {
  const student_id = parseInt(document.getElementById('scoreStudent').value, 10);
  if (!student_id) { alert('请选择学生'); return; }
  const delta = parseInt(document.getElementById('scoreDelta').value, 10);
  if (isNaN(delta)) { alert('请输入有效分值'); return; }
  const reason_text = document.getElementById('scoreReason').value.trim();
  await window.api.points.add({ student_id, score_delta: delta, reason_text });
  closeModals();
  await refreshStudents();
  await refreshDetails();
});

function openEditStudentModal(id) {
  const row = Array.from(document.querySelectorAll('#studentTableBody tr'))
    .map(tr => ({
      id: parseInt(tr.querySelector('button[data-id]')?.getAttribute('data-id')||'0',10),
      name: tr.children[0]?.textContent || '',
      student_no: tr.children[1]?.textContent || '',
      class_id: tr.children[2]?.textContent || '',
      contact_phone: tr.children[3]?.textContent || ''
    }))
    .find(r => r.id === id);
  if (!row) return;
  document.getElementById('formName').value = row.name;
  document.getElementById('formNo').value = row.student_no;
  document.getElementById('formClass').value = row.class_name || '';
  document.getElementById('formGender').value = '';
  document.getElementById('formPhone').value = row.contact_phone;
  document.getElementById('formParent').value = '';
  openModal('addStudentModal');
  const saveBtn = document.getElementById('btnSaveStudent');
  // replace handler so it won't create new student
  const handler = async () => {
    const payload = {
      name: document.getElementById('formName').value.trim(),
      student_no: document.getElementById('formNo').value.trim() || null,
      gender: document.getElementById('formGender').value || null,
      contact_phone: document.getElementById('formPhone').value.trim() || null,
      parent_name: document.getElementById('formParent').value.trim() || null,
      class_id: null
    };
    const ret = await window.api.students.update(id, payload);
    closeModals();
    await refreshStudents();
  };
  // Temporarily override handler for edit without duplicating listener
  const clone = saveBtn.cloneNode(true);
  saveBtn.parentNode.replaceChild(clone, saveBtn);
  clone.addEventListener('click', handler, { once: true });
}

function computeBadge(score) {
  if (score >= 100) return '优秀之星';
  if (score >= 60) return '进步之星';
  if (score >= 30) return '加油之星';
  return '';
}

async function openDetailsModal(studentId) {
  const tbody = document.getElementById('detailsModalBody');
  const title = document.getElementById('detailsTitle');
  tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#888;">加载中...</td></tr>';
  // fetch name from current list
  const rows = await window.api.students.list();
  const stu = rows.find(r => r.id === studentId);
  if (stu) title.textContent = `积分明细 - ${stu.name}`; else title.textContent = '积分明细';
  const list = await window.api.points.list({ student_id: studentId });
  tbody.innerHTML = '';
  if (!list || list.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.setAttribute('colspan','3'); td.style.textAlign='center'; td.style.color='#888'; td.textContent='暂无数据';
    tr.appendChild(td); tbody.appendChild(tr);
  } else {
    list.forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.occurred_at?.slice(0,19).replace('T',' ') || ''}</td><td>${r.score_delta>0?('+'+r.score_delta):r.score_delta}</td><td>${r.reason_text||''}</td>`;
      tbody.appendChild(tr);
    });
  }
  openModal('detailsModal');
}

