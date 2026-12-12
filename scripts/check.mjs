import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, RELEASE_FILES, readProject, releaseNotes } from './project.mjs';

// Keep validation separate from CLI error reporting so failures propagate to one
// handler instead of being thrown and caught inside the same validation block.
function checkProject() {
    const { manifest, pkg } = readProject();

    for (const file of RELEASE_FILES) {
        if (!existsSync(resolve(ROOT, file))) {
            throw new Error(`Missing release file: ${file}`);
        }
    }

    const references = [
        manifest.background.service_worker,
        manifest.action.default_popup,
        manifest.options_ui.page,
        ...manifest.content_scripts.flatMap((script) => script.js),
    ];

    for (const file of references) {
        if (!existsSync(resolve(ROOT, file))) {
            throw new Error(`Manifest references a missing file: ${file}`);
        }
    }

    // Check source and tests without walking generated archives or dependency
    // trees. Use this process's Node binary for consistent syntax support.
    function collectScriptPaths(directoryPath) {
        const directoryEntries = readdirSync(directoryPath, { withFileTypes: true });

        return directoryEntries.flatMap((entry) => {
            const isHiddenEntry = entry.name.startsWith('.');
            const isExcludedEntry = ['node_modules', 'dist', 'coverage'].includes(entry.name);

            if (isHiddenEntry || isExcludedEntry) {
                return [];
            }

            const entryPath = resolve(directoryPath, entry.name);

            if (entry.isDirectory()) {
                return collectScriptPaths(entryPath);
            }

            const isJavaScriptFile = /\.(?:cjs|mjs|js)$/.test(entry.name);

            if (!isJavaScriptFile) {
                return [];
            }

            return [entryPath];
        });
    }

    const scriptPaths = collectScriptPaths(ROOT);

    for (const scriptPath of scriptPaths) {
        const syntaxCheck = spawnSync(process.execPath, ['--check', scriptPath], {
            encoding: 'utf8',
        });

        if (syntaxCheck.error || syntaxCheck.status !== 0) {
            const errorMessage = syntaxCheck.error?.message || syntaxCheck.stderr;

            throw new Error(errorMessage);
        }
    }

    const args = process.argv.slice(2);

    // Release CI opts into tag/changelog checks; ordinary development can validate
    // an Unreleased tree without requiring a prepared version section.
    if (args.length) {
        if (args.length !== 2 || args[0] !== '--tag' || args[1] !== `v${pkg.version}`) {
            throw new Error(`The release tag must be v${pkg.version}.`);
        }

        releaseNotes(readFileSync(resolve(ROOT, 'CHANGELOG.md'), 'utf8'), pkg.version);
    }

    console.log(
        `Checks passed: version ${pkg.version}, manifest files, release files, and JavaScript syntax.`
    );
}

try {
    checkProject();
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
