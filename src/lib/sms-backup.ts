// The hosted school web app has no local device link. Backup is desktop-only.
export async function stageSmsBackup(_messages: unknown[], _actor: unknown): Promise<boolean> { return false; }
export async function sendSmsBackup<T>(_messages: unknown[]): Promise<T | null> { return null; }
export async function finishSmsBackup(_ids: string[]) {}
export async function smsBackupStatus(): Promise<{ pending: number } | null> { return null; }
export async function smsBackupList(_query: URLSearchParams): Promise<unknown | null> { return null; }
export async function smsBackupReady(): Promise<boolean> { return false; }
