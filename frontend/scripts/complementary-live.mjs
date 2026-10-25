/**
 * Complementary live checks via Vite proxy (frontend-exact ./files paths).
 * Covers: multi single-file upload, folder batch, multi download, deleteFiles,
 * share link, star, moveFiles (if present).
 */
const BASE = process.env.DIAG_API_BASE || 'http://localhost:5173/api'
const MODE_HEADERS = BASE.includes('localhost:5173') ? { 'X-Api-Mode': 'online' } : {}

const results = []
function ok(name, pass, detail = '') {
  results.push({ name, pass: !!pass, detail: String(detail) })
  console.log(`${pass ? 'PASS' : 'FAIL'} - ${name}${detail ? ' | ' + detail : ''}`)
}

async function call(path, { method = 'GET', token, body, raw, headers = {} } = {}) {
  const h = { Accept: 'application/json', ...MODE_HEADERS, ...headers }
  let rawBody
  if (raw != null) {
    rawBody = raw
  } else if (body != null) {
    h['Content-Type'] = 'application/json'
    rawBody = JSON.stringify(body)
  }
  if (token) h.token = token
  const res = await fetch(BASE + path, { method, headers: h, body: rawBody })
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
  const init = await call('/file/initUpload', {
    method: 'POST',
    token,
    body: { uploadFilePath: filePath },
  })
  if (init.data?.code !== 1) return { ok: false, stage: 'init', init }
  const key = init.data.data
  const up = await fetch(
    `${BASE}/file/continuableUploadFile?uploadKey=${encodeURIComponent(key)}&filePath=${encodeURIComponent(filePath)}`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        ...MODE_HEADERS,
        token,
        'Content-Type': 'application/octet-stream',
      },
      body: bytes,
    },
  )
  const upj = JSON.parse(await up.text())
  const close = await call('/file/closeUpload', { method: 'POST', token, body: { uploadKey: key } })
  return { ok: up.status === 200 && upj.code === 1 && close.data?.code === 1, upj, close, key }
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
if (!token) {
  process.exit(1)
}

const stamp = 'comp_' + Date.now().toString(36)
const room = `./files/${userId}`
console.log('MARKER', stamp, 'BASE', BASE)

// --- 1) multi single-file upload (simulates multi-select enqueue) ---
const files = [
  { path: `${room}/${stamp}_m1.txt`, bytes: Buffer.from(`m1-${stamp}`) },
  { path: `${room}/${stamp}_m2.txt`, bytes: Buffer.from(`m2-${stamp}-longer`) },
  { path: `${room}/${stamp}_m3.bin`, bytes: Buffer.from(`m3-${stamp}-ABCDEFGH`) },
]
const uploaded = []
for (const f of files) {
  const r = await uploadSingle(token, f.path, f.bytes)
  ok(`multi single upload ${f.path.split('/').pop()}`, r.ok, JSON.stringify(r.upj || r.init?.data))
  if (r.ok) uploaded.push(f)
}

// --- 2) multi download + resume ---
for (const f of uploaded) {
  const d1 = await download(token, f.path, 0)
  const fullOk = Buffer.isBuffer(d1.data) && d1.data.equals(f.bytes)
  ok(`download ${f.path.split('/').pop()}`, d1.status === 200 && fullOk, Buffer.isBuffer(d1.data) ? `bytes=${d1.data.length}` : JSON.stringify(d1.data))
  if (f.bytes.length > 3) {
    const d2 = await download(token, f.path, 3)
    const resumeOk = Buffer.isBuffer(d2.data) && d2.data.equals(f.bytes.subarray(3))
    ok(`download resume ${f.path.split('/').pop()}`, d2.status === 200 && resumeOk, Buffer.isBuffer(d2.data) ? `bytes=${d2.data.length}` : JSON.stringify(d2.data))
  }
}

