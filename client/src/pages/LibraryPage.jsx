import { useEffect, useMemo, useState } from 'react'
import * as api from '../api/client.js'
import { useAuth } from '../auth/AuthContext.jsx'
import ModelViewer from '../scene/ModelViewer.jsx'
import Modal from '../components/Modal.jsx'
import { filterLibrary } from '../lib/filterLibrary.js'
import { topicVi } from '../lib/format.js'
import { renderPreview } from '../lib/renderPreview.js'
import { TOPICS } from '../../../shared/constants.js'

const LICENSES = ['CC0', 'CC-BY 4.0', 'CC-BY 3.0'] // BR06
const ROLE_OPTIONS = [['surface', 'Đỡ (đặt đồ lên trên)'], ['under', 'Gầm (có khoảng trống bên dưới)'], ['container', 'Chứa (bỏ đồ vào trong)']]
const SERVICES = [['server', 'Server'], ['database', 'PostgreSQL'], ['ollama', 'Ollama']]
const EMPTY_INFO = { nameEn: '', nameVi: '', topic: 'classroom', tagsEn: '', tagsVi: '', sourceUrl: '', author: '', license: 'CC0', attribution: '' }

// Các ô thông tin mô hình dùng chung cho tải lên và sửa (BR06)
function InfoFields({ info, set }) {
  const field = (key) => ({ value: info[key], onChange: (e) => set({ ...info, [key]: e.target.value }) })
  return (
    <div className="form-grid">
      <label>Tên tiếng Anh<input required maxLength={40} {...field('nameEn')} /></label>
      <label>Tên tiếng Việt<input required maxLength={60} {...field('nameVi')} /></label>
      <label>Chủ đề
        <select {...field('topic')}>{TOPICS.map((t) => <option key={t} value={t}>{topicVi(t)}</option>)}</select>
      </label>
      <label>Giấy phép
        <select {...field('license')}>{LICENSES.map((l) => <option key={l}>{l}</option>)}</select>
      </label>
      <label className="span2">Thẻ tiếng Anh (cách nhau bởi dấu phẩy)<input required {...field('tagsEn')} placeholder="kitten, pet" /></label>
      <label className="span2">Thẻ tiếng Việt<input {...field('tagsVi')} placeholder="mèo con, thú cưng" /></label>
      <label className="span2">Nguồn tải<input required type="url" {...field('sourceUrl')} placeholder="https://…" /></label>
      <label>Tác giả<input required maxLength={100} {...field('author')} /></label>
      <label>Dòng ghi công {info.license === 'CC0' ? '(không bắt buộc)' : '(bắt buộc với CC-BY)'}<input {...field('attribution')} /></label>
    </div>
  )
}

const toInfo = (m) => ({
  nameEn: m.nameEn, nameVi: m.nameVi, topic: m.topic, tagsEn: m.tagsEn.join(', '), tagsVi: m.tagsVi.join(', '),
  sourceUrl: m.credit.url, author: m.credit.author, license: m.credit.license, attribution: m.credit.attribution ?? '',
})

// Vẽ và gửi ảnh xem trước cho mô hình vừa tải lên; lỗi thì chỉ cảnh báo
async function uploadPreview(model) {
  try {
    await api.putPreview(model.id, await renderPreview(model.file))
    return null
  } catch (err) {
    return `Chưa tạo được ảnh xem trước (${err.message})`
  }
}

