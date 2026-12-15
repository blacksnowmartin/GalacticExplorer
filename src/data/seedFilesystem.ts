import { FileNode, SmbShareConfig } from '../types/explorer';

const NOW = 1797350400000; // Dec 15, 2026 baseline timestamp
const HOUR = 3_600_000;
const DAY = 86_400_000;

function dir(
  path: string,
  source: 'local' | 'root' | 'smb' = 'local',
  opts: Partial<FileNode> = {}
): FileNode {
  const clean = path === '/' ? '/' : path.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  const name = clean === '/' ? '/' : clean.slice(idx + 1);
  const parentPath = clean === '/' ? '' : idx <= 0 ? '/' : clean.slice(0, idx);
  return {
    id: `${source}:${clean}`,
    name,
    path: clean,
    parentPath,
    isDirectory: true,
    sizeBytes: 0,
    lastModifiedMillis: opts.lastModifiedMillis ?? NOW - 2 * DAY,
    isHidden: name.startsWith('.'),
    isReadOnly: opts.isReadOnly ?? source === 'root',
    mimeType: 'inode/directory',
    source,
    ...opts,
  };
}

function file(
  path: string,
  sizeBytes: number,
  mimeType: string,
  source: 'local' | 'root' | 'smb' = 'local',
  opts: Partial<FileNode> = {}
): FileNode {
  const clean = path.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  const name = clean.slice(idx + 1);
  const parentPath = idx <= 0 ? '/' : clean.slice(0, idx);
  return {
    id: `${source}:${clean}`,
    name,
    path: clean,
    parentPath,
    isDirectory: false,
    sizeBytes,
    lastModifiedMillis: opts.lastModifiedMillis ?? NOW - 6 * HOUR,
    isHidden: name.startsWith('.'),
    isReadOnly: opts.isReadOnly ?? source === 'root',
    mimeType,
    source,
    ...opts,
  };
}

export const INTERNAL_STORAGE_ROOT = '/storage/emulated/0';
export const SD_CARD_ROOT = '/storage/9C33-6BBD';

export const INITIAL_SMB_SHARES: SmbShareConfig[] = [
  {
    id: 'smb-mediavault',
    label: 'MediaVault (NAS)',
    host: '192.168.1.10',
    shareName: 'MediaVault',
    username: 'martin',
    domain: 'WORKGROUP',
    rootPath: 'smb://192.168.1.10/MediaVault',
  },
  {
    id: 'smb-workstation',
    label: 'Linux Workstation',
    host: '192.168.1.24',
    shareName: 'DevShare',
    username: 'guest',
    domain: 'WORKGROUP',
    rootPath: 'smb://192.168.1.24/DevShare',
  },
];

