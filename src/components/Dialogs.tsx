import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderLock,
  Globe,
  HardDrive,
  Network,
  Save,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import {
  FileNode,
  HttpServerConfig,
  ModalState,
  ScopedStorageConfig,
  SmbShareConfig,
} from '../types/explorer';
import { formatBytes, formatDateShort, isArchiveNode } from '../services/fileEngine';
import { QrCodeCanvas } from './QrCodeCanvas';

interface DialogsProps {
  modal: ModalState;
  allNodes: FileNode[];
  httpServer: HttpServerConfig;
  permissions: ScopedStorageConfig;
  onClose: () => void;
  onCreateFolder: (name: string) => void;
  onCreateFile: (name: string, content: string) => void;
  onRenameNode: (node: FileNode, newName: string) => void;
  onCompressSelection: (zipName: string) => void;
  onSaveFileContent: (node: FileNode, content: string) => void;
  onConnectSmb: (config: Omit<SmbShareConfig, 'id' | 'rootPath'>) => void;
  onUpdateHttpServer: (updater: (prev: HttpServerConfig) => HttpServerConfig) => void;
  onOpenBrowserSim: () => void;
  onUpdatePermissions: (updater: (prev: ScopedStorageConfig) => ScopedStorageConfig) => void;
  onDownloadNode: (node: FileNode) => void;
  onExtractArchive: (node: FileNode, toOtherPane: boolean) => void;
}

