export function fileToDataUrl(file: File, maxSize = 1_200_000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Choose an image file.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.onload = () => {
      const original = String(reader.result || '');
      if (original.length <= maxSize) return resolve(original);
      const image = new Image();
      image.onerror = () => reject(new Error('The image could not be processed.'));
      image.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('Image compression is unavailable.'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        let data = canvas.toDataURL('image/jpeg', 0.78);
        if (data.length > maxSize) data = canvas.toDataURL('image/jpeg', 0.58);
        resolve(data);
      };
      image.src = original;
    };
    reader.readAsDataURL(file);
  });
}
