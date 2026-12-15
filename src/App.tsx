import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  FileArchive,
  FolderOpen,
  HardDrive,
  Menu,
  Moon,
  MoveRight,
  Network,
  Palette,
  Plus,
  RotateCcw,
  Disc,
  Server,
  ShieldCheck,
  Smartphone,
  Sun,
  Tablet,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  BreadcrumbSegment,
  DynamicSeed,
  FileNode,
  HttpServerConfig,
  ModalState,
  PaneId,
  PaneState,
  PreviewLayoutMode,
  ScopedStorageConfig,
  SmbShareConfig,
} from './types/explorer';
import {
  INITIAL_FILESYSTEM_NODES,
  INITIAL_SMB_SHARES,
  INTERNAL_STORAGE_ROOT,
  SD_CARD_ROOT,
} from './data/seedFilesystem';
import {
  createZipNodeFromSelection,
  extractArchiveToNodes,
  getDescendantNodes,
  guessMimeType,
  isArchiveNode,
  isPathRestricted,
  parseZipEntriesFromBase64,
  triggerBrowserDownload,
} from './services/fileEngine';
import { ExplorerPane } from './components/ExplorerPane';
import { Dialogs } from './components/Dialogs';

const STORAGE_KEY_NODES = 'galactic_explorer_nodes_v1';
const STORAGE_KEY_SMB = 'galactic_explorer_smb_v1';
const STORAGE_KEY_THEME = 'galactic_explorer_theme_v1';
const STORAGE_KEY_SEED = 'galactic_explorer_seed_v1';

const DEFAULT_LEFT_PANE: PaneState = {
  id: 'left',
  source: 'local',
  currentPath: `${INTERNAL_STORAGE_ROOT}/Downloads`,
  activeArchivePath: null,
  activeArchiveInnerPath: '',
  activeSmbShareId: null,
  viewMode: 'list',
  sortField: 'name',
  sortOrder: 'asc',
  showHidden: false,
  searchQuery: '',
  selectedIds: [],
};

const DEFAULT_RIGHT_PANE: PaneState = {
  id: 'right',
  source: 'local',
  currentPath: `${INTERNAL_STORAGE_ROOT}/Documents`,
  activeArchivePath: null,
  activeArchiveInnerPath: '',
  activeSmbShareId: null,
  viewMode: 'list',
  sortField: 'name',
  sortOrder: 'asc',
  showHidden: false,
  searchQuery: '',
  selectedIds: [],
};

const SEED_OPTIONS: { id: DynamicSeed; label: string; swatch: string }[] = [
  { id: 'cobalt', label: 'Cobalt', swatch: '#2563eb' },
  { id: 'sage', label: 'Sage', swatch: '#059669' },
  { id: 'amber', label: 'Amber', swatch: '#d97706' },
  { id: 'teal', label: 'Teal', swatch: '#0d9488' },
];

