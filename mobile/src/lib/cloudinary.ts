const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || 'jbj12sj2';
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || 'vagas_emprego_marketplace';

type UploadAsset = { uri: string; name?: string; mimeType?: string; type?: string; size?: number };

async function upload(asset: UploadAsset, resource: 'image' | 'auto', folder: string): Promise<{url:string;name:string}> {
  const maxBytes = resource === 'image' ? 10 * 1024 * 1024 : 20 * 1024 * 1024;
  if (typeof asset.size === 'number' && asset.size > maxBytes) throw new Error(resource === 'image' ? 'A imagem excede o limite de 10 MB.' : 'O documento excede o limite de 20 MB.');
  const name = asset.name || asset.uri.split('/').pop() || (resource === 'image' ? 'imagem.jpg' : 'curriculo.pdf');
  const mime = asset.mimeType || asset.type || (name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : resource === 'image' ? 'image/jpeg' : 'application/octet-stream');
  const body = new FormData();
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resource}/upload`;
  const send = async (includeFolder: boolean) => {
    const payload = new FormData();
    payload.append('file', { uri: asset.uri, name, type: mime } as any);
    payload.append('upload_preset', UPLOAD_PRESET);
    if (includeFolder) payload.append('folder', folder);
    const response = await fetch(endpoint, { method: 'POST', body: payload });
    const result = await response.json().catch(() => ({}));
    return { response, result };
  };
  let attempt = await send(true);
  const cloudinaryMessage = String(attempt.result?.error?.message || '');
  if ((!attempt.response.ok || !attempt.result?.secure_url) && /folder|preset.*locked|not allowed.*parameter|unknown parameter/i.test(cloudinaryMessage)) {
    attempt = await send(false);
  }
  if (!attempt.response.ok || !attempt.result?.secure_url) {
    const message = attempt.result?.error?.message || `HTTP ${attempt.response.status}`;
    throw new Error(`Cloudinary recusou o ficheiro (${message}). Confirma se o preset ${UPLOAD_PRESET} permite uploads unsigned de imagens.`);
  }
  return { url: attempt.result.secure_url, name };
}

export async function uploadImage(asset: UploadAsset, folder: 'avatars' | 'community' | 'marketplace' | 'payments' | 'company') {
  return upload(asset, 'image', `cunenevagas/${folder}`);
}

export async function uploadCv(asset: UploadAsset) {
  const ext = (asset.name || asset.uri).toLowerCase();
  if (!/\.(pdf|doc|docx)$/.test(ext)) throw new Error('O currículo deve estar em PDF, DOC ou DOCX.');
  return upload(asset, 'auto', 'cunenevagas/cv');
}
