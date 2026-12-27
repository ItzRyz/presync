const PHOTO_SIZE = 320;

/** Memotong bagian tengah menjadi persegi 320px dan mengubahnya ke JPEG kecil. */
export async function toPhotoFile(source: HTMLVideoElement | File): Promise<File> {
    const image = source instanceof File ? await createImageBitmap(source) : source;
    const width = image instanceof HTMLVideoElement ? image.videoWidth : image.width;
    const height = image instanceof HTMLVideoElement ? image.videoHeight : image.height;
    const side = Math.min(width, height);
    if (!side) throw new Error('Kamera belum siap.');

    const canvas = document.createElement('canvas');
    canvas.width = PHOTO_SIZE;
    canvas.height = PHOTO_SIZE;
    canvas
        .getContext('2d')!
        .drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob) throw new Error('Foto tidak bisa diproses.');
    return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
}
