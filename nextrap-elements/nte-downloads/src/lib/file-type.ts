// Die URL-Extension bestimmt Dateityp und Bootstrap-Icon ohne HTTP-Request.
const groups = [
  { kind: 'pdf', icon: 'file-earmark-pdf', extensions: ['pdf'] },
  { kind: 'document', icon: 'file-earmark-word', extensions: ['doc', 'docx', 'odt', 'rtf'] },
  { kind: 'spreadsheet', icon: 'file-earmark-spreadsheet', extensions: ['xls', 'xlsx', 'csv', 'ods'] },
  { kind: 'presentation', icon: 'file-earmark-ppt', extensions: ['ppt', 'pptx', 'odp'] },
  { kind: 'image', icon: 'file-earmark-image', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'avif', 'bmp', 'tif', 'tiff', 'ico'] },
  { kind: 'archive', icon: 'file-earmark-zip', extensions: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2'] },
  { kind: 'audio', icon: 'file-earmark-music', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'] },
  { kind: 'video', icon: 'file-earmark-play', extensions: ['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v'] },
  { kind: 'text', icon: 'file-earmark-text', extensions: ['txt', 'md', 'log'] },
];

export function resolveFileType(anchor: HTMLAnchorElement) {
  const extension = anchor.pathname.match(/\.([a-z0-9]+)$/i)?.[1] ?? '';
  const type = (anchor.getAttribute('data-type')?.trim() || extension).toUpperCase();
  const group = groups.find(({ extensions }) => extensions.includes(type.toLowerCase()));

  return {
    type,
    kind: group?.kind ?? 'file',
    icon: group?.icon ?? 'file-earmark',
  };
}