export const INITIAL_FILESYSTEM_NODES: FileNode[] = [
  // Local Internal Storage Roots
  dir('/storage/emulated/0'),
  dir('/storage/emulated/0/Documents', 'local', { lastModifiedMillis: NOW - 1 * DAY }),
  dir('/storage/emulated/0/Downloads', 'local', { lastModifiedMillis: NOW - 2 * HOUR }),
  dir('/storage/emulated/0/DCIM', 'local', { lastModifiedMillis: NOW - 3 * DAY }),
  dir('/storage/emulated/0/DCIM/Camera', 'local', { lastModifiedMillis: NOW - 5 * HOUR }),
  dir('/storage/emulated/0/Music', 'local', { lastModifiedMillis: NOW - 7 * DAY }),
  dir('/storage/emulated/0/Android', 'local', { lastModifiedMillis: NOW - 14 * DAY }),
  dir('/storage/emulated/0/Android/data', 'local', { lastModifiedMillis: NOW - 14 * DAY }),
  dir('/storage/emulated/0/Android/data/com.galactic.explorer', 'local', { lastModifiedMillis: NOW - 1 * HOUR }),
  dir('/storage/emulated/0/Projects', 'local', { lastModifiedMillis: NOW - 4 * HOUR }),
  dir('/storage/emulated/0/Projects/GalacticExplorer', 'local', { lastModifiedMillis: NOW - 4 * HOUR }),
  file('/storage/emulated/0/.galactic_cache', 18432, 'application/octet-stream', 'local', { isHidden: true }),

  // Documents
  file('/storage/emulated/0/Documents/architecture_notes.md', 2480, 'text/markdown', 'local', {
    lastModifiedMillis: NOW - 3 * HOUR,
    content: `# Galactic Explorer Architecture\n\n- **UI**: Jetpack Compose + Material Design 3 Dynamic Color\n- **Storage**: java.nio.file + SAF DocumentFile bridge\n- **Archives**: java.util.zip + Apache Commons Compress (.zip, .tar, .gz, .7z)\n- **LAN**: smbj (SMB2/3) + Embedded Ktor CIO HTTP Server\n\nZero internet permissions required for core operations.`,
  }),
  file('/storage/emulated/0/Documents/storage_checklist.txt', 1120, 'text/plain', 'local', {
    lastModifiedMillis: NOW - 1 * DAY,
    content: `Android 11+ Scoped Storage Verification:\n1. MANAGE_EXTERNAL_STORAGE checked via Environment.isExternalStorageManager()\n2. Android/data handled via ACTION_OPEN_DOCUMENT_TREE\n3. FileProvider URI sharing with FLAG_GRANT_READ_URI_PERMISSION`,
  }),
  file('/storage/emulated/0/Documents/release_manifest.json', 892, 'application/json', 'local', {
    lastModifiedMillis: NOW - 2 * DAY,
    content: `{\n  "app": "Galactic Explorer",\n  "package": "com.galactic.explorer",\n  "minSdk": 26,\n  "targetSdk": 35,\n  "offlineOnly": true\n}`,
  }),

  // Downloads (with Archives ready to browse in-place & extract!)
  file('/storage/emulated/0/Downloads/galactic_assets_pack.zip', 428640, 'application/zip', 'local', {
    lastModifiedMillis: NOW - 2 * HOUR,
    archiveEntries: [
      { name: 'icons', path: 'icons', isDirectory: true, sizeBytes: 0, modifiedMillis: NOW - 2 * HOUR },
      { name: 'icons/ic_launcher.svg', path: 'icons/ic_launcher.svg', isDirectory: false, sizeBytes: 4210, modifiedMillis: NOW - 2 * HOUR, content: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>' },
      { name: 'icons/ic_smb_share.svg', path: 'icons/ic_smb_share.svg', isDirectory: false, sizeBytes: 2890, modifiedMillis: NOW - 2 * HOUR, content: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="14"/></svg>' },
      { name: 'README.txt', path: 'README.txt', isDirectory: false, sizeBytes: 1240, modifiedMillis: NOW - 2 * HOUR, content: 'Galactic Explorer Offline Icon Pack\nIncludes adaptive vector assets for M3.' },
      { name: 'theme_tokens.json', path: 'theme_tokens.json', isDirectory: false, sizeBytes: 1940, modifiedMillis: NOW - 2 * HOUR, content: '{\n  "seed": "#2563EB",\n  "surface": "#F8FAFC",\n  "dynamicColor": true\n}' },
    ],
  }),
  file('/storage/emulated/0/Downloads/lineage_kernel_logs.tar.gz', 1843200, 'application/gzip', 'local', {
    lastModifiedMillis: NOW - 5 * HOUR,
    archiveEntries: [
      { name: 'logs', path: 'logs', isDirectory: true, sizeBytes: 0, modifiedMillis: NOW - 5 * HOUR },
      { name: 'logs/dmesg_boot.log', path: 'logs/dmesg_boot.log', isDirectory: false, sizeBytes: 98420, modifiedMillis: NOW - 5 * HOUR, content: '[0.000000] Booting Linux on physical CPU 0x0\n[0.412890] EXT4-fs (dm-6): mounted filesystem without journal.' },
      { name: 'logs/logcat_storage.txt', path: 'logs/logcat_storage.txt', isDirectory: false, sizeBytes: 42110, modifiedMillis: NOW - 5 * HOUR, content: 'I/MediaProvider: ExternalStorageManager granted for com.galactic.explorer' },
    ],
  }),
  file('/storage/emulated/0/Downloads/firmware_recovery.7z', 14820400, 'application/x-7z-compressed', 'local', {
    lastModifiedMillis: NOW - 2 * DAY,
    archiveEntries: [
      { name: 'boot_patch.img', path: 'boot_patch.img', isDirectory: false, sizeBytes: 12400000, modifiedMillis: NOW - 2 * DAY },
      { name: 'checksums.sha256', path: 'checksums.sha256', isDirectory: false, sizeBytes: 256, modifiedMillis: NOW - 2 * DAY, content: '9a8f14c3e2b0d7f1a4...  boot_patch.img' },
    ],
  }),
  file('/storage/emulated/0/Downloads/galactic_explorer_v1.0.apk', 8942100, 'application/vnd.android.package-archive', 'local', {
    lastModifiedMillis: NOW - 8 * HOUR,
  }),

  // DCIM
  file('/storage/emulated/0/DCIM/Camera/IMG_20261215_091422.jpg', 4281920, 'image/jpeg', 'local', {
    lastModifiedMillis: NOW - 5 * HOUR,
  }),
  file('/storage/emulated/0/DCIM/Camera/IMG_20261214_184010.jpg', 3910440, 'image/jpeg', 'local', {
    lastModifiedMillis: NOW - 1 * DAY,
  }),
  file('/storage/emulated/0/DCIM/Camera/.nomedia', 0, 'application/octet-stream', 'local', { isHidden: true }),

  // Music
  file('/storage/emulated/0/Music/Orbital_Drift_24bit.flac', 38420100, 'audio/flac', 'local', {
    lastModifiedMillis: NOW - 6 * DAY,
  }),
  file('/storage/emulated/0/Music/Night_Drive_Synth.mp3', 9120400, 'audio/mpeg', 'local', {
    lastModifiedMillis: NOW - 9 * DAY,
  }),

  // Projects/GalacticExplorer
  file('/storage/emulated/0/Projects/GalacticExplorer/ExplorerScreen.kt', 18420, 'text/x-kotlin', 'local', {
    lastModifiedMillis: NOW - 4 * HOUR,
    content: `@Composable\nfun ExplorerScreen(uiState: ExplorerUiState) {\n  // Dual-pane Material 3 Compose layout\n  Row(Modifier.fillMaxSize()) {\n    ExplorerPane(uiState.leftPane, Modifier.weight(1f))\n    ExplorerPane(uiState.rightPane, Modifier.weight(1f))\n  }\n}`,
  }),
  file('/storage/emulated/0/Projects/GalacticExplorer/build.gradle.kts', 2910, 'text/x-kotlin', 'local', {
    lastModifiedMillis: NOW - 5 * HOUR,
    content: `dependencies {\n  implementation("org.apache.commons:commons-compress:1.27.1")\n  implementation("com.hierynomus:smbj:0.13.0")\n  implementation("io.ktor:ktor-server-cio:2.3.13")\n}`,
  }),

  // Android/data protected directory
  file('/storage/emulated/0/Android/data/com.galactic.explorer/local_index.db', 131072, 'application/x-sqlite3', 'local', {
    lastModifiedMillis: NOW - 1 * HOUR,
  }),

  // SD Card Volume
  dir('/storage/9C33-6BBD'),
  dir('/storage/9C33-6BBD/Backups', 'local', { lastModifiedMillis: NOW - 3 * DAY }),
  dir('/storage/9C33-6BBD/Movies', 'local', { lastModifiedMillis: NOW - 10 * DAY }),
  file('/storage/9C33-6BBD/Backups/contacts_2026_12.vcf', 64200, 'text/vcard', 'local', {
    lastModifiedMillis: NOW - 3 * DAY,
    content: 'BEGIN:VCARD\nVERSION:3.0\nFN:Martin Mwendwa\nEMAIL:martinmwendwa005@gmail.com\nEND:VCARD',
  }),
  file('/storage/9C33-6BBD/Backups/photos_archive.tar', 24180000, 'application/x-tar', 'local', {
    lastModifiedMillis: NOW - 4 * DAY,
    archiveEntries: [
      { name: 'IMG_001.jpg', path: 'IMG_001.jpg', isDirectory: false, sizeBytes: 4120000, modifiedMillis: NOW - 4 * DAY },
      { name: 'IMG_002.jpg', path: 'IMG_002.jpg', isDirectory: false, sizeBytes: 3980000, modifiedMillis: NOW - 4 * DAY },
    ],
  }),

  // Root / System Directory Tree (Read-only fallback when unrooted)
  dir('/', 'root', { isReadOnly: true }),
  dir('/system', 'root', { isReadOnly: true }),
  dir('/system/bin', 'root', { isReadOnly: true }),
  dir('/system/etc', 'root', { isReadOnly: true }),
  dir('/vendor', 'root', { isReadOnly: true }),
  dir('/proc', 'root', { isReadOnly: true }),
  file('/system/build.prop', 4128, 'text/plain', 'root', {
    isReadOnly: true,
    content: `ro.build.version.release=15\nro.build.version.sdk=35\nro.product.model=Pixel 9 Pro\nro.build.characteristics=default`,
  }),
  file('/system/etc/hosts', 58, 'text/plain', 'root', {
    isReadOnly: true,
    content: `127.0.0.1       localhost\n::1             ip6-localhost`,
  }),
  file('/system/bin/sh', 312400, 'application/octet-stream', 'root', { isReadOnly: true }),
  file('/proc/meminfo', 1420, 'text/plain', 'root', {
    isReadOnly: true,
    content: `MemTotal:       12288400 kB\nMemFree:         3481200 kB\nMemAvailable:    7412900 kB`,
  }),
  file('/proc/cpuinfo', 2100, 'text/plain', 'root', {
    isReadOnly: true,
    content: `processor\t: 0\nBogoMIPS\t: 38.40\nFeatures\t: fp asimd evtstrm aes pmull sha1 sha2 crc32`,
  }),

  // Pre-seeded Offline LAN SMB Shares
  dir('smb://192.168.1.10/MediaVault', 'smb', { smbShareId: 'smb-mediavault' }),
  dir('smb://192.168.1.10/MediaVault/4K_Renders', 'smb', { smbShareId: 'smb-mediavault' }),
  dir('smb://192.168.1.10/MediaVault/Backups', 'smb', { smbShareId: 'smb-mediavault' }),
  file('smb://192.168.1.10/MediaVault/nas_readme.txt', 640, 'text/plain', 'smb', {
    smbShareId: 'smb-mediavault',
    content: 'Local Samba 4.19 Share\nMounted offline over 5GHz Wi-Fi LAN via smbj.',
  }),
  file('smb://192.168.1.10/MediaVault/4K_Renders/nebula_timelapse.mp4', 184200000, 'video/mp4', 'smb', {
    smbShareId: 'smb-mediavault',
  }),
  file('smb://192.168.1.10/MediaVault/Backups/workspace_backup.zip', 12480000, 'application/zip', 'smb', {
    smbShareId: 'smb-mediavault',
  }),

  dir('smb://192.168.1.24/DevShare', 'smb', { smbShareId: 'smb-workstation' }),
  file('smb://192.168.1.24/DevShare/SmbRepository.kt', 4820, 'text/x-kotlin', 'smb', {
    smbShareId: 'smb-workstation',
    content: 'class SmbRepository {\n  private val client = SMBClient()\n  // Offline LAN SMB2/SMB3 transfers\n}',
  }),
  file('smb://192.168.1.24/DevShare/android_sdk_notes.md', 1920, 'text/markdown', 'smb', {
    smbShareId: 'smb-workstation',
    content: '# LAN DevShare\nDrop compiled APKs here from Galactic Explorer dual-pane mode.',
  }),
];
