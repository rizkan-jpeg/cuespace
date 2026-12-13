<?php

use App\Services\ReservationService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('cuespace:sweep', function (ReservationService $reservations) {
    [$expired, $noShows] = $reservations->sweep();
    $this->info("Expired holds: {$expired} · No-shows: {$noShows}");
})->purpose('Release unpaid booking holds and mark no-shows');

// Holds expire after 15 minutes and no-shows are called 20 minutes after start, so a 5-minute sweep is precise enough.
Schedule::command('cuespace:sweep')->everyFiveMinutes()->withoutOverlapping();
