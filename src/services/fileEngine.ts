import JSZip from 'jszip';
import {
  ArchiveEntryItem,
  ArchiveFormat,
  BreadcrumbSegment,
  ExplorerSource,
  FileNode,
  PaneState,
  ScopedStorageConfig,
  SmbShareConfig,
  StorageVolumeInfo,
} from '../types/explorer';
import { INTERNAL_STORAGE_ROOT, SD_CARD_ROOT } from '../data/seedFilesystem';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${value >= 100 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

export function formatDateShort(ms: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function detectArchiveFormat(filename: string): ArchiveFormat | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.zip')) return 'zip';
  if (lower.endsWith('.tar.gz') || lower.endsWith('.tgz')) return 'gz';
  if (lower.endsWith('.tar')) return 'tar';
  if (lower.endsWith('.gz')) return 'gz';
  if (lower.endsWith('.7z')) return '7z';
  return null;
}

export function isArchiveNode(node: FileNode): boolean {
  return !node.isDirectory && detectArchiveFormat(node.name) !== null;
}

export function isPathRestricted(
  path: string,
  source: ExplorerSource,
  permissions: ScopedStorageConfig
): { restricted: boolean; reason?: string; readOnly: boolean } {
  if (source === 'root' || path === '/' || path.startsWith('/system') || path.startsWith('/vendor') || path.startsWith('/proc')) {
    return {
      restricted: false,
      readOnly: !permissions.rootAccessGranted,
      reason: permissions.rootAccessGranted
        ? 'Root RW mounted (su)'
        : 'System partition · Read-only fallback (unrooted)',
    };
  }

  if (source === 'archive') {
    return { restricted: false, readOnly: true, reason: 'In-place archive browser · Read-only' };
  }

  if (path.startsWith(`${INTERNAL_STORAGE_ROOT}/Android/data`) || path.startsWith(`${INTERNAL_STORAGE_ROOT}/Android/obb`)) {
    if (!permissions.safAndroidDataGranted) {
      return {
        restricted: true,
        readOnly: true,
        reason: 'Android 11+ Scoped Storage blocks direct access to Android/data. Grant SAF DocumentTree access.',
      };
    }
  }

  if (path.startsWith(SD_CARD_ROOT) && !permissions.manageExternalStorageGranted && !permissions.safSdCardGranted) {
    return {
      restricted: true,
      readOnly: true,
      reason: 'Removable SD card requires All Files Access or SAF DocumentTree permission.',
    };
  }

  if (!permissions.manageExternalStorageGranted && source === 'local') {
    return {
      restricted: false,
      readOnly: true,
      reason: 'Read-only preview · Grant MANAGE_EXTERNAL_STORAGE to modify local files',
    };
  }

  return { restricted: false, readOnly: false };
}

export function computeBreadcrumbs(pane: PaneState, smbShares: SmbShareConfig[]): BreadcrumbSegment[] {
  if (pane.source === 'archive' && pane.activeArchivePath) {
    const archiveName = pane.activeArchivePath.split('/').pop() || 'Archive';
    const crumbs: BreadcrumbSegment[] = [
      { label: archiveName, path: '', source: 'archive' },
    ];
    if (pane.activeArchiveInnerPath) {
      let acc = '';
      for (const part of pane.activeArchiveInnerPath.split('/').filter(Boolean)) {
        acc = acc ? `${acc}/${part}` : part;
        crumbs.push({ label: part, path: acc, source: 'archive' });
      }
    }
    return crumbs;
  }

  if (pane.source === 'smb') {
    const share = smbShares.find((s) => s.id === pane.activeSmbShareId);
    if (!share) return [{ label: 'SMB Share', path: pane.currentPath, source: 'smb' }];
    const crumbs: BreadcrumbSegment[] = [
      { label: `${share.host}/${share.shareName}`, path: share.rootPath, source: 'smb' },
    ];
    const rel = pane.currentPath.slice(share.rootPath.length).replace(/^\/+/, '');
    let acc = share.rootPath;
    for (const part of rel.split('/').filter(Boolean)) {
      acc = `${acc}/${part}`;
      crumbs.push({ label: part, path: acc, source: 'smb' });
    }
    return crumbs;
  }

  if (pane.source === 'root') {
    if (pane.currentPath === '/') return [{ label: '/', path: '/', source: 'root' }];
    const crumbs: BreadcrumbSegment[] = [{ label: '/', path: '/', source: 'root' }];
    let acc = '';
    for (const part of pane.currentPath.split('/').filter(Boolean)) {
      acc = `${acc}/${part}`;
      crumbs.push({ label: part, path: acc, source: 'root' });
    }
    return crumbs;
  }

  if (pane.currentPath.startsWith(SD_CARD_ROOT)) {
    const crumbs: BreadcrumbSegment[] = [{ label: 'SD Card', path: SD_CARD_ROOT, source: 'local' }];
    const rel = pane.currentPath.slice(SD_CARD_ROOT.length).replace(/^\/+/, '');
    let acc = SD_CARD_ROOT;
    for (const part of rel.split('/').filter(Boolean)) {
      acc = `${acc}/${part}`;
      crumbs.push({ label: part, path: acc, source: 'local' });
    }
    return crumbs;
  }

  const crumbs: BreadcrumbSegment[] = [{ label: 'Internal', path: INTERNAL_STORAGE_ROOT, source: 'local' }];
  const rel = pane.currentPath.slice(INTERNAL_STORAGE_ROOT.length).replace(/^\/+/, '');
  let acc = INTERNAL_STORAGE_ROOT;
  for (const part of rel.split('/').filter(Boolean)) {
    acc = `${acc}/${part}`;
    crumbs.push({ label: part, path: acc, source: 'local' });
  }
  return crumbs;
}

export function computeStorageVolume(nodes: FileNode[], pane: PaneState): StorageVolumeInfo {
  if (pane.source === 'smb') {
    const smbUsed = nodes
      .filter((n) => n.source === 'smb' && n.smbShareId === pane.activeSmbShareId && !n.isDirectory)
      .reduce((sum, n) => sum + n.sizeBytes, 0);
    const total = 2 * 1024 * 1024 * 1024 * 1024; // 2 TB NAS
    const used = 640 * 1024 * 1024 * 1024 + smbUsed;
    return {
      label: 'LAN SMB Share',
      totalBytes: total,
      usedBytes: used,
      freeBytes: total - used,
    };
  }

  if (pane.source === 'root') {
    const total = 12 * 1024 * 1024 * 1024;
    const used = 9.4 * 1024 * 1024 * 1024;
    return {
      label: 'System Root Partition',
      totalBytes: total,
      usedBytes: used,
      freeBytes: total - used,
    };
  }

  if (pane.currentPath.startsWith(SD_CARD_ROOT)) {
    const sdUsed = nodes
      .filter((n) => n.path.startsWith(SD_CARD_ROOT) && !n.isDirectory)
      .reduce((sum, n) => sum + n.sizeBytes, 0);
    const total = 64 * 1024 * 1024 * 1024;
    const used = 18.4 * 1024 * 1024 * 1024 + sdUsed;
    return {
      label: 'SD Card (9C33-6BBD)',
      totalBytes: total,
      usedBytes: used,
      freeBytes: total - used,
    };
  }

  const localUsed = nodes
    .filter((n) => n.path.startsWith(INTERNAL_STORAGE_ROOT) && !n.isDirectory)
    .reduce((sum, n) => sum + n.sizeBytes, 0);
  const total = 128 * 1024 * 1024 * 1024;
  const used = 79.2 * 1024 * 1024 * 1024 + localUsed;
  return {
    label: 'Internal Storage',
    totalBytes: total,
    usedBytes: used,
    freeBytes: total - used,
  };
}

export async function parseZipEntriesFromBase64(zipBase64: string): Promise<ArchiveEntryItem[]> {
  const zip = await JSZip.loadAsync(zipBase64, { base64: true });
  const items: ArchiveEntryItem[] = [];
  for (const [relativePath, entry] of Object.entries(zip.files)) {
    const cleanPath = relativePath.replace(/\/+$/, '');
    if (!cleanPath) continue;
    const isDir = entry.dir;
    let textContent: string | undefined;
    let size = 0;
    if (!isDir) {
      const uint8 = await entry.async('uint8array');
      size = uint8.byteLength;
      if (size < 64_000 && /\.(txt|md|json|kt|xml|svg|csv|log|yaml|yml)$/i.test(cleanPath)) {
        textContent = await entry.async('string');
      }
    }
    items.push({
      name: cleanPath.split('/').pop() || cleanPath,
      path: cleanPath,
      isDirectory: isDir,
      sizeBytes: size,
      modifiedMillis: entry.date.getTime(),
      content: textContent,
    });
  }
  return items;
}

export function listArchiveVirtualEntries(
  archiveEntries: ArchiveEntryItem[],
  archivePath: string,
  innerPath: string
): FileNode[] {
  const prefix = innerPath.replace(/^\/+|\/+$/g, '');
  const map = new Map<string, FileNode>();

  for (const item of archiveEntries) {
    const normalized = item.path.replace(/^\/+|\/+$/g, '');
    if (!normalized) continue;
    if (prefix && !normalized.startsWith(`${prefix}/`)) continue;

    const rel = prefix ? normalized.slice(prefix.length + 1) : normalized;
    const parts = rel.split('/');
    const childName = parts[0];
    const childPath = prefix ? `${prefix}/${childName}` : childName;
    const isVirtualDir = parts.length > 1 || item.isDirectory;

    if (!map.has(childPath)) {
      map.set(childPath, {
        id: `archive:${archivePath}::${childPath}`,
        name: childName,
        path: childPath,
        parentPath: prefix,
        isDirectory: isVirtualDir,
        sizeBytes: isVirtualDir ? 0 : item.sizeBytes,
        lastModifiedMillis: item.modifiedMillis,
        isReadOnly: true,
        mimeType: isVirtualDir ? 'inode/directory' : guessMimeType(childName),
        source: 'local',
        content: isVirtualDir ? undefined : item.content,
      });
    }
  }

  return Array.from(map.values());
}

export async function createZipNodeFromSelection(
  allNodes: FileNode[],
  selectedNodes: FileNode[],
  targetDir: string,
  zipFileName: string,
  targetSource: 'local' | 'smb',
  smbShareId?: string
): Promise<FileNode> {
  const zip = new JSZip();
  const entriesMeta: ArchiveEntryItem[] = [];
  const now = Date.now();

  const addNodeToZip = (node: FileNode, relPrefix: string) => {
    const entryPath = relPrefix ? `${relPrefix}/${node.name}` : node.name;
    if (node.isDirectory) {
      zip.folder(entryPath);
      entriesMeta.push({
        name: node.name,
        path: entryPath,
        isDirectory: true,
        sizeBytes: 0,
        modifiedMillis: node.lastModifiedMillis,
      });
      const children = allNodes.filter((n) => n.parentPath === node.path && n.source === node.source);
      children.forEach((child) => addNodeToZip(child, entryPath));
    } else {
      const payload = node.content ?? `Binary placeholder for ${node.name} (${node.sizeBytes} bytes)`;
      zip.file(entryPath, payload);
      entriesMeta.push({
        name: node.name,
        path: entryPath,
        isDirectory: false,
        sizeBytes: payload.length,
        modifiedMillis: node.lastModifiedMillis,
        content: node.content,
      });
    }
  };

  selectedNodes.forEach((node) => addNodeToZip(node, ''));

  const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
  const byteLength = Math.floor((base64.length * 3) / 4);
  const safeName = zipFileName.toLowerCase().endsWith('.zip') ? zipFileName : `${zipFileName}.zip`;
  const fullPath = `${targetDir}/${safeName}`;

  return {
    id: `${targetSource}:${fullPath}`,
    name: safeName,
    path: fullPath,
    parentPath: targetDir,
    isDirectory: false,
    sizeBytes: byteLength,
    lastModifiedMillis: now,
    mimeType: 'application/zip',
    source: targetSource,
    smbShareId,
    zipBase64: base64,
    archiveEntries: entriesMeta,
  };
}

export async function extractArchiveToNodes(
  archiveNode: FileNode,
  destDirPath: string,
  destSource: 'local' | 'smb',
  smbShareId?: string
): Promise<FileNode[]> {
  let entries = archiveNode.archiveEntries ?? [];
  if (archiveNode.zipBase64 && entries.length === 0) {
    entries = await parseZipEntriesFromBase64(archiveNode.zipBase64);
  }

  const baseFolderName = archiveNode.name.replace(/\.(tar\.gz|tgz|zip|tar|gz|7z)$/i, '') || 'extracted';
  const extractRoot = `${destDirPath}/${baseFolderName}`;
  const now = Date.now();
  const created = new Map<string, FileNode>();

  created.set(extractRoot, {
    id: `${destSource}:${extractRoot}`,
    name: baseFolderName,
    path: extractRoot,
    parentPath: destDirPath,
    isDirectory: true,
    sizeBytes: 0,
    lastModifiedMillis: now,
    mimeType: 'inode/directory',
    source: destSource,
    smbShareId,
  });

  for (const item of entries) {
    const cleanRel = item.path.replace(/^\/+|\/+$/g, '');
    if (!cleanRel) continue;
    const parts = cleanRel.split('/');
    let runningParent = extractRoot;

    // Ensure intermediate folders exist
    for (let i = 0; i < parts.length - (item.isDirectory ? 0 : 1); i++) {
      const folderName = parts[i];
      const folderPath = `${runningParent}/${folderName}`;
      if (!created.has(folderPath)) {
        created.set(folderPath, {
          id: `${destSource}:${folderPath}`,
          name: folderName,
          path: folderPath,
          parentPath: runningParent,
          isDirectory: true,
          sizeBytes: 0,
          lastModifiedMillis: item.modifiedMillis || now,
          mimeType: 'inode/directory',
          source: destSource,
          smbShareId,
        });
      }
      runningParent = folderPath;
    }

    if (!item.isDirectory) {
      const fileName = parts[parts.length - 1];
      const filePath = `${runningParent}/${fileName}`;
      created.set(filePath, {
        id: `${destSource}:${filePath}`,
        name: fileName,
        path: filePath,
        parentPath: runningParent,
        isDirectory: false,
        sizeBytes: item.sizeBytes,
        lastModifiedMillis: item.modifiedMillis || now,
        mimeType: guessMimeType(fileName),
        source: destSource,
        smbShareId,
        content: item.content,
      });
    }
  }

  return Array.from(created.values());
}

export function getDescendantNodes(allNodes: FileNode[], rootNode: FileNode): FileNode[] {
  if (!rootNode.isDirectory) return [rootNode];
  const prefix = rootNode.path === '/' ? '/' : `${rootNode.path}/`;
  return allNodes.filter(
    (n) =>
      n.source === rootNode.source &&
      (n.path === rootNode.path || n.path.startsWith(prefix))
  );
}

export function guessMimeType(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'zip':
      return 'application/zip';
    case 'tar':
      return 'application/x-tar';
    case 'gz':
    case 'tgz':
      return 'application/gzip';
    case '7z':
      return 'application/x-7z-compressed';
    case 'kt':
    case 'kts':
      return 'text/x-kotlin';
    case 'md':
      return 'text/markdown';
    case 'json':
      return 'application/json';
    case 'txt':
    case 'log':
    case 'prop':
      return 'text/plain';
    case 'svg':
      return 'image/svg+xml';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'mp4':
      return 'video/mp4';
    case 'mp3':
      return 'audio/mpeg';
    case 'flac':
      return 'audio/flac';
    case 'apk':
      return 'application/vnd.android.package-archive';
    default:
      return 'application/octet-stream';
  }
}

export function triggerBrowserDownload(node: FileNode) {
  let blob: Blob;
  if (node.zipBase64) {
    const binary = atob(node.zipBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    blob = new Blob([bytes], { type: 'application/zip' });
  } else {
    const text =
      node.content ??
      `Galactic Explorer Offline Export\nFile: ${node.name}\nPath: ${node.path}\nSize: ${node.sizeBytes} bytes`;
    blob = new Blob([text], { type: node.mimeType || 'text/plain' });
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = node.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
