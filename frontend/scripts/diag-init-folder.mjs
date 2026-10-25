/** Direct-to-backend diag for initUploadFolder (bypass Vite proxy noise). */
const BASE = process.env.DIAG_API_BASE || 'http://8.130.215.175:8081/api'

async function call(path, { method = 'GET', token, body, headers = {} } = {}) {
  const h = { Accept: 'application/json', ...headers }
  let rawBody
  if (body != null) {
    if (typeof body === 'string' || body instanceof Uint8Array) {
      rawBody = body
    } else {
      h['Content-Type'] = h['Content-Type'] || 'application/json'
      rawBody = JSON.stringify(body)
    }
  }
  if (token) h.token = token
  const res = await fetch(BASE + path, { method, headers: h, body: rawBody })
  const text = await res.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  return { status: res.status, data, text, rawBody }
}

function win(p) {
  return p.replace(/^\.\//, '..\\').replace(/\//g, '\\')
}

function show(label, payload) {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload)
  console.log(`\n=== ${label} ===`)
  console.log('BASE', BASE)
  console.log('request body:', raw)
  return raw
}

const login = await call('/user/login', {
  method: 'POST',
  body: { name: 'Plato_777', password: 'Plato777' },
})
const token = login.data?.data?.token
const userId = login.data?.data?.userId
if (!token) {
  console.log('login failed', login)
  process.exit(1)
}
const stamp = Date.now().toString(36)
console.log('login ok', { userId, stamp })

async function probeInit(label, payload) {
  show(label, payload)
  const t0 = Date.now()
  const initRes = await call('/file/initUploadFolder', { method: 'POST', token, body: payload })
  const ms = Date.now() - t0
  console.log(`init HTTP=${initRes.status} code=${initRes.data?.code} key=${initRes.data?.data} (${ms}ms)`)
  console.log('init response:', typeof initRes.data === 'string' ? initRes.data.slice(0, 300) : JSON.stringify(initRes.data))

  const key = initRes.data?.code === 1 ? String(initRes.data.data) : null
  let rows = null
  let treeHit = null
  let upload = null
  if (key) {
    const statusRes = await call('/file/getUploadedFolderStatus', {
      method: 'POST',
      token,
      body: { uploadKey: key },
    })
    rows = Array.isArray(statusRes.data?.data) ? statusRes.data.data : statusRes.data
    console.log('getUploadedFolderStatus:', JSON.stringify(rows))

    const files = await call('/file/getFiles', { token })
    const trees = files.data?.data?.fileListVOS || []
    const room = trees.find((n) => n.fileName === String(userId))
    const kids = room?.fileListVOS || room?.filesVOS || []
    // try match by stamp in any folder name under room
    const stampToken = stamp
    treeHit = kids.find((n) => String(n.fileName).includes(stampToken))
    console.log(
      'getFiles created folder?',
      Boolean(treeHit),
      treeHit
        ? {
            name: treeHit.fileName,
            is_file: treeHit.is_file,
            kids: (treeHit.fileListVOS || treeHit.filesVOS || []).map((x) => x.fileName),
          }
        : `(room kids: ${kids.map((k) => k.fileName).join(', ')})`,
    )

    const list = Array.isArray(payload) ? payload : payload?.content
    const fileEntry = Array.isArray(list)
      ? list.find((x) => x.is_file === true || x.isFile === true)
      : null
    const filePath = fileEntry?.uploadFilePath || fileEntry?.path
    if (filePath) {
      const up = await fetch(
        `${BASE}/file/uploadFolder?uploadKey=${encodeURIComponent(key)}&filePath=${encodeURIComponent(filePath)}`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            token,
            'Content-Type': 'application/octet-stream',
          },
          body: Buffer.from(`probe-${stamp}`),
        },
      )
      upload = { status: up.status, text: await up.text() }
      console.log('uploadFolder follow-up:', upload.status, upload.text)
    }

    await call('/file/closeUploadFolder', { method: 'POST', token, body: { uploadKey: key } })
  }

  return {
    label,
    initCode: initRes.data?.code,
    hasKey: Boolean(key),
    rowCount: Array.isArray(rows) ? rows.length : rows,
    treeHit: Boolean(treeHit),
    upload: upload ? `${upload.status}:${upload.text.slice(0, 100)}` : '-',
    ms,
  }
}

