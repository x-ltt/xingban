import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { posix } from 'node:path';
import ts from 'typescript';
import { parse } from 'vue/compiler-sfc';
import { createMemoryHistory, createRouter } from 'vue-router';
import { expect, it } from 'vitest';
import hashes from '../evaluation/history/source-hashes.json';
import { demoRoutes } from '../src/routing/demo';
import { FAMILY_ROUTES } from '../src/routing/navigation';
import { scrollBehavior } from '../src/routing/scroll';

function imports(file: string) {
  let code = readFileSync(file, 'utf8');
  if (file.endsWith('.vue')) {
    const { script, scriptSetup } = parse(code, { filename: file }).descriptor;
    code = [script?.content, scriptSetup?.content].join('\n');
  }
  return ts.preProcessFile(code, true, true).importedFiles.map(({ fileName }) => {
    if (fileName.startsWith('.')) return posix.join(posix.dirname(file), fileName);
    return fileName.replace(/^@\//, 'src/');
  });
}

it('浏览器代码与工具分离，家庭模块不直接读取演示仓库', () => {
  const violations: string[] = [];
  for (const path of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    const file = 'src/' + path.replaceAll('\\', '/');
    if (!/\.(vue|[cm]?[jt]s)$/.test(file)) continue;
    for (const dep of imports(file)) {
      if (
        isBuiltin(dep) ||
        /^(server|evaluation|build|tests|e2e)\//.test(dep) ||
        (file.startsWith('src/family/') && /^src\/(stores\/demo|views\/|DemoShell|router\b)/.test(dep)) ||
        (file.startsWith('src/data/') && /^src\/(stores|views|components)\//.test(dep)) ||
        (file.startsWith('src/family/language/') &&
          (/^(vue|vue-router|pinia)(\/|$)/.test(dep) || dep.endsWith('.vue')))
      )
        violations.push(file + ' -> ' + dep);
    }
  }
  expect(violations).toEqual([]);
});

it('历史输入保持冻结，换行按 LF 比较', () => {
  for (const [file, hash] of Object.entries(hashes)) {
    const content = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
    expect(createHash('sha256').update(content).digest('hex'), file).toBe(hash);
  }
});

it('演示导航可达，返回时优先恢复原位置', () => {
  const router = createRouter({ history: createMemoryHistory(), routes: demoRoutes });
  for (const item of FAMILY_ROUTES)
    expect(router.resolve(item.path).matched.length, item.path).toBeGreaterThan(0);
  const from = router.currentRoute.value;
  const to = { ...from, name: 'child-profile', hash: '#assessment-tools' };
  expect(scrollBehavior(to, from, null)).toEqual({ el: '#assessment-tools', top: 122 });
  expect(scrollBehavior(to, from, { top: 410, left: 0 })).toEqual({ top: 410, left: 0 });
  expect(scrollBehavior(from, to, null)).toEqual({ top: 0 });
});
