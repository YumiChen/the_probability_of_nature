// Commits the built site in dist/ to the gh-pages branch and pushes it.
// Works through a temporary index, so your checkout and current branch are never touched.
//   npm run deploy                 build, commit, push
//   npm run deploy -- --no-push    build and commit locally only
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BRANCH = 'gh-pages', REMOTE = 'origin', DIST = resolve('dist');
const push = !process.argv.includes('--no-push');
const git = (args, env = {}) => execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const tryGit = (args) => { try { return execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim(); } catch { return ''; } };

if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/index.html is missing. Run "npm run build" first.');
writeFileSync(join(DIST, '.nojekyll'), ''); // serve the files exactly as they are

// Start from what is already published, so the push never overwrites another deploy.
const published = git(['ls-remote', REMOTE, `refs/heads/${BRANCH}`]);
if (published) git(['fetch', '--quiet', REMOTE, `+refs/heads/${BRANCH}:refs/remotes/${REMOTE}/${BRANCH}`]);
const parent = tryGit(['rev-parse', '--verify', '--quiet', published ? `refs/remotes/${REMOTE}/${BRANCH}` : `refs/heads/${BRANCH}`]);

const temp = mkdtempSync(join(tmpdir(), 'deploy-'));
try {
  const env = { GIT_INDEX_FILE: join(temp, 'index'), GIT_WORK_TREE: DIST, GIT_DIR: resolve(git(['rev-parse', '--git-dir'])) };
  git(['add', '--all', '--force', '.'], env);
  const tree = git(['write-tree'], env);
  if (parent && tree === git(['rev-parse', `${parent}^{tree}`])) {
    git(['update-ref', `refs/heads/${BRANCH}`, parent]);
    console.log('The built site has not changed since the last deploy.');
  } else {
    const source = git(['rev-parse', '--short', 'HEAD']) + (git(['status', '--porcelain']) ? ' with uncommitted changes' : '');
    const commit = git(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', `Deploy site from ${source}`]);
    git(['update-ref', `refs/heads/${BRANCH}`, commit]);
    console.log(`Committed the site to ${BRANCH} (${commit.slice(0, 7)}).`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

if (push) {
  git(['push', REMOTE, `refs/heads/${BRANCH}:refs/heads/${BRANCH}`]);
  console.log(`Pushed ${BRANCH}. GitHub Pages usually updates within a minute or two.`);
} else console.log('Not pushed. Run "npm run deploy" to publish.');
