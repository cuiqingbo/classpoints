/**
 * 学生积分管理系统前端渲染逻辑
 * 功能包括：标签页切换、学生数据管理、积分操作、数据可视化展示等
 */

// ========================= 页面初始化与标签页控制 =========================
/**
 * 初始化标签页切换功能
 * 为所有.tab元素添加点击事件，实现标签页切换和对应内容区域显示
 */
const tabs = document.querySelectorAll('.tab');
const views = document.querySelectorAll('.view');

tabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    // 移除所有标签的active类
    tabs.forEach((b) => b.classList.remove('active'));
    // 隐藏所有内容区域
    views.forEach((v) => v.classList.remove('active'));
    // 激活当前点击的标签
    btn.classList.add('active');
    // 获取对应的内容区域ID并显示
    const tab = btn.getAttribute('data-tab');
    const view = document.getElementById(`view-${tab}`);
    if (view) view.classList.add('active');
    // 如果是首页标签，渲染卡片
    if (tab === 'home') renderCards();
  });
});

/**
 * 初始化备份按钮功能
 * 点击后调用后端API进行数据备份，并显示备份结果
 */
const backupBtn = document.getElementById('backupBtn');
backupBtn.addEventListener('click', async () => {
  const res = await window.api.system.backup();
  if (res && res.ok) {
    alert(`已备份到:\n${res.file}\nSHA-256: ${res.sha256}`);
  } else {
    alert('备份失败');
  }
});

// ========================= 学生数据管理 =========================
/**
 * 刷新学生列表数据
 * 从后端获取学生数据并渲染到表格，同时更新下拉选择框和首页卡片
 */