// --- 3) folder batch upload (frontend-exact) ---
const folder = `${room}/${stamp}_folder`
const fA = `${folder}/a.txt`
const fB = `${folder}/sub/b.txt`
const aBytes = Buffer.from(`fa-${stamp}`)
const bBytes = Buffer.from(`fb-${stamp}-XXXX`)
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
ok('folder initUploadFolder', initF.data?.code === 1 && fkey, JSON.stringify(initF.data))
if (fkey) {
  const st0 = await call('/file/getUploadedFolderStatus', { method: 'POST', token, body: { uploadKey: fkey } })
  const rows0 = Array.isArray(st0.data?.data) ? st0.data.data : []
  ok('folder status after init (non-empty)', st0.data?.code === 1 && rows0.length >= 2, `rows=${rows0.length}`)

  for (const [fp, bytes] of [
    [fA, aBytes],
    [fB, bBytes],
  ]) {
    const up = await fetch(
      `${BASE}/file/uploadFolder?uploadKey=${encodeURIComponent(fkey)}&filePath=${encodeURIComponent(fp)}`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...MODE_HEADERS,
          token,
          'Content-Type': 'application/octet-stream',
        },
        body: bytes,
      },
    )
    const text = await up.text()
    let uj
    try {
      uj = JSON.parse(text)
    } catch {
      uj = text
    }
    ok(`folder upload ${fp.split('/').pop()}`, up.status === 200 && uj.code === 1, JSON.stringify(uj))
    const c = await call('/file/closeOneUpload', { method: 'POST', token, body: { uploadKey: fkey, filePath: fp } })
    ok(`folder closeOne ${fp.split('/').pop()}`, c.data?.code === 1, JSON.stringify(c.data))
  }
  const cf = await call('/file/closeUploadFolder', { method: 'POST', token, body: { uploadKey: fkey } })
  ok('folder closeUploadFolder', cf.data?.code === 1, JSON.stringify(cf.data))

  const da = await download(token, fA)
  ok('folder download a.txt', da.status === 200 && Buffer.isBuffer(da.data) && da.data.equals(aBytes), Buffer.isBuffer(da.data) ? `bytes=${da.data.length}` : JSON.stringify(da.data))
  const db = await download(token, fB)
  ok('folder download b.txt', db.status === 200 && Buffer.isBuffer(db.data) && db.data.equals(bBytes), Buffer.isBuffer(db.data) ? `bytes=${db.data.length}` : JSON.stringify(db.data))
}

// --- 4) star ---
if (uploaded[0]) {
  const add = await call('/file/addStarFile', { method: 'POST', token, body: { starFilePath: uploaded[0].path } })
  ok('addStarFile', add.data?.code === 1 || add.data?.code === 20009, JSON.stringify(add.data))
  const list = await call('/file/getStarredFiles', { method: 'POST', token, body: {} })
  const stars = Array.isArray(list.data?.data) ? list.data.data : []
  const hit = stars.some((s) => String(s.starFilePath || '').includes(stamp))
  ok('getStarredFiles contains upload', list.data?.code === 1 && hit, `count=${stars.length}`)
  const del = await call('/file/deleteStarredFile', { method: 'POST', token, body: { starFilePath: uploaded[0].path } })
  ok('deleteStarredFile', del.data?.code === 1, JSON.stringify(del.data))
}

// --- 5) share link ---
if (uploaded[1]) {
  const share = await call('/file/creatShareLink', {
    method: 'POST',
    token,
    body: { shareFilePath: uploaded[1].path, expireDuration: 24 },
  })
  const shareKey = share.data?.data?.shareKey ?? share.data?.data
  ok('creatShareLink', share.data?.code === 1 && shareKey, JSON.stringify(share.data))
  if (share.data?.code === 1 && shareKey) {
    const claimRes = await fetch(`${BASE}/file/addShareFileByShareLink`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...MODE_HEADERS,
        token,
      },
      body: JSON.stringify(String(shareKey)),
    })
    const claimText = await claimRes.text()
    let claim
    try {
      claim = JSON.parse(claimText)
    } catch {
      claim = claimText
    }
    ok(
      'addShareFileByShareLink',
      claimRes.status === 200 && (claim.code === 1 || claim.code === 20011),
      JSON.stringify(claim),
    )
  }
}

// --- 6) moveFiles (may be undeployed) ---
if (uploaded[2]) {
  const destDir = `${room}/${stamp}_movedest`
  await call('/file/addFile', { method: 'POST', token, body: { path: destDir, is_file: false } })
  const mv = await call('/file/moveFiles', {
    method: 'POST',
    token,
    body: [{ path: uploaded[2].path, targetDir: destDir, fileHandle: 0 }],
  })
  const moveOk =
    mv.status === 200 && (mv.data?.code === 1 || (typeof mv.data === 'object' && mv.data !== null && 'code' in mv.data))
  ok(
    'moveFiles endpoint',
    moveOk && mv.data?.code !== undefined && mv.status !== 404,
    typeof mv.data === 'string' ? mv.data.slice(0, 120) : JSON.stringify(mv.data),
  )
  if (mv.data?.code === 1) {
    uploaded[2] = { ...uploaded[2], path: `${destDir}/${stamp}_m3.bin` }
  }
}

// --- 7) batch deleteFiles ---
const toDelete = [
  ...uploaded.map((f) => ({ path: f.path })),
  { path: fA },
  { path: fB },
  { path: `${folder}/sub` },
  { path: folder },
].filter((x) => x.path)
const del = await call('/file/deleteFiles', { method: 'POST', token, body: toDelete })
ok('deleteFiles batch', del.data?.code === 1, JSON.stringify(del.data))

const failed = results.filter((r) => !r.pass)
console.log('----')
console.log(`COMPLEMENTARY TOTAL ${results.length} PASS ${results.length - failed.length} FAIL ${failed.length}`)
if (failed.length) {
  console.log('FAILED:')
  for (const f of failed) console.log(' -', f.name, f.detail)
}
process.exit(failed.length ? 1 : 0)
