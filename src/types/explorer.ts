export type PaneId = 'left' | 'right';

export type ViewMode = 'list' | 'grid';

export type ExplorerSource = 'local' | 'root' | 'archive' | 'smb';

export type ArchiveFormat = 'zip' | 'tar' | 'gz' | '7z';

export type SortField = 'name' | 'size' | 'modified' | 'type';

export type SortOrder = 'asc' | 'desc';

export type DynamicSeed = 'cobalt' | 'sage' | 'amber' | 'teal';

export type PreviewLayoutMode = 'dual' | 'portrait';

export interface ArchiveEntryItem {
  name: string;
  path: string;
  isDirectory: boolean;
  sizeBytes: number;
  modifiedMillis: number;
  content?: string;
}

export interface FileNode {
  id: string;
  name: string;
  path: string;
  parentPath: string;
  isDirectory: boolean;
  sizeBytes: number;
  lastModifiedMillis: number;
  isHidden?: boolean;
  isReadOnly?: boolean;
  mimeType: string;
  source: 'local' | 'root' | 'smb';
  smbShareId?: string;
  content?: string;
  /** Base64-encoded real ZIP bytes created via JSZip or uploaded by user */
  zipBase64?: string;
  /** Virtual structured entries for .tar, .gz, .7z or inspected archives */
  archiveEntries?: ArchiveEntryItem[];
}

export interface SmbShareConfig {
  id: string;
  label: string;
  host: string;
  shareName: string;
  username: string;
  domain: string;
  rootPath: string;
}

export interface BreadcrumbSegment {
  label: string;
  path: string;
  source: ExplorerSource;
}

export interface StorageVolumeInfo {
  label: string;
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
}

export interface PaneState {
  id: PaneId;
  source: ExplorerSource;
  currentPath: string;
  activeArchivePath: string | null;
  activeArchiveInnerPath: string;
  activeSmbShareId: string | null;
  viewMode: ViewMode;
  sortField: SortField;
  sortOrder: SortOrder;
  showHidden: boolean;
  searchQuery: string;
  selectedIds: string[];
}

export interface ScopedStorageConfig {
  manageExternalStorageGranted: boolean;
  safAndroidDataGranted: boolean;
  safSdCardGranted: boolean;
  rootAccessGranted: boolean;
}

export interface HttpServerConfig {
  isRunning: boolean;
  protocol: 'HTTP' | 'FTP';
  port: number;
  ipAddress: string;
  rootPath: string;
  allowUpload: boolean;
}

export interface ModalState {
  type:
    | 'none'
    | 'new-folder'
    | 'new-file'
    | 'rename'
    | 'compress'
    | 'properties'
    | 'preview'
    | 'smb-connect'
    | 'lan-server'
    | 'lan-browser-sim'
    | 'scoped-storage';
  paneId?: PaneId;
  node?: FileNode;
}