// Hộp thoại tải mô hình lên (5b, F40)
function UploadModal({ onDone, onClose }) {
  const [file, setFile] = useState(null)
  const [info, setInfo] = useState(EMPTY_INFO)
  const [opts, setOpts] = useState({ size: '0.5', sizeAxis: 'height', roles: [] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(e) {
    e.preventDefault()
    if (!file) return setError('Cần chọn tệp .glb')
    if (file.size > 2 * 1024 * 1024) return setError('Tệp mô hình phải dưới 2 MB')
    setBusy(true)
    setError(null)
    const form = new FormData()
    form.append('file', file)
    for (const [k, v] of Object.entries(info)) form.append(k, v)
    form.append('size', opts.size)
    form.append('sizeAxis', opts.sizeAxis)
    form.append('roles', opts.roles.join(','))
    try {
      const r = await api.uploadModel(form)
      const w = await uploadPreview(r.model)
      onDone(r.model, [...r.warnings, ...(w ? [w] : [])])
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const toggleRole = (r) => setOpts({ ...opts, roles: opts.roles.includes(r) ? opts.roles.filter((x) => x !== r) : [...opts.roles, r] })
  return (
    <Modal title="Tải mô hình lên" onClose={onClose} wide>
      <form onSubmit={submit}>
        <label>Tệp mô hình (.glb, dưới 2 MB)
          <input type="file" accept=".glb,model/gltf-binary" required onChange={(e) => setFile(e.target.files[0] ?? null)} />
        </label>
        <InfoFields info={info} set={setInfo} />
        <div className="form-grid">
          <label>Kích thước thực (mét)
            <input type="number" min="0.02" max="5" step="0.01" required value={opts.size} onChange={(e) => setOpts({ ...opts, size: e.target.value })} />
          </label>
          <label>Đo theo
            <select value={opts.sizeAxis} onChange={(e) => setOpts({ ...opts, sizeAxis: e.target.value })}>
              <option value="height">chiều cao</option>
              <option value="longest">chiều dài nhất</option>
            </select>
          </label>
        </div>
        <fieldset>
          <legend>Vai trò khi đặt vật khác (đo tự động)</legend>
          {ROLE_OPTIONS.map(([r, label]) => (
            <label key={r} className="check"><input type="checkbox" checked={opts.roles.includes(r)} onChange={() => toggleRole(r)} /> {label}</label>
          ))}
        </fieldset>
        <p className="muted small">Hệ thống tự chuẩn hoá (đưa gốc toạ độ về tâm đáy, đúng kích thước thực), đo hộp bao, tạo ảnh xem trước và vector ngữ nghĩa.</p>
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>Huỷ</button>
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Đang xử lý…' : 'Tải lên'}</button>
        </div>
      </form>
    </Modal>
  )
}

// Hộp thoại sửa thông tin mô hình (F42)
function EditModal({ model, onDone, onClose }) {
  const [info, setInfo] = useState(toInfo(model))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api.patchModel(model.id, info)
      onDone(r.model, r.warnings)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal title={`Sửa thông tin "${model.nameEn}"`} onClose={onClose} wide>
      <form onSubmit={submit}>
        <InfoFields info={info} set={setInfo} />
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>Huỷ</button>
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button>
        </div>
      </form>
    </Modal>
  )
}

// Màn hình 5 – Thư viện mô hình (F41); phần quản trị (F40, F42) chỉ quản trị viên thấy
export default function LibraryPage() {
  const { user } = useAuth()
  const isAdmin = user.role === 'SYSTEM_ADMIN'
  const [models, setModels] = useState(null)
  const [health, setHealth] = useState(null)
  const [q, setQ] = useState('')
  const [topic, setTopic] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.getModels().then((list) => { setModels(list); setSelectedId(list[0]?.id ?? null) }).catch((err) => setError(err.message))
    if (isAdmin) api.getHealth().then(setHealth).catch(() => {})
  }, [isAdmin])

  const shown = useMemo(() => (models ? filterLibrary(models, q, topic) : []), [models, q, topic])
  const selected = models?.find((m) => m.id === selectedId)

  function replace(model, warnings = []) {
    setModels((list) => (list.some((m) => m.id === model.id) ? list.map((m) => (m.id === model.id ? model : m)) : [...list, model]))
    setSelectedId(model.id)
    setDialog(null)
    setNotice(warnings.length ? warnings.join(' ') : null)
  }

  async function toggleHidden(m) {
    try {
      const r = await api.patchModel(m.id, { isHidden: !m.isHidden })
      replace(r.model, r.warnings)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <main className="library">
      <div className="toolbar">
        <h1>Thư viện mô hình</h1>
        <input type="search" className="search" placeholder="Tìm theo tên tiếng Anh, tiếng Việt…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm mô hình" />
        {isAdmin && <button type="button" className="primary" onClick={() => setDialog({ type: 'upload' })}>+ Tải mô hình lên</button>}
      </div>
      <div className="chips">
        <button type="button" className={`chip ${!topic ? 'active' : ''}`} onClick={() => setTopic(null)}>Tất cả</button>
        {TOPICS.map((t) => <button type="button" key={t} className={`chip ${topic === t ? 'active' : ''}`} onClick={() => setTopic(t)}>{topicVi(t)}</button>)}
        {isAdmin && health && (
          <ul className="health">
            {SERVICES.map(([key, label]) => <li key={key} className={health[key]?.ok ? 'ok' : 'fail'} title={health[key]?.error ?? ''}>{label}</li>)}
          </ul>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="warning">⚠ {notice}</p>}

      <div className="library-body">
        <ul className="library-grid" aria-label="Danh sách mô hình">
          {!models && !error && <li className="muted">Đang tải…</li>}
          {models && <li className="muted small grid-count">{shown.length} mô hình</li>}
          {shown.map((m) => (
            <li key={m.id}>
              <button type="button" className={`model-tile ${m.id === selectedId ? 'active' : ''} ${m.isHidden ? 'hidden-model' : ''}`} onClick={() => setSelectedId(m.id)}>
                <img src={m.preview} alt="" loading="lazy" />
                <span>{m.nameEn}</span>
                <small>{m.nameVi}</small>
                {m.isHidden && <em className="badge muted-badge">Đã ẩn</em>}
              </button>
            </li>
          ))}
        </ul>

        {selected && (
          <section className="library-detail">
            <div className="detail-viewer"><ModelViewer url={selected.file} /></div>
            <h2>{selected.nameEn} <small>{selected.nameVi}</small></h2>
            <dl>
              <dt>Chủ đề</dt><dd>{topicVi(selected.topic)}</dd>
              <dt>Kích thước</dt><dd>{selected.bbox.join(' × ')} m (rộng × cao × sâu)</dd>
              <dt>Thẻ</dt><dd>{[...selected.tagsEn, ...selected.tagsVi].join(', ')}</dd>
              <dt>Đặt vật</dt><dd>{['surface', 'under', 'container'].filter((r) => selected.placement[r]).map((r) => ({ surface: 'đỡ', under: 'gầm', container: 'chứa' })[r]).join(', ') || '—'}</dd>
              <dt>Nguồn</dt><dd><a href={selected.credit.url} target="_blank" rel="noreferrer">{selected.credit.author}</a> · {selected.credit.license}</dd>
              {selected.credit.attribution && <><dt>Ghi công</dt><dd>{selected.credit.attribution}</dd></>}
            </dl>
            {isAdmin && (
              <div className="admin-box">
                {selected.isHidden && <p className="muted small">Mô hình đã ẩn: không dùng cho bài giảng mới, bài giảng cũ vẫn hiển thị (BR08).</p>}
                <div className="row">
                  <button type="button" onClick={() => setDialog({ type: 'edit' })}>Sửa thông tin</button>
                  <button type="button" onClick={() => toggleHidden(selected)}>{selected.isHidden ? 'Hiện lại' : 'Ẩn mô hình'}</button>
                  <button type="button" onClick={async () => { const w = await uploadPreview(selected); setNotice(w ?? 'Đã vẽ lại ảnh xem trước; tải lại trang để thấy ảnh mới.') }}>Vẽ lại ảnh</button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {dialog?.type === 'upload' && <UploadModal onDone={replace} onClose={() => setDialog(null)} />}
      {dialog?.type === 'edit' && selected && <EditModal model={selected} onDone={replace} onClose={() => setDialog(null)} />}
    </main>
  )
}
