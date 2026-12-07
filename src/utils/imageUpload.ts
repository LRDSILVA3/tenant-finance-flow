// Image Upload & Compression Utility for Products (Node.js Backend Storage)
import { api, getBackendOrigin } from '@/services/api';

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  sizeKb: number;
}

/**
 * Comprime uma imagem no navegador utilizando HTML5 Canvas e converte para WebP leve.
 */
export async function compressImage(
  file: File,
  maxWidth = 800,
  maxHeight = 800,
  quality = 0.82,
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo de imagem.'));
    reader.onload = event => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido ou corrompido.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Não foi possível obter contexto 2D para compressão.'));
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const format = 'image/webp';
        canvas.toBlob(
          blob => {
            if (!blob) {
              return reject(new Error('Falha ao gerar blob comprimido.'));
            }
            const dataUrl = canvas.toDataURL(format, quality);
            const sizeKb = Math.round(blob.size / 1024);
            resolve({ blob, dataUrl, sizeKb });
          },
          format,
          quality,
        );
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Envia a foto comprimida em WebP para o servidor Node.js (`/api/uploads/products`),
 * com fallback resiliente em Base64 comprimido caso offline.
 */
export async function uploadProductImage(
  file: File,
  clientId: string,
  productId?: string,
): Promise<{ publicUrl: string; error?: string }> {
  try {
    const { blob, dataUrl } = await compressImage(file, 800, 800, 0.82);

    const safeProdId = productId ? productId.replace(/[^a-zA-Z0-9_-]/g, '') : 'new';
    const fileName = `${Date.now()}_${safeProdId}.webp`;

    const formData = new FormData();
    formData.append('file', blob, fileName);

    try {
      const res = await api.post<{ publicUrl: string }>(
        '/uploads/products',
        formData,
        { clientId },
      );

      if (res?.publicUrl) {
        const origin = getBackendOrigin();
        const fullUrl =
          res.publicUrl.startsWith('http') || !origin
            ? res.publicUrl
            : `${origin}${res.publicUrl}`;
        return { publicUrl: fullUrl };
      }
    } catch (uploadErr) {
      console.warn(
        'Aviso: Falha ao enviar para /api/uploads/products. Usando fallback WebP local:',
        uploadErr,
      );
      return { publicUrl: dataUrl };
    }

    return { publicUrl: dataUrl };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao processar imagem.';
    console.error('Erro no upload da imagem:', err);
    return { publicUrl: '', error: message };
  }
}
