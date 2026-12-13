<?php

namespace Tests\Feature\CueSpace;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * Inertia pages are Vite entry points. If one page imports another, Rollup folds the imported page
 * into a shared chunk and the server can no longer find it in the manifest (a production-only 500).
 */
class FrontendStructureTest extends TestCase
{
    public function test_pages_never_import_other_pages(): void
    {
        $offenders = collect(File::allFiles(resource_path('js/pages')))
            ->filter(fn ($f) => preg_match("#from ['\"](@/pages/|\\.{1,2}/)#", $f->getContents()))
            ->map(fn ($f) => str_replace(resource_path('js').'/', '', $f->getPathname()))
            ->values();

        $this->assertSame([], $offenders->all(), 'Move shared UI into resources/js/components instead.');
    }

    public function test_every_rendered_component_has_a_page_file(): void
    {
        $components = collect(File::allFiles(app_path('Http/Controllers')))
            ->flatMap(fn ($f) => preg_match_all("#Inertia::render\\('([a-z0-9/-]+)'#", $f->getContents(), $m) ? $m[1] : [])
            ->unique();
        $this->assertNotEmpty($components);
        foreach ($components as $c) {
            $this->assertFileExists(resource_path("js/pages/{$c}.tsx"), "Missing page for Inertia component [{$c}]");
        }
    }
}
