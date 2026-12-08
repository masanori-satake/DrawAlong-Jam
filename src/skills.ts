// Bundled Skill install / update. The Skill ships inside the extension
// and is deployed into the user's personal skill folders:
//   ~/.agents/skills/drawalong-jam/   (GitHub Copilot)
//   ~/.kiro/skills/drawalong-jam/     (Kiro)
// A manifest in each skills root records the deployed version and file
// hashes, so an extension update can refresh an unmodified Skill
// automatically and ask before overwriting one the user edited.

import * as crypto from 'node:crypto';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';

export const SKILL_NAME = 'drawalong-jam';
const MANIFEST_NAME = '.drawalong-jam-manifest.json';

interface Manifest {
  version: string;
  files: Record<string, string>;
}

function hash(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export function personalSkillsRoots(): vscode.Uri[] {
  const home = os.homedir();
  return [
    vscode.Uri.file(path.join(home, '.agents', 'skills')),
    vscode.Uri.file(path.join(home, '.kiro', 'skills')),
  ];
}

async function readText(uri: vscode.Uri): Promise<string | null> {
  try {
    const bytes = await vscode.workspace.fs.readFile(uri);
    return Buffer.from(bytes).toString('utf8');
  } catch {
    return null;
  }
}

async function readManifest(root: vscode.Uri): Promise<Manifest | null> {
  const text = await readText(vscode.Uri.joinPath(root, MANIFEST_NAME));
  if (!text) return null;
  try {
    const m = JSON.parse(text) as Manifest;
    return typeof m.version === 'string' && m.files ? m : null;
  } catch {
    return null;
  }
}

async function bundledFiles(
  extensionUri: vscode.Uri,
): Promise<{ rel: string; content: string }[]> {
  const dir = vscode.Uri.joinPath(extensionUri, 'skills', SKILL_NAME);
  const entries = await vscode.workspace.fs.readDirectory(dir);
  const out: { rel: string; content: string }[] = [];
  for (const [file, type] of entries) {
    if (type !== vscode.FileType.File) continue;
    const content = await readText(vscode.Uri.joinPath(dir, file));
    if (content !== null) out.push({ rel: `${SKILL_NAME}/${file}`, content });
  }
  return out;
}

/** True when the deployed Skill differs from what we last deployed,
 * i.e. the user edited it. */
async function isEdited(root: vscode.Uri): Promise<boolean> {
  const manifest = await readManifest(root);
  if (!manifest) return false;
  for (const [rel, expected] of Object.entries(manifest.files)) {
    const current = await readText(
      vscode.Uri.joinPath(root, ...rel.split('/')),
    );
    if (current === null || hash(current) !== expected) return true;
  }
  return false;
}

export async function isSkillInstalled(): Promise<boolean> {
  for (const root of personalSkillsRoots()) {
    if (await readManifest(root)) return true;
  }
  return false;
}

async function deploy(
  extensionUri: vscode.Uri,
  version: string,
): Promise<void> {
  const files = await bundledFiles(extensionUri);
  for (const root of personalSkillsRoots()) {
    const manifest: Manifest = { version, files: {} };
    for (const f of files) {
      const target = vscode.Uri.joinPath(root, ...f.rel.split('/'));
      await vscode.workspace.fs.createDirectory(
        vscode.Uri.joinPath(root, SKILL_NAME),
      );
      await vscode.workspace.fs.writeFile(
        target,
        Buffer.from(f.content, 'utf8'),
      );
      manifest.files[f.rel] = hash(f.content);
    }
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(root, MANIFEST_NAME),
      Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8'),
    );
  }
}

const ja = () => vscode.env.language.startsWith('ja');

/** Install or update, asking first when the user edited the Skill. */
export async function installOrUpdateSkill(
  extensionUri: vscode.Uri,
  version: string,
  force: boolean,
): Promise<void> {
  if (!force) {
    for (const root of personalSkillsRoots()) {
      if (await isEdited(root)) {
        const overwrite = ja() ? '上書きする' : 'Overwrite';
        const pick = await vscode.window.showWarningMessage(
          ja()
            ? 'インストール済みの drawalong-jam スキルが編集されています。上書きしますか？'
            : 'The installed drawalong-jam Skill has been edited. Overwrite it?',
          overwrite,
          ja() ? 'やめる' : 'Cancel',
        );
        if (pick !== overwrite) return;
        break;
      }
    }
  }
  await deploy(extensionUri, version);
  void vscode.window.showInformationMessage(
    ja()
      ? 'drawalong-jam スキルを個人フォルダにインストールしました。'
      : 'Installed the drawalong-jam Skill into your personal folders.',
  );
}

/** On startup: offer the first install; refresh an unmodified Skill
 * after an extension update; ask about an edited one. */
export async function ensureSkill(
  context: vscode.ExtensionContext,
): Promise<void> {
  const version = String(context.extension.packageJSON.version ?? '');
  const installed = await isSkillInstalled();
  if (!installed) {
    if (context.globalState.get<boolean>('drawalong.skillOfferDeclined')) {
      return;
    }
    const install = ja() ? 'インストールする' : 'Install';
    const pick = await vscode.window.showInformationMessage(
      ja()
        ? 'DrawAlong-Jam のスキルを個人フォルダに入れますか？ Copilot と Kiro がボードを描けるようになります。'
        : 'Install the DrawAlong-Jam Skill into your personal folders? Copilot and Kiro will be able to draw boards.',
      install,
      ja() ? '今はしない' : 'Not now',
    );
    if (pick === install) {
      await deploy(context.extensionUri, version);
    } else {
      await context.globalState.update('drawalong.skillOfferDeclined', true);
    }
    return;
  }
  let stale = false;
  let edited = false;
  for (const root of personalSkillsRoots()) {
    const manifest = await readManifest(root);
    if (manifest && manifest.version !== version) stale = true;
    if (await isEdited(root)) edited = true;
  }
  if (stale && !edited) {
    await deploy(context.extensionUri, version);
  } else if (stale && edited) {
    await installOrUpdateSkill(context.extensionUri, version, false);
  }
}

export async function removeSkill(): Promise<void> {
  for (const root of personalSkillsRoots()) {
    try {
      await vscode.workspace.fs.delete(
        vscode.Uri.joinPath(root, SKILL_NAME),
        { recursive: true },
      );
    } catch {
      // not installed there
    }
    try {
      await vscode.workspace.fs.delete(
        vscode.Uri.joinPath(root, MANIFEST_NAME),
      );
    } catch {
      // not installed there
    }
  }
  void vscode.window.showInformationMessage(
    ja()
      ? 'drawalong-jam スキルを削除しました。'
      : 'Removed the drawalong-jam Skill.',
  );
}
