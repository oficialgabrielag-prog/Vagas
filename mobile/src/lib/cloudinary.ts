import * as FileSystem from 'expo-file-system/legacy';

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || 'jbj12sj2';
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || 'vagas_emprego_marketplace';

type UploadAsset = { uri: string; name?: string; mimeType?: string; type?: string };

async function upload(asset: UploadAsset, resource: 'image' | 'auto', folder: string): Promise<{url:string;name:string}> {
  const info = await FileSystem.getInfoAsync(asset.uri);
  if (!info.exists) throw new Error('O ficheiro seleccionado já não está disponível.');
  const maxBytes = resource === 'image' ? 10 * 1024 * 1024 : 20 * 1024 * 1024;
  if (typeof info.size === 'number' && info.size > maxBytes) throw new Error(resource === 'image' ? 'A imagem excede o limite de 10 MB.' : 'O documento excede o limite de 20 MB.');
  const name = asset.name || asset.uri.split('/').pop() || (resource === 'image' ? 'imagem.jpg' : 'curriculo.pdf');
  const mime = asset.mimeType || asset.type || (name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : resource === 'image' ? 'image/jpeg' : 'application/octet-stream');
  const body = new FormData();
  body.append('file', { uri: asset.uri, name, type: mime } as any);
  body.append('upload_preset', UPLOAD_PRESET);
  body.append('folder', folder);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resource}/upload`, { method: 'POST', body });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url) throw new Error(result?.error?.message || 'O envio para o Cloudinary falhou. Verifica a ligação e tenta novamente.');
  return { url: result.secure_url, name };
}

export async function uploadImage(asset: UploadAsset, folder: 'avatars' | 'community' | 'marketplace') {
  return upload(asset, 'image', `cunenevagas/${folder}`);
}

export async function uploadCv(asset: UploadAsset) {
  const ext = (asset.name || asset.uri).toLowerCase();
  if (!/\.(pdf|doc|docx)$/.test(ext)) throw new Error('O currículo deve estar em PDF, DOC ou DOCX.');
  return upload(asset, 'auto', 'cunenevagas/cv');
}
