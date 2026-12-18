import type { CosmicStore } from '../data/multiverse'

export function sanitizeWorkspaceBackup(store: CosmicStore): CosmicStore
export function serializeWorkspaceBackup(store: CosmicStore): string
export function restoreWorkspaceBackup(serialized: string, ownerId: string): CosmicStore
