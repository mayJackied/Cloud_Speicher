/**
 * Full live round via Vite proxy, frontend-canonical ../files + forward slashes.
 */
const BASE = process.env.DIAG_API_BASE || 'http://localhost:5173/api'
const MODE = BASE.includes('localhost:5173') ? { 'X-Api-Mode': 'online' } : {}
const results = []
function ok(name, pass, detail = '') {
  results.push({ name, pass: !!pass, detail: String(detail) })
  console.log(`${pass ? 'PASS' : 'FAIL'} - ${name}${detail ? ' | ' + detail : ''}`)
}
async function call(path, { method = 'GET', token, body } = {}) {
  const h = { Accept: 'application/json', ...MODE }
  if (body != null) h['Content-Type'] = 'application/json'
  if (token) h.token = token
  const res = await fetch(BASE + path, {
    method,
    headers: h,
    body: body == null ? undefined : JSON.stringify(body),
  })
  const ct = res.headers.get('content-type') || ''
  let data
  if (ct.includes('json') || res.status >= 400) {
    const text = await res.text()
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  } else {
    data = Buffer.from(await res.arrayBuffer())
  }
  return { status: res.status, data }
}

async function uploadSingle(token, filePath, bytes) {
  const init = await call('/file/initUpload', { method: 'POST', token, body: { uploadFilePath: filePath } })
  if (init.data?.code !== 1) return { ok: false, stage: 'init', detail: init.data }
  const key = init.data.data
  const up = await fetch(
    `${BASE}/file/continuableUploadFile?uploadKey=${encodeURIComponent(key)}&filePath=${encodeURIComponent(filePath)}`,
    {
      method: 'POST',
      headers: { Accept: 'application/json', ...MODE, token, 'Content-Type': 'application/octet-stream' },
      body: bytes,
    },
  )
  const uj = JSON.parse(await up.text())
  const close = await call('/file/closeUpload', { method: 'POST', token, body: { uploadKey: key } })
  return { ok: up.status === 200 && uj.code === 1 && close.data?.code === 1, uj, close }
}

async function download(token, filePath, downloadedSize = 0) {
  return call('/file/downloadFile', {
    method: 'POST',
    token,
    body: {
      downloadFilePath: filePath,
      downloadedSize,
      downloadType: downloadedSize > 0 ? 1 : 0,
    },
  })
}

const login = await call('/user/login', {
  method: 'POST',
  body: { name: 'Plato_777', password: 'Plato777' },
})
const token = login.data?.data?.token
const userId = login.data?.data?.userId
ok('login', login.status === 200 && login.data?.code === 1 && token, `userId=${userId}`)
if (!token) process.exit(1)

const stamp = 'full_' + Date.now().toString(36)
const room = `../files/${userId}`
console.log('MARKER', stamp, 'BASE', BASE)

// 1 multi single upload + download/resume
const files = [
  { path: `${room}/${stamp}_m1.txt`, bytes: Buffer.from(`m1-${stamp}`) },
  { path: `${room}/${stamp}_m2.txt`, bytes: Buffer.from(`m2-${stamp}-xx`) },
  { path: `${room}/${stamp}_m3.bin`, bytes: Buffer.from(`m3-${stamp}-ABCDEF`) },
]
const uploaded = []
for (const f of files) {
  const r = await uploadSingle(token, f.path, f.bytes)
  ok(`upload ${f.path.split('/').pop()}`, r.ok, JSON.stringify(r.uj || r.detail))
  if (r.ok) uploaded.push(f)
}
for (const f of uploaded) {
  const d1 = await download(token, f.path)
  ok(
    `download ${f.path.split('/').pop()}`,
    d1.status === 200 && Buffer.isBuffer(d1.data) && d1.data.equals(f.bytes),
    Buffer.isBuffer(d1.data) ? `bytes=${d1.data.length}` : JSON.stringify(d1.data),
  )
  if (f.bytes.length > 3) {
    const d2 = await download(token, f.path, 3)
    ok(
      `resume ${f.path.split('/').pop()}`,
      d2.status === 200 && Buffer.isBuffer(d2.data) && d2.data.equals(f.bytes.subarray(3)),
      Buffer.isBuffer(d2.data) ? `bytes=${d2.data.length}` : JSON.stringify(d2.data),
    )
  }
}

// visibility
{
  const filesRes = await call('/file/getFiles', { token })
  const trees = filesRes.data?.data?.fileListVOS || []
  const roomNode = trees.find((n) => n.fileName === String(userId))
  const kids = roomNode?.fileListVOS || []
  const names = kids.map((n) => n.fileName)
  const visible = uploaded.every((f) => names.includes(f.path.split('/').pop()))
  ok('getFiles shows uploaded files', filesRes.data?.code === 1 && visible, names.filter((n) => n.includes(stamp)).join(','))
}