async function refreshStudents() {
  // 从后端API获取学生列表
  const rows = await window.api.students.list();
  const tbody = document.getElementById('studentTableBody');
  tbody.innerHTML = '';
  
  // 处理无数据情况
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
  
  // 渲染学生表格行
  rows.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.name || ''}</td><td>${r.student_no || ''}</td><td>${r.class_id || ''}</td><td>${r.contact_phone || ''}</td><td>${r.score_total || 0}</td><td><button class="btn btn-sm" data-action="edit" data-id="${r.id}">编辑</button> <button class="btn btn-sm" data-action="delete" data-id="${r.id}">删除</button></td>`;
    tbody.appendChild(tr);
  });

  // 绑定编辑按钮事件
  tbody.querySelectorAll('button[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => openEditStudentModal(parseInt(btn.getAttribute('data-id'),10)) );
  });
  
  // 绑定删除按钮事件
  tbody.querySelectorAll('button[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.getAttribute('data-id'),10);
      if (!confirm('确认删除该学生？此操作不可撤销')) return;
      const ret = await window.api.students.remove(id);
      if (!ret || !ret.ok) { alert('删除失败'); return; }
      await refreshStudents();
    });
  });

  // 更新学生下拉选择框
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
  
  // 同时刷新首页卡片
  renderCards(rows);
}

// 页面加载时初始化学生列表
refreshStudents();

// ========================= 导出导入功能 =========================
/**
 * 初始化导出、导入和添加学生按钮事件
 */
const btnExport = document.getElementById('btnExport');
const btnImport = document.getElementById('btnImport');
const btnAddStudent = document.getElementById('btnAddStudent');

/**
 * 导出学生数据
 * 调用后端API导出学生数据并显示导出结果
 */
btnExport?.addEventListener('click', async () => {
  const ret = await window.api.students.export();
  if (ret && ret.ok) {
    alert(`已导出到:\n${ret.file}`);
  } else {
    alert('导出失败');
  }
});

/**
 * 导入学生数据
 * 调用后端API导入学生数据并刷新学生列表
 */
btnImport?.addEventListener('click', async () => {
  const ret = await window.api.students.import();
  if (ret && ret.ok) {
    alert(`导入成功，新增 ${ret.count} 条`);
    refreshStudents();
  } else {
    alert(ret?.message || '导入失败');
  }
});

/**
 * 打开添加学生模态框
 */
btnAddStudent?.addEventListener('click', () => openModal('addStudentModal'));

/**
 * 添加学生按钮点击事件处理
 * 清空表单字段并绑定创建保存处理器
 */
document.getElementById('btnAddStudent')?.addEventListener('click', () => {
  document.getElementById('formName').value = '';
  document.getElementById('formNo').value = '';
  document.getElementById('formClass').value = '';
  document.getElementById('formGender').value = '';
  document.getElementById('formPhone').value = '';
  document.getElementById('formParent').value = '';
  
  // 确保输入框可编辑
  ['formName','formNo','formGender','formPhone','formParent'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.readOnly = false; el.disabled = false; }
  });
  
  // 绑定创建保存处理器
  bindCreateSaveHandler();
});

// ========================= 快速积分操作 =========================
/**
 * 快速调整学生积分
 * @param {number} delta - 积分变化值（正数为加分，负数为扣分）
 */
async function quickScore(delta) {
  const sel = document.getElementById('quickStudent');
  if (!sel || !sel.value) { alert('请先选择学生'); return; }
  const student_id = parseInt(sel.value, 10);
  const reason_text = delta > 0 ? `快捷加分${delta}` : `快捷扣分${delta}`;
  await window.api.points.add({ student_id, score_delta: delta, reason_text });
  await refreshStudents();
  await refreshDetails();
}

// 绑定快速积分按钮事件
document.getElementById('btnPlus1')?.addEventListener('click', () => quickScore(1));
document.getElementById('btnPlus2')?.addEventListener('click', () => quickScore(2));
document.getElementById('btnMinus1')?.addEventListener('click', () => quickScore(-1));

/**
 * 打开自定义积分模态框
 */
document.getElementById('btnCustom')?.addEventListener('click', async () => {
  const sel = document.getElementById('quickStudent');
  if (!sel || !sel.value) { alert('请先选择学生'); return; }
  const id = parseInt(sel.value, 10);
  openScoreModal(id);
});

// ========================= 积分明细功能 =========================
/**
 * 刷新积分明细表格
 * 根据选择的学生加载对应的积分记录
 */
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

// 绑定学生选择变化事件和导出明细按钮事件
document.getElementById('detailsStudent')?.addEventListener('change', () => refreshDetails());
document.getElementById('btnExportDetails')?.addEventListener('click', async () => {
  const sel = document.getElementById('detailsStudent');
  const student_id = sel && sel.value ? parseInt(sel.value, 10) : null;
  const ret = await window.api.points.export({ student_id });
  if (ret && ret.ok) alert(`已导出到:\n${ret.file}`); else alert('导出失败');
});

// ========================= 排名功能 =========================
/**
 * 根据时间范围计算日期区间
 * @param {string} range - 时间范围类型：'week'（本周）、'month'（本月）、其他（全部）
 * @returns {Object} 包含开始日期(from)和结束日期(to)的对象
 */
function rangeToDates(range) {
  const now = new Date();
  let from = null, to = null;
  
  if (range === 'week') {
    // 计算本周一日期
    const day = now.getDay() || 7; // 转换为周一为一周的第一天
    const monday = new Date(now);
    monday.setDate(now.getDate() - (day-1));
    monday.setHours(0,0,0,0);
    from = monday.toISOString();
    to = new Date().toISOString();
  } else if (range === 'month') {
    // 计算本月第一天日期
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    first.setHours(0,0,0,0);
    from = first.toISOString();
    to = new Date().toISOString();
  } else {
    // 默认返回全部时间
    from = null; to = null;
  }
  
  return { from, to };
}

/**
 * 刷新排名表格
 * 根据选择的时间范围获取排名数据并渲染表格
 */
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

// 绑定刷新排名按钮事件
document.getElementById('btnRefreshRank')?.addEventListener('click', () => refreshRank());

// 页面加载时初始化明细和排名
refreshDetails();
refreshRank();

// ========================= 首页卡片功能 =========================
/**
 * 渲染学生卡片
 * @param {Array} data - 学生数据数组，可选参数，默认从API获取
 */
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
  
  // 绑定卡片操作按钮事件
  host.querySelectorAll('button[data-op]')?.forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.getAttribute('data-id'), 10);
      const op = btn.getAttribute('data-op');
      
      if (op === 'custom') {
        openScoreModal(id);
      } else if (op === 'details') {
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

/**
 * 下载学生数据模板
 */
document.getElementById('btnDownloadTemplate')?.addEventListener('click', async () => {
  const ret = await window.api.students.template();
  if (ret && ret.ok) alert(`已生成模板：\n${ret.file}`); else alert('生成失败');
});

// ========================= 模态框辅助功能 =========================
/**
 * 打开指定模态框
 * @param {string} id - 模态框ID
 */
function openModal(id) {
  const overlay = document.getElementById('modalOverlay');
  const modal = document.getElementById(id);
  
  if (!overlay || !modal) return;
  
  overlay.style.display = 'block';
  modal.style.display = 'block';
  modal.setAttribute('tabindex', '-1');
  overlay.style.pointerEvents = 'auto';
  modal.style.pointerEvents = 'auto';
  
  // 自动聚焦到第一个输入元素
  setTimeout(() => {
    const focusable = modal.querySelector('input, select, textarea, button');
    if (focusable && typeof focusable.focus === 'function') focusable.focus();
  }, 0);
}

/**
 * 关闭所有模态框
 */
function closeModals() {
  document.getElementById('modalOverlay').style.display = 'none';
  document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
}

// 绑定模态框关闭事件
document.getElementById('modalOverlay')?.addEventListener('click', closeModals);
document.querySelectorAll('[data-close]')?.forEach(btn => btn.addEventListener('click', closeModals));

// ========================= 添加学生模态框 =========================
/**
 * 保存学生信息（创建新学生）
 */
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

/**
 * 绑定创建保存处理器（用于添加新学生）
 */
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

// ========================= 积分操作模态框 =========================
/**
 * 打开积分操作模态框
 * @param {number} studentId - 学生ID
 */
function openScoreModal(studentId) {
  const sel = document.getElementById('scoreStudent');
  sel.innerHTML = '';
  
  // 复用快速选择下拉框的选项
  const quickSel = document.getElementById('quickStudent');
  quickSel?.querySelectorAll('option')?.forEach(opt => sel.appendChild(opt.cloneNode(true)));
  
  if (studentId) sel.value = String(studentId);
  document.getElementById('scoreDelta').value = '';
  document.getElementById('scoreReason').value = '';
  
  openModal('scoreModal');
}

/**
 * 提交积分操作
 */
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

// ========================= 编辑学生模态框 =========================
/**
 * 打开编辑学生模态框
 * @param {number} id - 学生ID
 */
function openEditStudentModal(id) {
  // 从表格行数据中查找学生信息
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
  
  // 填充表单数据
  document.getElementById('formName').value = row.name;
  document.getElementById('formNo').value = row.student_no;
  document.getElementById('formClass').value = row.class_name || '';
  document.getElementById('formGender').value = '';
  document.getElementById('formPhone').value = row.contact_phone;
  document.getElementById('formParent').value = '';
  
  // 打开模态框
  openModal('addStudentModal');
  
  // 替换保存按钮事件处理器为更新操作
  const saveBtn = document.getElementById('btnSaveStudent');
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
  
  // 创建按钮克隆并绑定事件
  const clone = saveBtn.cloneNode(true);
  saveBtn.parentNode.replaceChild(clone, saveBtn);
  clone.addEventListener('click', handler, { once: true });
}

// ========================= 辅助函数 =========================
/**
 * 根据积分计算徽章等级
 * @param {number} score - 学生总积分
 * @returns {string} 徽章名称或空字符串
 */
function computeBadge(score) {
  if (score >= 100) return '优秀之星';
  if (score >= 60) return '进步之星';
  if (score >= 30) return '加油之星';
  return '';
}

/**
 * 打开学生积分明细模态框
 * @param {number} studentId - 学生ID
 */
async function openDetailsModal(studentId) {
  const tbody = document.getElementById('detailsModalBody');
  const title = document.getElementById('detailsTitle');
  
  tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#888;">加载中...</td></tr>';
  
  // 获取学生名称
  const rows = await window.api.students.list();
  const stu = rows.find(r => r.id === studentId);
  if (stu) title.textContent = `积分明细 - ${stu.name}`; else title.textContent = '积分明细';
  
  // 获取积分记录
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