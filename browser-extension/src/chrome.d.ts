// Manifest V3 platform calls used by this extension.
interface ChromeEvent<Args extends unknown[]> {
  addListener(listener: (...args: Args) => void): void;
}
interface ExtensionTab { id?: number; url?: string; incognito?: boolean }
interface ExtensionWindow { id?: number; focused: boolean; incognito?: boolean; type?: string }
interface ExtensionAlarm { name: string }

declare const chrome: {
  runtime: {
    id: string;
    lastError?: { message?: string };
    getURL(path: string): string;
    onInstalled: ChromeEvent<[]>;
    onStartup: ChromeEvent<[]>;
    onMessage: ChromeEvent<[unknown, { id?: string; url?: string }, (response: unknown) => void]>;
    sendMessage(message: unknown, response: (result: unknown) => void): void;
    openOptionsPage(): Promise<void>;
  };
  windows: {
    WINDOW_ID_NONE: number;
    getLastFocused(): Promise<ExtensionWindow>;
    onFocusChanged: ChromeEvent<[number]>;
  };
  tabs: {
    query(options: { active: boolean; windowId: number }): Promise<ExtensionTab[]>;
    create(options: { url: string }): Promise<unknown>;
    getCurrent(): Promise<ExtensionTab | undefined>;
    remove(tabId: number): Promise<void>;
    onActivated: ChromeEvent<[]>;
    onRemoved: ChromeEvent<[]>;
    onUpdated: ChromeEvent<[number, { url?: string }]>;
  };
  idle: {
    queryState(seconds: number): Promise<'active' | 'idle' | 'locked'>;
    setDetectionInterval(seconds: number): void;
    onStateChanged: ChromeEvent<['active' | 'idle' | 'locked']>;
  };
  storage: {
    local: ExtensionStorage;
    session: ExtensionStorage;
  };
  alarms: {
    create(name: string, options: { periodInMinutes: number }): Promise<void>;
    get(name: string): Promise<ExtensionAlarm | undefined>;
    clear(name: string): Promise<boolean>;
    onAlarm: ChromeEvent<[ExtensionAlarm]>;
  };
  permissions: {
    request(value: { permissions: string[] }): Promise<boolean>;
    remove(value: { permissions: string[] }): Promise<boolean>;
    contains(value: { permissions: string[] }): Promise<boolean>;
    onRemoved: ChromeEvent<[{ permissions?: string[] }]>;
  };
  notifications?: {
    create(id: string, options: { type: 'basic'; iconUrl: string; title: string; message: string }): Promise<string>;
    clear(id: string): Promise<boolean>;
    getPermissionLevel(): Promise<'granted' | 'denied'>;
    onClicked: ChromeEvent<[string]>;
  };
};

interface ExtensionStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(values: Record<string, unknown>): Promise<void>;
  setAccessLevel(value: { accessLevel: 'TRUSTED_CONTEXTS' }): Promise<void>;
}