export default function App() {
  const [nodes, setNodes] = useState<FileNode[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_NODES);
      if (saved) return JSON.parse(saved) as FileNode[];
    } catch {
      // Ignore corrupt cache
    }
    return INITIAL_FILESYSTEM_NODES;
  });

  const [smbShares, setSmbShares] = useState<SmbShareConfig[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SMB);
      if (saved) return JSON.parse(saved) as SmbShareConfig[];
    } catch {
      // Ignore
    }
    return INITIAL_SMB_SHARES;
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_THEME) === 'dark';
    } catch {
      return false;
    }
  });

  const [seed, setSeed] = useState<DynamicSeed>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SEED) as DynamicSeed | null;
      return saved && ['cobalt', 'sage', 'amber', 'teal'].includes(saved) ? saved : 'cobalt';
    } catch {
      return 'cobalt';
    }
  });

  const [layoutMode, setLayoutMode] = useState<PreviewLayoutMode>('dual');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activePaneId, setActivePaneId] = useState<PaneId>('left');
  const [leftPane, setLeftPane] = useState<PaneState>(DEFAULT_LEFT_PANE);
  const [rightPane, setRightPane] = useState<PaneState>(DEFAULT_RIGHT_PANE);

  const [permissions, setPermissions] = useState<ScopedStorageConfig>({
    manageExternalStorageGranted: true,
    safAndroidDataGranted: false,
    safSdCardGranted: true,
    rootAccessGranted: false,
  });

  const [httpServer, setHttpServer] = useState<HttpServerConfig>({
    isRunning: false,
    protocol: 'HTTP',
    port: 8080,
    ipAddress: '192.168.1.42',
    rootPath: INTERNAL_STORAGE_ROOT,
    allowUpload: true,
  });

  const [modal, setModal] = useState<ModalState>({ type: 'none' });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-seed', seed);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, isDark ? 'dark' : 'light');
      localStorage.setItem(STORAGE_KEY_SEED, seed);
    } catch {
      // Ignore quota errors
    }
  }, [isDark, seed]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_NODES, JSON.stringify(nodes));
    } catch {
      // Ignore quota errors
    }
  }, [nodes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SMB, JSON.stringify(smbShares));
    } catch {
      // Ignore quota errors
    }
  }, [smbShares]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activePane = activePaneId === 'left' ? leftPane : rightPane;
  const inactivePane = activePaneId === 'left' ? rightPane : leftPane;

  const updatePaneById = (paneId: PaneId, updater: (prev: PaneState) => PaneState) => {
    if (paneId === 'left') setLeftPane(updater);
    else setRightPane(updater);
  };

  const navigatePaneToLocal = (paneId: PaneId, path: string, source: 'local' | 'root' = 'local') => {
    updatePaneById(paneId, (p) => ({
      ...p,
      source,
      currentPath: path,
      activeArchivePath: null,
      activeArchiveInnerPath: '',
      activeSmbShareId: null,
      selectedIds: [],
      searchQuery: '',
    }));
  };

  const navigatePaneToSmb = (paneId: PaneId, share: SmbShareConfig, path: string = share.rootPath) => {
    updatePaneById(paneId, (p) => ({
      ...p,
      source: 'smb',
      currentPath: path,
      activeArchivePath: null,
      activeArchiveInnerPath: '',
      activeSmbShareId: share.id,
      selectedIds: [],
      searchQuery: '',
    }));
  };

  const handleNavigateToEntry = (paneId: PaneId, entry: FileNode) => {
    const pane = paneId === 'left' ? leftPane : rightPane;
    if (pane.source === 'archive') {
      if (entry.isDirectory) {
        updatePaneById(paneId, (p) => ({
          ...p,
          activeArchiveInnerPath: entry.path,
          selectedIds: [],
        }));
      }
      return;
    }

    if (isArchiveNode(entry)) {
      updatePaneById(paneId, (p) => ({
        ...p,
        source: 'archive',
        activeArchivePath: entry.path,
        activeArchiveInnerPath: '',
        selectedIds: [],
        searchQuery: '',
      }));
      return;
    }

    if (entry.isDirectory) {
      updatePaneById(paneId, (p) => ({
        ...p,
        currentPath: entry.path,
        selectedIds: [],
        searchQuery: '',
      }));
    }
  };

  const handleNavigateBreadcrumb = (paneId: PaneId, segment: BreadcrumbSegment) => {
    if (segment.source === 'archive') {
      updatePaneById(paneId, (p) => ({
        ...p,
        activeArchiveInnerPath: segment.path,
        selectedIds: [],
      }));
    } else if (segment.source === 'smb') {
      updatePaneById(paneId, (p) => ({
        ...p,
        source: 'smb',
        currentPath: segment.path,
        selectedIds: [],
      }));
    } else {
      navigatePaneToLocal(paneId, segment.path, segment.source === 'root' ? 'root' : 'local');
    }
  };

  const handleNavigateUp = (paneId: PaneId) => {
    const pane = paneId === 'left' ? leftPane : rightPane;
    if (pane.source === 'archive') {
      if (pane.activeArchiveInnerPath) {
        const parentInner = pane.activeArchiveInnerPath.includes('/')
          ? pane.activeArchiveInnerPath.slice(0, pane.activeArchiveInnerPath.lastIndexOf('/'))
          : '';
        updatePaneById(paneId, (p) => ({ ...p, activeArchiveInnerPath: parentInner, selectedIds: [] }));
      } else if (pane.activeArchivePath) {
        const hostNode = nodes.find((n) => n.path === pane.activeArchivePath);
        const hostParent = hostNode?.parentPath || INTERNAL_STORAGE_ROOT;
        const hostSource = hostNode?.source === 'smb' ? 'smb' : hostNode?.source === 'root' ? 'root' : 'local';
        if (hostSource === 'smb' && hostNode?.smbShareId) {
          const share = smbShares.find((s) => s.id === hostNode.smbShareId);
          if (share) navigatePaneToSmb(paneId, share, hostParent);
        } else {
          navigatePaneToLocal(paneId, hostParent, hostSource === 'root' ? 'root' : 'local');
        }
      }
      return;
    }

    if (pane.source === 'smb') {
      const share = smbShares.find((s) => s.id === pane.activeSmbShareId);
      if (!share || pane.currentPath === share.rootPath) return;
      const parent = pane.currentPath.slice(0, pane.currentPath.lastIndexOf('/'));
      updatePaneById(paneId, (p) => ({ ...p, currentPath: parent || share.rootPath, selectedIds: [] }));
      return;
    }

    if (pane.source === 'root') {
      if (pane.currentPath === '/') return;
      const idx = pane.currentPath.lastIndexOf('/');
      const parent = idx <= 0 ? '/' : pane.currentPath.slice(0, idx);
      navigatePaneToLocal(paneId, parent, 'root');
      return;
    }

    if (pane.currentPath === INTERNAL_STORAGE_ROOT || pane.currentPath === SD_CARD_ROOT) return;
    const idx = pane.currentPath.lastIndexOf('/');
    const parent = idx <= 0 ? INTERNAL_STORAGE_ROOT : pane.currentPath.slice(0, idx);
    navigatePaneToLocal(paneId, parent, 'local');
  };

  const transferNodesBetweenPanes = (
    sourcePaneId: PaneId,
    targetPaneId: PaneId,
    explicitIds: string[],
    deleteSource: boolean
  ) => {
    const srcPane = sourcePaneId === 'left' ? leftPane : rightPane;
    const dstPane = targetPaneId === 'left' ? leftPane : rightPane;

    const dstCheck = isPathRestricted(dstPane.currentPath, dstPane.source, permissions);
    if (dstPane.source === 'archive' || dstPane.source === 'root' || dstCheck.readOnly || dstCheck.restricted) {
      setToast('Target pane is read-only or protected. Choose a writable Local or SMB folder.');
      return;
    }

    const dstSource: 'local' | 'smb' = dstPane.source === 'smb' ? 'smb' : 'local';
    const dstShareId = dstSource === 'smb' ? dstPane.activeSmbShareId ?? undefined : undefined;
    const selectedRoots = nodes.filter((n) => explicitIds.includes(n.id));
    if (selectedRoots.length === 0) return;

    const toAdd: FileNode[] = [];
    const toRemoveIds = new Set<string>();

    for (const rootItem of selectedRoots) {
      if (rootItem.parentPath === dstPane.currentPath && rootItem.source === dstSource) {
        continue;
      }
      const subtree = getDescendantNodes(nodes, rootItem);
      const oldPrefix = rootItem.path;
      const newPrefix = `${dstPane.currentPath}/${rootItem.name}`;

      for (const item of subtree) {
        if (deleteSource) toRemoveIds.add(item.id);
        const rel = item.path === oldPrefix ? '' : item.path.slice(oldPrefix.length);
        const nextPath = `${newPrefix}${rel}`;
        const nextParent =
          item.path === oldPrefix
            ? dstPane.currentPath
            : `${newPrefix}${item.parentPath.slice(oldPrefix.length)}`;
        toAdd.push({
          ...item,
          id: `${dstSource}:${nextPath}`,
          path: nextPath,
          parentPath: nextParent,
          source: dstSource,
          smbShareId: dstShareId,
          isReadOnly: false,
          lastModifiedMillis: Date.now(),
        });
      }
    }

    if (toAdd.length === 0) {
      setToast('Items are already in the target directory.');
      return;
    }

    setNodes((prev) => {
      const nextIds = new Set(toAdd.map((n) => n.id));
      const filtered = prev.filter((n) => !toRemoveIds.has(n.id) && !nextIds.has(n.id));
      return [...filtered, ...toAdd];
    });

    updatePaneById(sourcePaneId, (p) => ({ ...p, selectedIds: [] }));
    setToast(
      `${deleteSource ? 'Moved' : 'Copied'} ${selectedRoots.length} item(s) to ${
        dstPane.source === 'smb' ? 'SMB Share' : dstPane.currentPath.split('/').pop()
      }`
    );
  };

  const handleCreateFolder = (paneId: PaneId, name: string) => {
    const pane = paneId === 'left' ? leftPane : rightPane;
    const src: 'local' | 'smb' = pane.source === 'smb' ? 'smb' : 'local';
    const fullPath = `${pane.currentPath}/${name}`;
    if (nodes.some((n) => n.path === fullPath && n.source === src)) {
      setToast(`Folder "${name}" already exists.`);
      return;
    }
    const newDir: FileNode = {
      id: `${src}:${fullPath}`,
      name,
      path: fullPath,
      parentPath: pane.currentPath,
      isDirectory: true,
      sizeBytes: 0,
      lastModifiedMillis: Date.now(),
      mimeType: 'inode/directory',
      source: src,
      smbShareId: pane.activeSmbShareId ?? undefined,
    };
    setNodes((prev) => [...prev, newDir]);
    setToast(`Created folder "${name}"`);
  };

  const handleCreateFile = (paneId: PaneId, name: string, content: string) => {
    const pane = paneId === 'left' ? leftPane : rightPane;
    const src: 'local' | 'smb' = pane.source === 'smb' ? 'smb' : 'local';
    const fullPath = `${pane.currentPath}/${name}`;
    const newFile: FileNode = {
      id: `${src}:${fullPath}`,
      name,
      path: fullPath,
      parentPath: pane.currentPath,
      isDirectory: false,
      sizeBytes: new Blob([content]).size,
      lastModifiedMillis: Date.now(),
      mimeType: guessMimeType(name),
      source: src,
      smbShareId: pane.activeSmbShareId ?? undefined,
      content,
    };
    setNodes((prev) => [...prev.filter((n) => n.id !== newFile.id), newFile]);
    setToast(`Saved "${name}"`);
  };

  const handleRenameNode = (node: FileNode, newName: string) => {
    const newPath = `${node.parentPath}/${newName}`;
    const subtree = getDescendantNodes(nodes, node);
    const oldPrefix = node.path;
    const removeIds = new Set(subtree.map((n) => n.id));

    const renamed = subtree.map((item) => {
      const rel = item.path === oldPrefix ? '' : item.path.slice(oldPrefix.length);
      const nextPath = `${newPath}${rel}`;
      const nextParent =
        item.path === oldPrefix
          ? node.parentPath
          : `${newPath}${item.parentPath.slice(oldPrefix.length)}`;
      return {
        ...item,
        id: `${item.source}:${nextPath}`,
        name: item.path === oldPrefix ? newName : item.name,
        path: nextPath,
        parentPath: nextParent,
        mimeType: item.path === oldPrefix && !item.isDirectory ? guessMimeType(newName) : item.mimeType,
        lastModifiedMillis: Date.now(),
      };
    });

    setNodes((prev) => [...prev.filter((n) => !removeIds.has(n.id)), ...renamed]);
    setToast(`Renamed to "${newName}"`);
  };

  const handleDeleteNodes = (paneId: PaneId, nodeIds: string[]) => {
    const targets = nodes.filter((n) => nodeIds.includes(n.id));
    const removeIds = new Set<string>();
    targets.forEach((t) => getDescendantNodes(nodes, t).forEach((d) => removeIds.add(d.id)));
    setNodes((prev) => prev.filter((n) => !removeIds.has(n.id)));
    updatePaneById(paneId, (p) => ({ ...p, selectedIds: [] }));
    setToast(`Deleted ${targets.length} item(s)`);
  };

  const handleCompressSelection = async (paneId: PaneId, zipName: string) => {
    const pane = paneId === 'left' ? leftPane : rightPane;
    const selected = nodes.filter((n) => pane.selectedIds.includes(n.id));
    if (selected.length === 0) return;
    const src: 'local' | 'smb' = pane.source === 'smb' ? 'smb' : 'local';
    const zipNode = await createZipNodeFromSelection(
      nodes,
      selected,
      pane.currentPath,
      zipName,
      src,
      pane.activeSmbShareId ?? undefined
    );
    setNodes((prev) => [...prev.filter((n) => n.id !== zipNode.id), zipNode]);
    updatePaneById(paneId, (p) => ({ ...p, selectedIds: [] }));
    setToast(`Created ${zipNode.name} (${selected.length} item(s) compressed)`);
  };

  const handleExtractArchive = async (
    paneId: PaneId,
    archiveNode: FileNode,
    toOtherPane: boolean
  ) => {
    const targetPane = toOtherPane ? (paneId === 'left' ? rightPane : leftPane) : (paneId === 'left' ? leftPane : rightPane);
    const destDir =
      targetPane.source === 'archive'
        ? archiveNode.parentPath
        : targetPane.currentPath;
    const destSource: 'local' | 'smb' = targetPane.source === 'smb' ? 'smb' : 'local';
    const destShareId = destSource === 'smb' ? targetPane.activeSmbShareId ?? undefined : undefined;

    const extracted = await extractArchiveToNodes(archiveNode, destDir, destSource, destShareId);
    setNodes((prev) => {
      const nextIds = new Set(extracted.map((e) => e.id));
      return [...prev.filter((n) => !nextIds.has(n.id)), ...extracted];
    });
    setToast(`Extracted "${archiveNode.name}" (${extracted.length} entries)`);
  };

  const handleUploadRealFiles = async (paneId: PaneId, fileList: FileList) => {
    const pane = paneId === 'left' ? leftPane : rightPane;
    const added: FileNode[] = [];

    for (const f of Array.from(fileList)) {
      const fullPath = `${pane.currentPath}/${f.name}`;
      const isZip = f.name.toLowerCase().endsWith('.zip');
      let zipBase64: string | undefined;
      let archiveEntries;
      let content: string | undefined;

      if (isZip) {
        const buf = await f.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        bytes.forEach((b) => (bin += String.fromCharCode(b)));
        zipBase64 = btoa(bin);
        archiveEntries = await parseZipEntriesFromBase64(zipBase64);
      } else if (f.size < 256_000 && (f.type.startsWith('text/') || /\.(md|json|kt|xml|svg|csv|log)$/i.test(f.name))) {
        content = await f.text();
      }

      added.push({
        id: `local:${fullPath}`,
        name: f.name,
        path: fullPath,
        parentPath: pane.currentPath,
        isDirectory: false,
        sizeBytes: f.size,
        lastModifiedMillis: f.lastModified || Date.now(),
        mimeType: f.type || guessMimeType(f.name),
        source: 'local',
        content,
        zipBase64,
        archiveEntries,
      });
    }

    setNodes((prev) => {
      const ids = new Set(added.map((a) => a.id));
      return [...prev.filter((n) => !ids.has(n.id)), ...added];
    });
    setToast(`Imported ${added.length} real file(s) into ${pane.currentPath.split('/').pop()}`);
  };

  const handleConnectSmb = (paneId: PaneId, cfg: Omit<SmbShareConfig, 'id' | 'rootPath'>) => {
    const id = `smb-${Date.now()}`;
    const rootPath = `smb://${cfg.host}/${cfg.shareName}`;
    const newShare: SmbShareConfig = { ...cfg, id, rootPath };
    setSmbShares((prev) => [...prev, newShare]);

    const rootDir: FileNode = {
      id: `smb:${rootPath}`,
      name: cfg.shareName,
      path: rootPath,
      parentPath: '',
      isDirectory: true,
      sizeBytes: 0,
      lastModifiedMillis: Date.now(),
      mimeType: 'inode/directory',
      source: 'smb',
      smbShareId: id,
    };
    const sampleFile: FileNode = {
      id: `smb:${rootPath}/welcome_smb.txt`,
      name: 'welcome_smb.txt',
      path: `${rootPath}/welcome_smb.txt`,
      parentPath: rootPath,
      isDirectory: false,
      sizeBytes: 184,
      lastModifiedMillis: Date.now(),
      mimeType: 'text/plain',
      source: 'smb',
      smbShareId: id,
      content: `Connected to ${rootPath} as ${cfg.username} (${cfg.domain})\nDrag or copy files here from your local pane.`,
    };
    setNodes((prev) => [...prev, rootDir, sampleFile]);
    navigatePaneToSmb(paneId, newShare);
    setToast(`Mounted SMB share ${rootPath}`);
  };

  const handleSwapPanes = () => {
    const prevLeft = leftPane;
    const prevRight = rightPane;
    setLeftPane({ ...prevRight, id: 'left' });
    setRightPane({ ...prevLeft, id: 'right' });
    setToast('Swapped Left and Right panes');
  };

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY_NODES);
    localStorage.removeItem(STORAGE_KEY_SMB);
    setNodes(INITIAL_FILESYSTEM_NODES);
    setSmbShares(INITIAL_SMB_SHARES);
    setLeftPane(DEFAULT_LEFT_PANE);
    setRightPane(DEFAULT_RIGHT_PANE);
    setToast('Reset filesystem to default Android storage state');
  };

  const selectedCount = activePane.selectedIds.length;
  const singleSelectedNode = useMemo(() => {
    if (selectedCount !== 1) return null;
    return nodes.find((n) => n.id === activePane.selectedIds[0]) ?? null;
  }, [activePane.selectedIds, nodes, selectedCount]);

  const sidebarContent = (
    <div className="flex flex-col h-full py-3 px-2.5 space-y-5 overflow-y-auto text-xs">
      <div>
        <div className="px-2.5 mb-1.5 font-semibold text-[11px] text-slate-500 dark:text-slate-400">
          Storage Volumes
        </div>
        <SidebarItem
          icon={Smartphone}
          label="Internal Storage"
          detail="128 GB"
          active={activePane.source === 'local' && activePane.currentPath.startsWith(INTERNAL_STORAGE_ROOT)}
          onClick={() => {
            navigatePaneToLocal(activePaneId, INTERNAL_STORAGE_ROOT, 'local');
            setMobileDrawerOpen(false);
          }}
        />
        <SidebarItem
          icon={Disc}
          label="SD Card (9C33-6BBD)"
          detail="64 GB"
          active={activePane.source === 'local' && activePane.currentPath.startsWith(SD_CARD_ROOT)}
          onClick={() => {
            navigatePaneToLocal(activePaneId, SD_CARD_ROOT, 'local');
            setMobileDrawerOpen(false);
          }}
        />
        <SidebarItem
          icon={Server}
          label="Root / System"
          detail={permissions.rootAccessGranted ? 'RW' : 'RO'}
          active={activePane.source === 'root'}
          onClick={() => {
            navigatePaneToLocal(activePaneId, '/', 'root');
            setMobileDrawerOpen(false);
          }}
        />
      </div>

      <div>
        <div className="px-2.5 mb-1.5 font-semibold text-[11px] text-slate-500 dark:text-slate-400">
          Quick Locations
        </div>
        {[
          { label: 'Downloads', path: `${INTERNAL_STORAGE_ROOT}/Downloads` },
          { label: 'Documents', path: `${INTERNAL_STORAGE_ROOT}/Documents` },
          { label: 'DCIM / Camera', path: `${INTERNAL_STORAGE_ROOT}/DCIM/Camera` },
          { label: 'Projects', path: `${INTERNAL_STORAGE_ROOT}/Projects/GalacticExplorer` },
          { label: 'Android / data', path: `${INTERNAL_STORAGE_ROOT}/Android/data` },
        ].map((item) => (
          <SidebarItem
            key={item.path}
            icon={FolderOpen}
            label={item.label}
            active={activePane.currentPath === item.path}
            onClick={() => {
              navigatePaneToLocal(activePaneId, item.path, 'local');
              setMobileDrawerOpen(false);
            }}
          />
        ))}
      </div>

      <div>
        <div className="px-2.5 mb-1.5 flex items-center justify-between">
          <span className="font-semibold text-[11px] text-slate-500 dark:text-slate-400">
            LAN SMB / CIFS
          </span>
          <button
            type="button"
            onClick={() => setModal({ type: 'smb-connect', paneId: activePaneId })}
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            title="Connect new SMB share"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
        {smbShares.map((share) => (
          <SidebarItem
            key={share.id}
            icon={Network}
            label={share.label}
            detail={share.host}
            active={activePane.source === 'smb' && activePane.activeSmbShareId === share.id}
            onClick={() => {
              navigatePaneToSmb(activePaneId, share);
              setMobileDrawerOpen(false);
            }}
          />
        ))}
      </div>

      <div>
        <div className="px-2.5 mb-1.5 font-semibold text-[11px] text-slate-500 dark:text-slate-400">
          LAN & System Tools
        </div>
        <SidebarItem
          icon={Wifi}
          label="Wi-Fi HTTP / FTP Server"
          detail={httpServer.isRunning ? 'On' : 'Off'}
          active={httpServer.isRunning}
          onClick={() => {
            setHttpServer((s) => ({
              ...s,
              rootPath: activePane.source === 'local' ? activePane.currentPath : INTERNAL_STORAGE_ROOT,
            }));
            setModal({ type: 'lan-server' });
            setMobileDrawerOpen(false);
          }}
        />
        <SidebarItem
          icon={ShieldCheck}
          label="Scoped Storage & SAF"
          detail={permissions.manageExternalStorageGranted ? 'Granted' : 'Limited'}
          onClick={() => {
            setModal({ type: 'scoped-storage' });
            setMobileDrawerOpen(false);
          }}
        />
        <SidebarItem
          icon={RotateCcw}
          label="Reset Demo Storage"
          onClick={handleResetDemo}
        />
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top App Bar */}
      <header className="h-14 shrink-0 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((v) => !v)}
            className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle storage drawer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: 'var(--m3-primary)' }}
            >
              <HardDrive className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
              Galactic Explorer
            </span>
          </div>
        </div>

        {/* Center Preview Controls: Dual-Pane vs Portrait Phone Tabbed Mode */}
        <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setLayoutMode('dual')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              layoutMode === 'dual'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Tablet className="w-3.5 h-3.5" />
            Dual-Pane
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('portrait')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              layoutMode === 'portrait'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Phone Tabs
          </button>
        </div>

        {/* Right Controls: Material You Seed, Theme, LAN Server */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800">
            <Palette className="w-3.5 h-3.5 text-slate-500" />
            {SEED_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeed(opt.id)}
                title={`Material You: ${opt.label}`}
                className={`w-4 h-4 rounded-full flex items-center justify-center transition-transform ${
                  seed === opt.id ? 'scale-110 ring-2 ring-offset-1 ring-slate-400 dark:ring-offset-slate-900' : ''
                }`}
                style={{ backgroundColor: opt.swatch }}
              >
                {seed === opt.id && <Check className="w-2.5 h-2.5 text-white" />}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setHttpServer((s) => ({
                ...s,
                rootPath: activePane.source === 'local' ? activePane.currentPath : INTERNAL_STORAGE_ROOT,
              }));
              setModal({ type: 'lan-server' });
            }}
            className={`h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
              httpServer.isRunning
                ? 'border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{httpServer.isRunning ? 'LAN Active' : 'LAN Server'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Contextual Multi-Select Action Bar */}
      {selectedCount > 0 && (
        <div
          className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: 'var(--m3-primary-container)', color: 'var(--m3-on-primary-container)' }}
        >
          <div className="flex items-center gap-2 font-semibold">
            <button
              type="button"
              onClick={() => updatePaneById(activePaneId, (p) => ({ ...p, selectedIds: [] }))}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              aria-label="Clear selection"
            >
              <X className="w-4 h-4" />
            </button>
            <span>
              {selectedCount} selected in {activePaneId === 'left' ? 'Pane 1' : 'Pane 2'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ActionChip
              icon={Copy}
              label={`Copy to ${activePaneId === 'left' ? 'Pane 2' : 'Pane 1'}`}
              onClick={() =>
                transferNodesBetweenPanes(activePaneId, inactivePane.id, activePane.selectedIds, false)
              }
            />
            <ActionChip
              icon={MoveRight}
              label={`Move to ${activePaneId === 'left' ? 'Pane 2' : 'Pane 1'}`}
              onClick={() =>
                transferNodesBetweenPanes(activePaneId, inactivePane.id, activePane.selectedIds, true)
              }
            />
            <ActionChip
              icon={FileArchive}
              label="Compress ZIP"
              onClick={() => setModal({ type: 'compress', paneId: activePaneId })}
            />
            {singleSelectedNode && !singleSelectedNode.isDirectory && (
              <ActionChip
                icon={Download}
                label="Export"
                onClick={() => triggerBrowserDownload(singleSelectedNode)}
              />
            )}
            <ActionChip
              icon={Trash2}
              label="Delete"
              onClick={() => handleDeleteNodes(activePaneId, activePane.selectedIds)}
            />
          </div>
        </div>
      )}

      {/* Main Content Area: Sidebar + Dual-Pane Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileDrawerOpen && (
          <div
            className="fixed inset-0 z-40 lg:hidden bg-slate-950/50"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <aside
              className="w-64 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Workspace */}
        <main className="flex-1 min-w-0 min-h-0 p-3 flex flex-col">
          {layoutMode === 'dual' ? (
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2.5">
              <ExplorerPane
                pane={leftPane}
                isActive={activePaneId === 'left'}
                allNodes={nodes}
                smbShares={smbShares}
                permissions={permissions}
                onActivate={() => setActivePaneId('left')}
                onUpdatePane={(u) => updatePaneById('left', u)}
                onNavigateToEntry={(entry) => handleNavigateToEntry('left', entry)}
                onNavigateBreadcrumb={(seg) => handleNavigateBreadcrumb('left', seg)}
                onNavigateUp={() => handleNavigateUp('left')}
                onJumpSource={(src) =>
                  navigatePaneToLocal('left', src === 'root' ? '/' : INTERNAL_STORAGE_ROOT, src === 'root' ? 'root' : 'local')
                }
                onDropFromOtherPane={(srcId, ids) => transferNodesBetweenPanes(srcId, 'left', ids, false)}
                onOpenNewFolder={() => setModal({ type: 'new-folder', paneId: 'left' })}
                onOpenNewFile={() => setModal({ type: 'new-file', paneId: 'left' })}
                onOpenRename={(node) => setModal({ type: 'rename', paneId: 'left', node })}
                onOpenProperties={(node) => setModal({ type: 'properties', paneId: 'left', node })}
                onOpenPreview={(node) => setModal({ type: 'preview', paneId: 'left', node })}
                onDeleteNodes={(ids) => handleDeleteNodes('left', ids)}
                onExtractArchive={(node, toOther) => handleExtractArchive('left', node, toOther)}
                onUploadRealFiles={(files) => handleUploadRealFiles('left', files)}
                onDownloadNode={triggerBrowserDownload}
                onOpenScopedStorageModal={() => setModal({ type: 'scoped-storage' })}
              />

              {/* Center Transfer Rail (Tablet / Landscape) */}
              <div className="hidden md:flex flex-col items-center justify-center gap-2 px-0.5">
                <button
                  type="button"
                  onClick={handleSwapPanes}
                  title="Swap Panes"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-600 dark:text-slate-300"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                {selectedCount > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        transferNodesBetweenPanes(activePaneId, inactivePane.id, activePane.selectedIds, false)
                      }
                      title={`Copy selected to ${activePaneId === 'left' ? 'Pane 2' : 'Pane 1'}`}
                      className="w-9 h-9 rounded-xl text-white inline-flex items-center justify-center shadow-xs"
                      style={{ backgroundColor: 'var(--m3-primary)' }}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        transferNodesBetweenPanes(activePaneId, inactivePane.id, activePane.selectedIds, true)
                      }
                      title={`Move selected to ${activePaneId === 'left' ? 'Pane 2' : 'Pane 1'}`}
                      className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center"
                    >
                      <MoveRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <ExplorerPane
                pane={rightPane}
                isActive={activePaneId === 'right'}
                allNodes={nodes}
                smbShares={smbShares}
                permissions={permissions}
                onActivate={() => setActivePaneId('right')}
                onUpdatePane={(u) => updatePaneById('right', u)}
                onNavigateToEntry={(entry) => handleNavigateToEntry('right', entry)}
                onNavigateBreadcrumb={(seg) => handleNavigateBreadcrumb('right', seg)}
                onNavigateUp={() => handleNavigateUp('right')}
                onJumpSource={(src) =>
                  navigatePaneToLocal('right', src === 'root' ? '/' : INTERNAL_STORAGE_ROOT, src === 'root' ? 'root' : 'local')
                }
                onDropFromOtherPane={(srcId, ids) => transferNodesBetweenPanes(srcId, 'right', ids, false)}
                onOpenNewFolder={() => setModal({ type: 'new-folder', paneId: 'right' })}
                onOpenNewFile={() => setModal({ type: 'new-file', paneId: 'right' })}
                onOpenRename={(node) => setModal({ type: 'rename', paneId: 'right', node })}
                onOpenProperties={(node) => setModal({ type: 'properties', paneId: 'right', node })}
                onOpenPreview={(node) => setModal({ type: 'preview', paneId: 'right', node })}
                onDeleteNodes={(ids) => handleDeleteNodes('right', ids)}
                onExtractArchive={(node, toOther) => handleExtractArchive('right', node, toOther)}
                onUploadRealFiles={(files) => handleUploadRealFiles('right', files)}
                onDownloadNode={triggerBrowserDownload}
                onOpenScopedStorageModal={() => setModal({ type: 'scoped-storage' })}
              />
            </div>
          ) : (
            /* Portrait Phone Tabbed Preview */
            <div className="flex-1 min-h-0 w-full max-w-[430px] mx-auto flex flex-col rounded-3xl border-4 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-lg">
              <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
                {(['left', 'right'] as const).map((id, index) => {
                  const p = id === 'left' ? leftPane : rightPane;
                  const active = activePaneId === id;
                  const leaf =
                    p.source === 'archive'
                      ? p.activeArchivePath?.split('/').pop()
                      : p.currentPath.split('/').filter(Boolean).pop() || '/';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActivePaneId(id)}
                      className={`py-2.5 px-3 text-xs font-semibold border-b-2 transition-colors truncate ${
                        active
                          ? 'border-[var(--m3-primary)] text-[var(--m3-primary)]'
                          : 'border-transparent text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Pane {index + 1}: {leaf}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 min-h-0 p-2">
                <ExplorerPane
                  pane={activePane}
                  isActive
                  allNodes={nodes}
                  smbShares={smbShares}
                  permissions={permissions}
                  onActivate={() => {}}
                  onUpdatePane={(u) => updatePaneById(activePaneId, u)}
                  onNavigateToEntry={(entry) => handleNavigateToEntry(activePaneId, entry)}
                  onNavigateBreadcrumb={(seg) => handleNavigateBreadcrumb(activePaneId, seg)}
                  onNavigateUp={() => handleNavigateUp(activePaneId)}
                  onJumpSource={(src) =>
                    navigatePaneToLocal(activePaneId, src === 'root' ? '/' : INTERNAL_STORAGE_ROOT, src === 'root' ? 'root' : 'local')
                  }
                  onDropFromOtherPane={() => {}}
                  onOpenNewFolder={() => setModal({ type: 'new-folder', paneId: activePaneId })}
                  onOpenNewFile={() => setModal({ type: 'new-file', paneId: activePaneId })}
                  onOpenRename={(node) => setModal({ type: 'rename', paneId: activePaneId, node })}
                  onOpenProperties={(node) => setModal({ type: 'properties', paneId: activePaneId, node })}
                  onOpenPreview={(node) => setModal({ type: 'preview', paneId: activePaneId, node })}
                  onDeleteNodes={(ids) => handleDeleteNodes(activePaneId, ids)}
                  onExtractArchive={(node, toOther) => handleExtractArchive(activePaneId, node, toOther)}
                  onUploadRealFiles={(files) => handleUploadRealFiles(activePaneId, files)}
                  onDownloadNode={triggerBrowserDownload}
                  onOpenScopedStorageModal={() => setModal({ type: 'scoped-storage' })}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Snackbar Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg flex items-center gap-3">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modals */}
      <Dialogs
        modal={modal}
        allNodes={nodes}
        httpServer={httpServer}
        permissions={permissions}
        onClose={() => setModal({ type: 'none' })}
        onCreateFolder={(name) => handleCreateFolder(modal.paneId ?? activePaneId, name)}
        onCreateFile={(name, content) =>
          handleCreateFile(modal.paneId ?? activePaneId, name, content)
        }
        onRenameNode={handleRenameNode}
        onCompressSelection={(zipName) =>
          handleCompressSelection(modal.paneId ?? activePaneId, zipName)
        }
        onSaveFileContent={(node, content) => {
          setNodes((prev) =>
            prev.map((n) =>
              n.id === node.id
                ? { ...n, content, sizeBytes: new Blob([content]).size, lastModifiedMillis: Date.now() }
                : n
            )
          );
          setToast(`Saved changes to ${node.name}`);
        }}
        onConnectSmb={(cfg) => handleConnectSmb(modal.paneId ?? activePaneId, cfg)}
        onUpdateHttpServer={setHttpServer}
        onOpenBrowserSim={() => setModal({ type: 'lan-browser-sim' })}
        onUpdatePermissions={setPermissions}
        onDownloadNode={triggerBrowserDownload}
        onExtractArchive={(node, toOther) =>
          handleExtractArchive(modal.paneId ?? activePaneId, node, toOther)
        }
      />
    </div>
  );
}

function SidebarItem({
  icon: Icon,
  label,
  detail,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  detail?: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors ${
        active
          ? 'font-semibold'
          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
      }`}
      style={
        active
          ? {
              backgroundColor: 'var(--m3-primary-container)',
              color: 'var(--m3-on-primary-container)',
            }
          : undefined
      }
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      {detail && (
        <span className="text-[11px] font-mono-tabular opacity-75 shrink-0">{detail}</span>
      )}
    </button>
  );
}

function ActionChip({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900 text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap"
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
}