export function Dialogs({
  modal,
  allNodes,
  httpServer,
  permissions,
  onClose,
  onCreateFolder,
  onCreateFile,
  onRenameNode,
  onCompressSelection,
  onSaveFileContent,
  onConnectSmb,
  onUpdateHttpServer,
  onOpenBrowserSim,
  onUpdatePermissions,
  onDownloadNode,
  onExtractArchive,
}: DialogsProps) {
  const [textValue, setTextValue] = useState('');
  const [editorText, setEditorText] = useState('');
  const [smbHost, setSmbHost] = useState('192.168.1.45');
  const [smbShare, setSmbShare] = useState('Public');
  const [smbUser, setSmbUser] = useState('guest');
  const [smbDomain, setSmbDomain] = useState('WORKGROUP');
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    setCopiedUrl(false);
    if (modal.type === 'new-folder') setTextValue('New Folder');
    if (modal.type === 'new-file') {
      setTextValue('notes.md');
      setEditorText('# Offline Notes\n\nCreated in Galactic Explorer.');
    }
    if (modal.type === 'rename' && modal.node) setTextValue(modal.node.name);
    if (modal.type === 'compress') setTextValue('galactic_archive.zip');
    if (modal.type === 'preview' && modal.node) {
      setEditorText(
        modal.node.content ??
          `Binary or media file (${modal.node.mimeType})\nSize: ${formatBytes(modal.node.sizeBytes)}\nPath: ${modal.node.path}`
      );
    }
  }, [modal]);

  if (modal.type === 'none') return null;

  const serverUrl =
    httpServer.protocol === 'HTTP'
      ? `http://${httpServer.ipAddress}:${httpServer.port}`
      : `ftp://${httpServer.ipAddress}:2121`;

  const serverFiles = allNodes.filter(
    (n) => n.source === 'local' && n.parentPath === httpServer.rootPath
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* New Folder / Rename / Compress */}
        {(modal.type === 'new-folder' || modal.type === 'rename' || modal.type === 'compress') && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = textValue.trim();
              if (!clean) return;
              if (modal.type === 'new-folder') onCreateFolder(clean);
              if (modal.type === 'rename' && modal.node) onRenameNode(modal.node, clean);
              if (modal.type === 'compress') onCompressSelection(clean);
              onClose();
            }}
          >
            <ModalHeader
              title={
                modal.type === 'new-folder'
                  ? 'Create Folder'
                  : modal.type === 'rename'
                  ? `Rename ${modal.node?.name}`
                  : 'Compress Selection to ZIP'
              }
              onClose={onClose}
            />
            <div className="p-5 space-y-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {modal.type === 'compress' ? 'Archive filename (.zip)' : 'Name'}
              </label>
              <input
                type="text"
                autoFocus
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-[var(--m3-primary)]"
              />
            </div>
            <ModalFooter
              onClose={onClose}
              confirmLabel={
                modal.type === 'new-folder'
                  ? 'Create'
                  : modal.type === 'rename'
                  ? 'Rename'
                  : 'Compress ZIP'
              }
            />
          </form>
        )}

        {/* New File */}
        {modal.type === 'new-file' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!textValue.trim()) return;
              onCreateFile(textValue.trim(), editorText);
              onClose();
            }}
          >
            <ModalHeader title="Create Text / Code File" onClose={onClose} />
            <div className="p-5 space-y-3">
              <input
                type="text"
                autoFocus
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
                placeholder="filename.txt"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-[var(--m3-primary)]"
              />
              <textarea
                rows={7}
                value={editorText}
                onChange={(e) => setEditorText(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-tabular text-xs focus:outline-none focus:border-[var(--m3-primary)]"
              />
            </div>
            <ModalFooter onClose={onClose} confirmLabel="Save File" />
          </form>
        )}

        {/* Properties */}
        {modal.type === 'properties' && modal.node && (
          <div>
            <ModalHeader title="File Properties" onClose={onClose} />
            <div className="p-5 space-y-3 text-sm">
              <PropRow label="Name" value={modal.node.name} />
              <PropRow label="Path" value={modal.node.path} mono />
              <PropRow label="Source" value={modal.node.source.toUpperCase()} />
              <PropRow label="MIME Type" value={modal.node.mimeType} mono />
              <PropRow
                label="Size"
                value={
                  modal.node.isDirectory
                    ? 'Directory'
                    : `${formatBytes(modal.node.sizeBytes)} (${modal.node.sizeBytes.toLocaleString()} bytes)`
                }
                mono
              />
              <PropRow label="Modified" value={formatDateShort(modal.node.lastModifiedMillis)} mono />
              <PropRow
                label="Permissions"
                value={modal.node.isReadOnly ? 'r-- (Read-Only)' : 'rw- (Read / Write)'}
                mono
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              {isArchiveNode(modal.node) && (
                <button
                  type="button"
                  onClick={() => {
                    onExtractArchive(modal.node!, false);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Extract Archive
                </button>
              )}
              {!modal.node.isDirectory && (
                <button
                  type="button"
                  onClick={() => onDownloadNode(modal.node!)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--m3-primary)' }}
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* File Inspector / Editor */}
        {modal.type === 'preview' && modal.node && (
          <div>
            <ModalHeader title={modal.node.name} subtitle={modal.node.path} onClose={onClose} />
            <div className="p-5 space-y-3">
              {modal.node.content !== undefined ? (
                <textarea
                  rows={12}
                  readOnly={Boolean(modal.node.isReadOnly)}
                  value={editorText}
                  onChange={(e) => setEditorText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-tabular text-xs leading-relaxed focus:outline-none focus:border-[var(--m3-primary)]"
                />
              ) : (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-center space-y-2">
                  <HardDrive className="w-8 h-8 mx-auto text-slate-400" />
                  <p className="text-sm font-medium">{modal.node.mimeType}</p>
                  <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    {formatBytes(modal.node.sizeBytes)} · Binary preview unavailable in browser sandbox
                  </p>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onDownloadNode(modal.node!)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Close
                </button>
                {modal.node.content !== undefined && !modal.node.isReadOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveFileContent(modal.node!, editorText);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-white inline-flex items-center gap-1.5"
                    style={{ backgroundColor: 'var(--m3-primary)' }}
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Changes
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SMB/CIFS Network Connect */}
        {modal.type === 'smb-connect' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!smbHost.trim() || !smbShare.trim()) return;
              onConnectSmb({
                label: `${smbShare.trim()} (${smbHost.trim()})`,
                host: smbHost.trim(),
                shareName: smbShare.trim(),
                username: smbUser.trim() || 'guest',
                domain: smbDomain.trim() || 'WORKGROUP',
              });
              onClose();
            }}
          >
            <ModalHeader
              title="Connect SMB / CIFS Share"
              subtitle="Offline Wi-Fi LAN client via smbj"
              onClose={onClose}
            />
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Host / LAN IP
                  </label>
                  <input
                    type="text"
                    value={smbHost}
                    onChange={(e) => setSmbHost(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-tabular text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Share Name
                  </label>
                  <input
                    type="text"
                    value={smbShare}
                    onChange={(e) => setSmbShare(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    value={smbUser}
                    onChange={(e) => setSmbUser(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Workgroup / Domain
                  </label>
                  <input
                    type="text"
                    value={smbDomain}
                    onChange={(e) => setSmbDomain(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
            </div>
            <ModalFooter onClose={onClose} confirmLabel="Mount Share" />
          </form>
        )}

        {/* Built-in LAN HTTP/FTP Server */}
        {modal.type === 'lan-server' && (
          <div>
            <ModalHeader
              title="Built-in LAN Server"
              subtitle="Offline Wi-Fi / Hotspot file sharing via Ktor CIO & Mina FTP"
              onClose={onClose}
            />
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                <div className="flex items-center gap-3 min-w-0">
                  <Wifi className={`w-5 h-5 shrink-0 ${httpServer.isRunning ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">
                      {httpServer.isRunning ? `${httpServer.protocol} Server Running` : 'Server Stopped'}
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 truncate">
                      Root: {httpServer.rootPath}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateHttpServer((s) => ({ ...s, isRunning: !s.isRunning }))}
                  className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                    httpServer.isRunning
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'text-white'
                  }`}
                  style={!httpServer.isRunning ? { backgroundColor: 'var(--m3-primary)' } : undefined}
                >
                  {httpServer.isRunning ? 'Stop Server' : 'Start Server'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Protocol
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {(['HTTP', 'FTP'] as const).map((proto) => (
                      <button
                        key={proto}
                        type="button"
                        onClick={() => onUpdateHttpServer((s) => ({ ...s, protocol: proto }))}
                        className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                          httpServer.protocol === proto
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {proto}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Port
                  </label>
                  <input
                    type="number"
                    value={httpServer.protocol === 'HTTP' ? httpServer.port : 2121}
                    onChange={(e) =>
                      onUpdateHttpServer((s) => ({ ...s, port: Number(e.target.value) || 8080 }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-tabular text-xs"
                  />
                </div>
              </div>

              {httpServer.isRunning && (
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
                  <QrCodeCanvas value={serverUrl} size={136} />
                  <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Scan or open from any device on the same Wi-Fi network:
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--m3-primary)] break-all">
                      {serverUrl}
                    </div>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(serverUrl);
                          setCopiedUrl(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedUrl ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedUrl ? 'Copied' : 'Copy URL'}
                      </button>
                      {httpServer.protocol === 'HTTP' && (
                        <button
                          type="button"
                          onClick={onOpenBrowserSim}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-white inline-flex items-center gap-1.5"
                          style={{ backgroundColor: 'var(--m3-primary)' }}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Web Preview
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Simulated LAN Browser View (what desktop browsers see when visiting the QR URL) */}
        {modal.type === 'lan-browser-sim' && (
          <div>
            <ModalHeader
              title={`Browser Preview · ${serverUrl}`}
              subtitle={`Serving ${httpServer.rootPath} over local Wi-Fi`}
              onClose={onClose}
            />
            <div className="p-5 space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
                <div className="px-3.5 py-2 border-b border-slate-800 flex items-center gap-2 text-xs text-slate-400 font-mono-tabular">
                  <Globe className="w-3.5 h-3.5 text-sky-400" />
                  <span>{serverUrl}/?path={encodeURIComponent(httpServer.rootPath)}</span>
                </div>
                <div className="p-4 max-h-72 overflow-y-auto space-y-1.5">
                  <div className="text-sm font-semibold mb-2">
                    Index of {httpServer.rootPath}
                  </div>
                  {serverFiles.length === 0 ? (
                    <div className="text-xs text-slate-400">Directory is empty.</div>
                  ) : (
                    serverFiles.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between py-1.5 px-2.5 rounded-lg hover:bg-slate-900 text-xs"
                      >
                        <span className="truncate font-mono-tabular">
                          {f.isDirectory ? `${f.name}/` : f.name}
                        </span>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono-tabular text-slate-400">
                            {f.isDirectory ? 'DIR' : formatBytes(f.sizeBytes)}
                          </span>
                          {!f.isDirectory && (
                            <button
                              type="button"
                              onClick={() => onDownloadNode(f)}
                              className="text-sky-400 hover:underline font-medium"
                            >
                              Download
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--m3-primary)' }}
              >
                Close Preview
              </button>
            </div>
          </div>
        )}

        {/* Scoped Storage & Root Permissions Simulator */}
        {modal.type === 'scoped-storage' && (
          <div>
            <ModalHeader
              title="Android 11+ Scoped Storage & Root"
              subtitle="Test runtime permissions and SAF behavior live in the explorer"
              onClose={onClose}
            />
            <div className="p-5 space-y-3">
              <PermissionToggleRow
                icon={ShieldCheck}
                title="MANAGE_EXTERNAL_STORAGE"
                description="All Files Access via Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION"
                enabled={permissions.manageExternalStorageGranted}
                onToggle={() =>
                  onUpdatePermissions((p) => ({
                    ...p,
                    manageExternalStorageGranted: !p.manageExternalStorageGranted,
                  }))
                }
              />
              <PermissionToggleRow
                icon={FolderLock}
                title="SAF Tree: /Android/data"
                description="Persistable DocumentFile access via ACTION_OPEN_DOCUMENT_TREE"
                enabled={permissions.safAndroidDataGranted}
                onToggle={() =>
                  onUpdatePermissions((p) => ({
                    ...p,
                    safAndroidDataGranted: !p.safAndroidDataGranted,
                  }))
                }
              />
              <PermissionToggleRow
                icon={HardDrive}
                title="SAF Tree: SD Card (9C33-6BBD)"
                description="Removable volume write grant via takePersistableUriPermission()"
                enabled={permissions.safSdCardGranted}
                onToggle={() =>
                  onUpdatePermissions((p) => ({
                    ...p,
                    safSdCardGranted: !p.safSdCardGranted,
                  }))
                }
              />
              <PermissionToggleRow
                icon={Network}
                title="Root Access (su mount rw)"
                description="When disabled, /system and /proc fall back to safe read-only browsing"
                enabled={permissions.rootAccessGranted}
                onToggle={() =>
                  onUpdatePermissions((p) => ({
                    ...p,
                    rootAccessGranted: !p.rootAccessGranted,
                  }))
                }
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--m3-primary)' }}
              >
                Apply Permissions
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ModalHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  return (
    <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</p>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        aria-label="Close dialog"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function ModalFooter({ onClose, confirmLabel }: { onClose: () => void; confirmLabel: string }) {
  return (
    <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={onClose}
        className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        Cancel
      </button>
      <button
        type="submit"
        className="px-4 py-2 rounded-lg text-xs font-medium text-white"
        style={{ backgroundColor: 'var(--m3-primary)' }}
      >
        {confirmLabel}
      </button>
    </div>
  );
}

function PropRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0">
      <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{label}</span>
      <span className={`text-xs text-right break-all ${mono ? 'font-mono-tabular' : 'font-medium'}`}>
        {value}
      </span>
    </div>
  );
}

function PermissionToggleRow({
  icon: Icon,
  title,
  description,
  enabled,
  onToggle,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
      <div className="flex items-start gap-3 min-w-0">
        <Icon className="w-4 h-4 mt-0.5 text-[var(--m3-primary)] shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{title}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
            {description}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors ${
          enabled
            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
        }`}
      >
        {enabled ? 'Granted' : 'Revoked'}
      </button>
    </div>
  );
}