// 2 folder batch
const folder = `${room}/${stamp}_folder`
const fA = `${folder}/a.txt`
const fB = `${folder}/sub/b.txt`
const aBytes = Buffer.from(`fa-${stamp}`)
const bBytes = Buffer.from(`fb-${stamp}-YYYY`)
const initF = await call('/file/initUploadFolder', {
  method: 'POST',
  token,
  body: [
    { is_file: false, uploadFilePath: folder },
    { is_file: false, uploadFilePath: `${folder}/sub` },
    { is_file: true, uploadFilePath: fA },
    { is_file: true, uploadFilePath: fB },
  ],
})
const fkey = initF.data?.data
ok('folder init', initF.data?.code === 1 && fkey, JSON.stringify(initF.data))
if (fkey) {
  const st0 = await call('/file/getUploadedFolderStatus', { method: 'POST', token, body: { uploadKey: fkey } })
  const rows0 = Array.isArray(st0.data?.data) ? st0.data.data : []
  ok('folder status non-empty', st0.data?.code === 1 && rows0.length >= 2, `rows=${rows0.length}`)
  for (const [fp, bytes] of [
    [fA, aBytes],
    [fB, bBytes],
  ]) {
    const up = await fetch(
      `${BASE}/file/uploadFolder?uploadKey=${encodeURIComponent(fkey)}&filePath=${encodeURIComponent(fp)}`,
      {
        method: 'POST',
        headers: { Accept: 'application/json', ...MODE, token, 'Content-Type': 'application/octet-stream' },
        body: bytes,
      },
    )
    const uj = JSON.parse(await up.text())
    ok(`folder upload ${fp.split('/').pop()}`, up.status === 200 && uj.code === 1, JSON.stringify(uj))
    const c = await call('/file/closeOneUpload', { method: 'POST', token, body: { uploadKey: fkey, filePath: fp } })
    ok(`folder closeOne ${fp.split('/').pop()}`, c.data?.code === 1, JSON.stringify(c.data))
  }
  const cf = await call('/file/closeUploadFolder', { method: 'POST', token, body: { uploadKey: fkey } })
  ok('folder close', cf.data?.code === 1, JSON.stringify(cf.data))
  const da = await download(token, fA)
  ok('folder dl a', da.status === 200 && Buffer.isBuffer(da.data) && da.data.equals(aBytes))
  const db = await download(token, fB)
  ok('folder dl b', db.status === 200 && Buffer.isBuffer(db.data) && db.data.equals(bBytes))
}

// 3 star
if (uploaded[0]) {
  const add = await call('/file/addStarFile', { method: 'POST', token, body: { starFilePath: uploaded[0].path } })
  ok('addStarFile', add.data?.code === 1 || add.data?.code === 20009, JSON.stringify(add.data))
  const list = await call('/file/getStarredFiles', { method: 'POST', token, body: {} })
  const stars = Array.isArray(list.data?.data) ? list.data.data : []
  const hit = stars.some((s) => String(s.starFilePath || '').includes(stamp) || String(s.starFilePath || '').includes(uploaded[0].path.split('/').pop()))
  ok('getStarredFiles', list.data?.code === 1 && hit, JSON.stringify(list.data))
  const del = await call('/file/deleteStarredFile', { method: 'POST', token, body: { starFilePath: uploaded[0].path } })
  ok('deleteStarredFile', del.data?.code === 1, JSON.stringify(del.data))
}

// 4 share: body must be { link } (LinkDTO) — compare wrong vs right shape
if (uploaded[1]) {
  const share = await call('/file/creatShareLink', {
    method: 'POST',
    token,
    body: { shareFilePath: uploaded[1].path, expireDuration: 24 },
  })
  const shareKey = share.data?.data?.shareKey ?? share.data?.data
  ok('creatShareLink', share.data?.code === 1 && shareKey, JSON.stringify(share.data))
  if (shareKey) {
    // wrong: raw JSON string — expect HTTP 400 / unreadable
    const bad = await fetch(`${BASE}/file/addShareFileByShareLink`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...MODE, token },
      body: JSON.stringify(String(shareKey)),
    })
    ok('claim raw-string rejected (expect 400)', bad.status === 400, `status=${bad.status} body=${(await bad.text()).slice(0, 120)}`)

    // right: LinkDTO { link }
    const claim = await call('/file/addShareFileByShareLink', {
      method: 'POST',
      token,
      body: { link: String(shareKey) },
    })
    ok(
      'claim LinkDTO {link}',
      claim.status === 200 && (claim.data?.code === 1 || claim.data?.code === 20011),
      JSON.stringify(claim.data),
    )
  }
}

// 5 moveFiles (may 404)
{
  const mv = await call('/file/moveFiles', {
    method: 'POST',
    token,
    body: [{ path: uploaded[2]?.path, targetDir: room, fileHandle: 0 }],
  })
  ok(
    'moveFiles deployed',
    mv.status === 200 && mv.data?.code !== undefined && !String(mv.data?.error || '').includes('Not Found'),
    typeof mv.data === 'string' ? mv.data.slice(0, 100) : JSON.stringify(mv.data),
  )
}

// 6 deleteFiles with ../files
{
  const toDelete = [
    ...uploaded.map((f) => ({ path: f.path })),
    { path: fA },
    { path: fB },
    { path: `${folder}/sub` },
    { path: folder },
  ].filter((x) => x.path)
  const del = await call('/file/deleteFiles', { method: 'POST', token, body: toDelete })
  ok('deleteFiles batch', del.data?.code === 1, JSON.stringify(del.data))
}

const failed = results.filter((r) => !r.pass)
console.log('----')
console.log(`FULL ROUND TOTAL ${results.length} PASS ${results.length - failed.length} FAIL ${failed.length}`)
if (failed.length) {
  console.log('FAILED:')
  for (const f of failed) console.log(' -', f.name, '|', f.detail)
}
process.exit(failed.length ? 1 : 0)