const summary = []

{
  const base = win(`./files/${userId}/diag1_${stamp}`)
  summary.push(
    await probeInit('1 FE-like is_file + ..\\files\\ (server path)', [
      { is_file: false, uploadFilePath: base },
      { is_file: false, uploadFilePath: `${base}\\sub` },
      { is_file: true, uploadFilePath: `${base}\\a.txt` },
      { is_file: true, uploadFilePath: `${base}\\sub\\b.txt` },
    ]),
  )
}

{
  const base = `./files/${userId}/diag2_${stamp}`
  summary.push(
    await probeInit('2 FE current ./files/ forward slash', [
      { is_file: false, uploadFilePath: base },
      { is_file: false, uploadFilePath: `${base}/sub` },
      { is_file: true, uploadFilePath: `${base}/a.txt` },
      { is_file: true, uploadFilePath: `${base}/sub/b.txt` },
    ]),
  )
}

{
  const base = `../files/${userId}/diag3_${stamp}`
  summary.push(
    await probeInit('3 ../files forward slash', [
      { is_file: false, uploadFilePath: base },
      { is_file: false, uploadFilePath: `${base}/sub` },
      { is_file: true, uploadFilePath: `${base}/a.txt` },
      { is_file: true, uploadFilePath: `${base}/sub/b.txt` },
    ]),
  )
}

{
  const base = win(`./files/${userId}/diag4_${stamp}`)
  summary.push(
    await probeInit('4 isFile camelCase', [
      { isFile: false, uploadFilePath: base },
      { isFile: true, uploadFilePath: `${base}\\a.txt` },
    ]),
  )
}

{
  const base = win(`./files/${userId}/diag5_${stamp}`)
  summary.push(
    await probeInit('5 wrapped {content:[]}', {
      content: [
        { is_file: false, uploadFilePath: base },
        { is_file: true, uploadFilePath: `${base}\\a.txt` },
      ],
    }),
  )
}

{
  const base = win(`./files/${userId}/diag7_${stamp}`)
  summary.push(
    await probeInit('7 files-only (no dir rows)', [
      { is_file: true, uploadFilePath: `${base}\\a.txt` },
    ]),
  )
}

// control single file
{
  const filePath = win(`./files/${userId}/diag6_${stamp}.bin`)
  show('6 control single initUpload', { uploadFilePath: filePath })
  const init = await call('/file/initUpload', { method: 'POST', token, body: { uploadFilePath: filePath } })
  console.log('initUpload:', JSON.stringify(init.data))
  let sizeOk = false
  if (init.data?.code === 1) {
    const size = await call(`/file/getUploadedSize?uploadKey=${encodeURIComponent(init.data.data)}`, {
      token,
    })
    console.log('getUploadedSize:', JSON.stringify(size.data))
    sizeOk = size.data?.code === 1
    await call('/file/closeUpload', { method: 'POST', token, body: { uploadKey: init.data.data } })
  }
  summary.push({
    label: '6 single initUpload control',
    initCode: init.data?.code,
    hasKey: Boolean(init.data?.data),
    rowCount: sizeOk ? 'size-ok' : 'size-fail',
    treeHit: false,
    upload: '-',
    ms: '-',
  })
}

console.log('\n======== SUMMARY ========')
for (const row of summary) {
  console.log(
    `${row.label} | initCode=${row.initCode} key=${row.hasKey} statusRows=${JSON.stringify(row.rowCount)} treeHit=${row.treeHit} upload=${row.upload} ms=${row.ms}`,
  )
}
