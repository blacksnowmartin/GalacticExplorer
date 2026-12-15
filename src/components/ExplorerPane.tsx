import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  FolderPlus,
  HardDrive,
  Info,
  LayoutGrid,
  List,
  Lock,
  Pencil,
  Search,
  Server,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BreadcrumbSegment,
  FileNode,
  PaneId,
  PaneState,
  ScopedStorageConfig,
  SmbShareConfig,
  SortField,
} from '../types/explorer';
import {
  computeBreadcrumbs,
  computeStorageVolume,
  formatBytes,
  formatDateShort,
  isArchiveNode,
  isPathRestricted,
  listArchiveVirtualEntries,
} from '../services/fileEngine';
import { INTERNAL_STORAGE_ROOT } from '../data/seedFilesystem';

interface ExplorerPaneProps {
  pane: PaneState;
  isActive: boolean;
  allNodes: FileNode[];
  smbShares: SmbShareConfig[];
  permissions: ScopedStorageConfig;
  onActivate: () => void;
  onUpdatePane: (updater: (prev: PaneState) => PaneState) => void;
  onNavigateToEntry: (node: FileNode) => void;
  onNavigateBreadcrumb: (segment: BreadcrumbSegment) => void;
  onNavigateUp: () => void;
  onJumpSource: (source: 'internal' | 'root') => void;
  onDropFromOtherPane: (sourcePaneId: PaneId, nodeIds: string[]) => void;
  onOpenNewFolder: () => void;
  onOpenNewFile: () => void;
  onOpenRename: (node: FileNode) => void;
  onOpenProperties: (node: FileNode) => void;
  onOpenPreview: (node: FileNode) => void;
  onDeleteNodes: (nodeIds: string[]) => void;
  onExtractArchive: (archiveNode: FileNode, toOtherPane: boolean) => void;
  onUploadRealFiles: (files: FileList) => void;
  onDownloadNode: (node: FileNode) => void;
  onOpenScopedStorageModal: () => void;
}

function getFileIcon(node: FileNode) {
  if (node.isDirectory) return Folder;
  if (isArchiveNode(node)) return FileArchive;
  if (node.mimeType.startsWith('image/')) return FileImage;
  if (node.mimeType.startsWith('video/')) return FileVideo;
  if (node.mimeType.startsWith('audio/')) return FileAudio;
  if (
    node.mimeType.includes('kotlin') ||
    node.mimeType.includes('json') ||
    node.name.endsWith('.kt') ||
    node.name.endsWith('.kts') ||
    node.name.endsWith('.xml') ||
    node.name.endsWith('.svg')
  ) {
    return FileCode2;
  }
  return FileText;
}

export function ExplorerPane({
  pane,
  isActive,
  allNodes,
  smbShares,
  permissions,
  onActivate,
  onUpdatePane,
  onNavigateToEntry,
  onNavigateBreadcrumb,
  onNavigateUp,
  onJumpSource,
  onDropFromOtherPane,
  onOpenNewFolder,
  onOpenNewFile,
  onOpenRename,
  onOpenProperties,
  onOpenPreview,
  onDeleteNodes,
  onExtractArchive,
  onUploadRealFiles,
  onDownloadNode,
  onOpenScopedStorageModal,
}: ExplorerPaneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const breadcrumbs = useMemo(() => computeBreadcrumbs(pane, smbShares), [pane, smbShares]);
  const storageInfo = useMemo(() => computeStorageVolume(allNodes, pane), [allNodes, pane]);
  const accessCheck = useMemo(
    () => isPathRestricted(pane.currentPath, pane.source, permissions),
    [pane.currentPath, pane.source, permissions]
  );

  const activeArchiveNode = useMemo(() => {
    if (pane.source !== 'archive' || !pane.activeArchivePath) return null;
    return allNodes.find((n) => n.path === pane.activeArchivePath) ?? null;
  }, [allNodes, pane.source, pane.activeArchivePath]);

  const entries = useMemo(() => {
    if (accessCheck.restricted) return [];

    let rawList: FileNode[] = [];

    if (pane.source === 'archive' && activeArchiveNode) {
      rawList = listArchiveVirtualEntries(
        activeArchiveNode.archiveEntries ?? [],
        activeArchiveNode.path,
        pane.activeArchiveInnerPath
      );
    } else {
      const targetSource = pane.source === 'root' ? 'root' : pane.source === 'smb' ? 'smb' : 'local';
      rawList = allNodes.filter(
        (n) =>
          n.source === targetSource &&
          n.parentPath === pane.currentPath &&
          n.path !== pane.currentPath
      );
    }

    const filtered = rawList.filter((n) => {
      if (!pane.showHidden && (n.isHidden || n.name.startsWith('.'))) return false;
      if (pane.searchQuery.trim()) {
        return n.name.toLowerCase().includes(pane.searchQuery.trim().toLowerCase());
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      const dirMult = pane.sortOrder === 'asc' ? 1 : -1;
      switch (pane.sortField) {
        case 'size':
          return (a.sizeBytes - b.sizeBytes) * dirMult;
        case 'modified':
          return (a.lastModifiedMillis - b.lastModifiedMillis) * dirMult;
        case 'type':
          return a.mimeType.localeCompare(b.mimeType) * dirMult;
        case 'name':
        default:
          return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) * dirMult;
      }
    });
  }, [
    accessCheck.restricted,
    activeArchiveNode,
    allNodes,
    pane.activeArchiveInnerPath,
    pane.currentPath,
    pane.searchQuery,
    pane.showHidden,
    pane.sortField,
    pane.sortOrder,
    pane.source,
  ]);

  const toggleSelect = (nodeId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    onActivate();
    onUpdatePane((prev) => {
      const exists = prev.selectedIds.includes(nodeId);
      return {
        ...prev,
        selectedIds: exists
          ? prev.selectedIds.filter((id) => id !== nodeId)
          : [...prev.selectedIds, nodeId],
      };
    });
  };

  const selectAllToggle = () => {
    onActivate();
    onUpdatePane((prev) => {
      if (prev.selectedIds.length === entries.length && entries.length > 0) {
        return { ...prev, selectedIds: [] };
      }
      return { ...prev, selectedIds: entries.map((e) => e.id) };
    });
  };

  const handleDragStart = (e: React.DragEvent, node: FileNode) => {
    const idsToDrag = pane.selectedIds.includes(node.id) ? pane.selectedIds : [node.id];
    e.dataTransfer.setData(
      'application/x-galactic-transfer',
      JSON.stringify({ sourcePaneId: pane.id, nodeIds: idsToDrag })
    );
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('application/x-galactic-transfer') || e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDragOver) setIsDragOver(true);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    onActivate();

    const transferRaw = e.dataTransfer.getData('application/x-galactic-transfer');
    if (transferRaw) {
      try {
        const parsed = JSON.parse(transferRaw) as { sourcePaneId: PaneId; nodeIds: string[] };
        if (parsed.sourcePaneId && parsed.sourcePaneId !== pane.id && parsed.nodeIds.length > 0) {
          onDropFromOtherPane(parsed.sourcePaneId, parsed.nodeIds);
        }
      } catch {
        // Ignore malformed drag data
      }
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && pane.source === 'local' && !accessCheck.readOnly) {
      onUploadRealFiles(e.dataTransfer.files);
    }
  };

  const usedPct = storageInfo.totalBytes > 0
    ? Math.min(100, Math.round((storageInfo.usedBytes / storageInfo.totalBytes) * 100))
    : 0;

  const cycleSort = (field: SortField) => {
    onUpdatePane((prev) => ({
      ...prev,
      sortField: field,
      sortOrder: prev.sortField === field && prev.sortOrder === 'asc' ? 'desc' : 'asc',
    }));
  };

  const canModifyHere = (pane.source === 'local' || pane.source === 'smb') && !accessCheck.readOnly;

  return (
    <section
      onClick={onActivate}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      aria-label={`${pane.id === 'left' ? 'Primary' : 'Secondary'} File Pane`}
      className={`flex flex-col h-full min-h-0 rounded-2xl border transition-colors duration-150 overflow-hidden bg-white dark:bg-slate-900 ${
        isDragOver
          ? 'border-[var(--m3-primary)] ring-2 ring-[var(--m3-primary)]/30 bg-[var(--m3-primary-soft)]/40'
          : isActive
          ? 'border-[var(--m3-primary)]/70 shadow-sm'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Pane Top Header: Source Switcher + Breadcrumbs */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onActivate();
              onNavigateUp();
            }}
            title="Parent directory"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onActivate();
              onJumpSource('internal');
            }}
            title="Internal Storage"
            className={`h-8 w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
              pane.source === 'local' && pane.currentPath.startsWith(INTERNAL_STORAGE_ROOT)
                ? 'bg-[var(--m3-primary-container)] text-[var(--m3-on-primary-container)]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onActivate();
              onJumpSource('root');
            }}
            title="Root / System Directory"
            className={`h-8 w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
              pane.source === 'root'
                ? 'bg-[var(--m3-primary-container)] text-[var(--m3-on-primary-container)]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Server className="w-4 h-4" />
          </button>
        </div>

        {/* Clickable Breadcrumb Trail */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-0.5 overflow-x-auto flex-1 min-w-0 py-0.5">
          {breadcrumbs.map((seg, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${seg.source}-${seg.path}-${idx}`}>
                {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onActivate();
                    onNavigateBreadcrumb(seg);
                  }}
                  className={`px-2 py-1 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors ${
                    isLast
                      ? 'font-semibold text-slate-900 dark:text-slate-100 bg-slate-200/70 dark:bg-slate-800'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {seg.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 hidden sm:inline">
          {pane.id === 'left' ? 'Pane 1' : 'Pane 2'}
        </span>
      </div>

      {/* Storage Usage Bar + Quick Pane Controls */}
      <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800/80 space-y-2">
        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <HardDrive className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
              {storageInfo.label}
            </span>
            {accessCheck.readOnly && (
              <span className="text-amber-700 dark:text-amber-400 font-medium whitespace-nowrap">
                · Read-Only
              </span>
            )}
          </div>
          <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {formatBytes(storageInfo.freeBytes)} free / {formatBytes(storageInfo.totalBytes)}
          </span>
        </div>

        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${usedPct}%`, backgroundColor: 'var(--m3-primary)' }}
          />
        </div>

        {/* Pane Search & View Toolbar */}
        <div className="flex items-center gap-2 pt-0.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={pane.searchQuery}
              onChange={(e) => onUpdatePane((p) => ({ ...p, searchQuery: e.target.value }))}
              placeholder="Filter folder..."
              className="w-full h-8 pl-8 pr-7 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--m3-primary)]"
            />
            {pane.searchQuery && (
              <button
                type="button"
                onClick={() => onUpdatePane((p) => ({ ...p, searchQuery: '' }))}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Clear filter"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => cycleSort(pane.sortField === 'name' ? 'size' : pane.sortField === 'size' ? 'modified' : 'name')}
            title={`Sort by ${pane.sortField} (${pane.sortOrder})`}
            className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span className="capitalize">{pane.sortField}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdatePane((p) => ({ ...p, showHidden: !p.showHidden }))}
            title={pane.showHidden ? 'Hide dotfiles' : 'Show hidden dotfiles'}
            className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border transition-colors shrink-0 ${
              pane.showHidden
                ? 'border-[var(--m3-primary)] bg-[var(--m3-primary-soft)] text-[var(--m3-primary)]'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {pane.showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => onUpdatePane((p) => ({ ...p, viewMode: p.viewMode === 'list' ? 'grid' : 'list' }))}
            title={pane.viewMode === 'list' ? 'Switch to Grid View' : 'Switch to List View'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            {pane.viewMode === 'list' ? <LayoutGrid className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
          </button>

          {canModifyHere && (
            <>
              <button
                type="button"
                onClick={onOpenNewFolder}
                title="Create new folder"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenNewFile}
                title="Create new text/code file"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
              </button>
              {pane.source === 'local' && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        onUploadRealFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Import file or .zip from your computer"
                    className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">Import</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Contextual Archive / Read-only Notice */}
      {pane.source === 'archive' && activeArchiveNode && (
        <div className="px-3.5 py-2 bg-[var(--m3-primary-soft)] border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
            <Archive className="w-4 h-4 text-[var(--m3-primary)] shrink-0" />
            <span>
              Browsing <strong>{activeArchiveNode.name}</strong> in-place
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onExtractArchive(activeArchiveNode, false)}
              className="px-2.5 py-1 rounded-md font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              Extract Here
            </button>
            <button
              type="button"
              onClick={() => onExtractArchive(activeArchiveNode, true)}
              className="px-2.5 py-1 rounded-md font-medium text-white whitespace-nowrap"
              style={{ backgroundColor: 'var(--m3-primary)' }}
            >
              Extract to Other Pane
            </button>
          </div>
        </div>
      )}

      {accessCheck.reason && pane.source !== 'archive' && (
        <div className="px-3.5 py-2 bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-900/50 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{accessCheck.reason}</span>
          </div>
          <button
            type="button"
            onClick={onOpenScopedStorageModal}
            className="px-2 py-0.5 rounded font-medium underline underline-offset-2 shrink-0 whitespace-nowrap"
          >
            Permissions
          </button>
        </div>
      )}

      {/* Selection Header Row */}
      {entries.length > 0 && (
        <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-slate-100 dark:border-slate-800/70 text-[11px] text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={selectAllToggle}
            className="inline-flex items-center gap-2 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <span
              className={`w-4 h-4 rounded border inline-flex items-center justify-center transition-colors ${
                pane.selectedIds.length === entries.length && entries.length > 0
                  ? 'border-[var(--m3-primary)] bg-[var(--m3-primary)] text-white'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
            >
              {pane.selectedIds.length === entries.length && entries.length > 0 && (
                <Check className="w-3 h-3" />
              )}
            </span>
            <span>
              {pane.selectedIds.length > 0
                ? `${pane.selectedIds.length} selected`
                : `${entries.length} item${entries.length === 1 ? '' : 's'}`}
            </span>
          </button>
          <span className="hidden sm:inline">Drag items across panes to copy</span>
        </div>
      )}

      {/* Main Directory Listing */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {accessCheck.restricted ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center max-w-sm mx-auto">
            <Lock className="w-8 h-8 text-amber-600 dark:text-amber-400 mb-3" />
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Scoped Storage Protected
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
              {accessCheck.reason}
            </p>
            <button
              type="button"
              onClick={onOpenScopedStorageModal}
              className="px-4 py-2 rounded-lg text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--m3-primary)' }}
            >
              Grant Access via SAF
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-slate-400">
            <Folder className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {pane.searchQuery ? 'No matching items' : 'Folder is empty'}
            </p>
            <p className="text-xs mt-1">
              {canModifyHere
                ? 'Create a folder, import files, or drag items from the other pane.'
                : 'No readable entries at this path.'}
            </p>
          </div>
        ) : pane.viewMode === 'list' ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {entries.map((entry) => {
              const Icon = getFileIcon(entry);
              const isSelected = pane.selectedIds.includes(entry.id);
              const isArch = isArchiveNode(entry);

              return (
                <div
                  key={entry.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, entry)}
                  onClick={() => {
                    onActivate();
                    if (entry.isDirectory || isArch) {
                      onNavigateToEntry(entry);
                    } else {
                      onOpenPreview(entry);
                    }
                  }}
                  className={`group flex items-center gap-3 px-3.5 py-2.5 min-h-[48px] cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[var(--m3-primary-soft)]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => toggleSelect(entry.id, e)}
                    aria-label={`Select ${entry.name}`}
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-[var(--m3-primary)] bg-[var(--m3-primary)] text-white'
                        : 'border-slate-300 dark:border-slate-600 group-hover:border-slate-400'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </button>

                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      entry.isDirectory
                        ? 'bg-[var(--m3-primary-container)] text-[var(--m3-on-primary-container)]'
                        : isArch
                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {entry.name}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                      <span>{entry.isDirectory ? 'Folder' : formatBytes(entry.sizeBytes)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateShort(entry.lastModifiedMillis)}</span>
                      {entry.isReadOnly && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Read-only</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div
                    className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isArch && pane.source !== 'archive' && (
                      <button
                        type="button"
                        onClick={() => onExtractArchive(entry, false)}
                        title="Extract here"
                        className="px-2 py-1 rounded text-[11px] font-medium text-[var(--m3-primary)] hover:bg-[var(--m3-primary-soft)] whitespace-nowrap"
                      >
                        Extract
                      </button>
                    )}
                    {!entry.isDirectory && (
                      <button
                        type="button"
                        onClick={() => onDownloadNode(entry)}
                        title="Download / Export"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenProperties(entry)}
                      title="Properties"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                    {canModifyHere && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenRename(entry)}
                          title="Rename"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNodes([entry.id])}
                          title="Delete"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 p-3">
            {entries.map((entry) => {
              const Icon = getFileIcon(entry);
              const isSelected = pane.selectedIds.includes(entry.id);
              const isArch = isArchiveNode(entry);

              return (
                <div
                  key={entry.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, entry)}
                  onClick={() => {
                    onActivate();
                    if (entry.isDirectory || isArch) {
                      onNavigateToEntry(entry);
                    } else {
                      onOpenPreview(entry);
                    }
                  }}
                  className={`relative flex flex-col items-center text-center p-3 rounded-xl border cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-[var(--m3-primary)] bg-[var(--m3-primary-soft)]'
                      : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => toggleSelect(entry.id, e)}
                    aria-label={`Select ${entry.name}`}
                    className={`absolute top-2 left-2 w-4 h-4 rounded border flex items-center justify-center ${
                      isSelected
                        ? 'border-[var(--m3-primary)] bg-[var(--m3-primary)] text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-900/80'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" />}
                  </button>

                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center mb-2 mt-1 ${
                      entry.isDirectory
                        ? 'bg-[var(--m3-primary-container)] text-[var(--m3-on-primary-container)]'
                        : isArch
                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-slate-900 dark:text-slate-100 line-clamp-2 break-all">
                    {entry.name}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-1">
                    {entry.isDirectory ? 'Folder' : formatBytes(entry.sizeBytes)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
