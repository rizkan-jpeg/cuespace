<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\Customer;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\Owner;
use App\Http\Controllers\Pos;
use App\Http\Controllers\PublicController;
use Illuminate\Support\Facades\Route;

// Public
Route::get('/', [PublicController::class, 'home'])->name('home');
Route::get('tournaments', [PublicController::class, 'tournaments'])->name('tournaments.index');
Route::get('tournaments/{tournament}', [PublicController::class, 'tournament'])->name('tournaments.show');

Route::middleware('auth')->group(function () {
    // Each role lands on its own home.
    Route::get('dashboard', fn () => redirect()->route(request()->user()->role->homeRoute()))->name('dashboard');

    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::post('notifications/{id}/read', [NotificationController::class, 'read'])->name('notifications.read');

    // Invoices: customers see their own, staff see all (checked in the controller).
    Route::get('invoices/{invoice:number}', [InvoiceController::class, 'show'])->name('invoices.show');
    Route::get('invoices/{invoice:number}/pdf', [InvoiceController::class, 'pdf'])->name('invoices.pdf');

    // Customer
    Route::middleware('role:customer')->group(function () {
        Route::get('home', [Customer\DashboardController::class, 'index'])->name('customer.dashboard');
        Route::get('book', [Customer\BookingController::class, 'create'])->name('book');
        Route::post('book/quote', [Customer\BookingController::class, 'quote'])->middleware('throttle:60,1')->name('book.quote');
        Route::post('bookings', [Customer\BookingController::class, 'store'])->middleware('throttle:10,1')->name('bookings.store');
        Route::get('bookings', [Customer\BookingController::class, 'index'])->name('bookings.index');
        Route::get('bookings/{reservation:code}', [Customer\BookingController::class, 'show'])->name('bookings.show');
        Route::post('bookings/{reservation:code}/pay', [Customer\BookingController::class, 'pay'])->middleware('throttle:10,1')->name('bookings.pay');
        Route::post('bookings/{reservation:code}/cancel', [Customer\BookingController::class, 'cancel'])->name('bookings.cancel');
        Route::post('bookings/{reservation:code}/preorder', [Customer\BookingController::class, 'preorder'])->name('bookings.preorder');
        Route::delete('bookings/{reservation:code}/preorder/{item}', [Customer\BookingController::class, 'removePreorder'])->name('bookings.preorder.remove');
        Route::get('my-table', [Customer\MyTableController::class, 'show'])->name('my-table');
        Route::post('my-table/order', [Customer\MyTableController::class, 'order'])->middleware('throttle:20,1')->name('my-table.order');
        Route::get('membership', [Customer\MembershipController::class, 'show'])->name('membership');
        Route::get('my-invoices', [Customer\MembershipController::class, 'invoices'])->name('customer.invoices');
        Route::post('tournaments/{tournament}/register', [Customer\TournamentEntryController::class, 'store'])->middleware('throttle:10,1')->name('tournaments.register');
        Route::delete('tournaments/{tournament}/register', [Customer\TournamentEntryController::class, 'destroy'])->name('tournaments.withdraw');
    });

    // Cashier point of sale (admins can cover the counter)
    Route::middleware('role:cashier,admin')->prefix('pos')->name('pos.')->group(function () {
        Route::get('/', [Pos\FloorController::class, 'index'])->name('floor');
        Route::post('tables/{table}/start', [Pos\SessionController::class, 'start'])->name('sessions.start');
        Route::post('reservations/{reservation}/check-in', [Pos\SessionController::class, 'checkIn'])->name('reservations.check-in');
        Route::get('sessions/{session:code}', [Pos\SessionController::class, 'show'])->name('sessions.show');
        Route::post('sessions/{session:code}/pause', [Pos\SessionController::class, 'pause'])->name('sessions.pause');
        Route::post('sessions/{session:code}/resume', [Pos\SessionController::class, 'resume'])->name('sessions.resume');
        Route::post('sessions/{session:code}/extend', [Pos\SessionController::class, 'extend'])->name('sessions.extend');
        Route::post('sessions/{session:code}/end', [Pos\SessionController::class, 'end'])->name('sessions.end');
        Route::post('sessions/{session:code}/items', [Pos\SessionController::class, 'addItems'])->name('sessions.items');
        Route::delete('orders/{order}/items/{item}', [Pos\SessionController::class, 'removeItem'])->name('orders.items.remove');
        Route::post('sessions/{session:code}/checkout', [Pos\SessionController::class, 'checkout'])->name('sessions.checkout');
        Route::get('counter', [Pos\CounterController::class, 'create'])->name('counter');
        Route::post('counter', [Pos\CounterController::class, 'store'])->name('counter.store');
        Route::get('invoices', [Pos\FloorController::class, 'invoices'])->name('invoices');
        Route::get('shift', [Pos\ShiftController::class, 'show'])->name('shift');
        Route::post('shift/open', [Pos\ShiftController::class, 'open'])->name('shift.open');
        Route::post('shift/close', [Pos\ShiftController::class, 'close'])->name('shift.close');
        Route::get('lookup/customers', [Pos\LookupController::class, 'customers'])->name('lookup.customers');
        Route::post('lookup/promo', [Pos\LookupController::class, 'promo'])->middleware('throttle:30,1')->name('lookup.promo');
    });

    // Admin (owners can manage too)
    Route::middleware('role:admin,owner')->prefix('admin')->name('admin.')->group(function () {
        Route::get('/', [Admin\DashboardController::class, 'index'])->name('dashboard');
        Route::get('tables', [Admin\TableController::class, 'index'])->name('tables.index');
        Route::post('tables', [Admin\TableController::class, 'store'])->name('tables.store');
        Route::put('tables/layout', [Admin\TableController::class, 'layout'])->name('tables.layout');
        Route::put('tables/{table}', [Admin\TableController::class, 'update'])->name('tables.update');
        Route::get('rates', [Admin\RateController::class, 'index'])->name('rates.index');
        Route::post('rates', [Admin\RateController::class, 'store'])->name('rates.store');
        Route::put('rates/{rate}', [Admin\RateController::class, 'update'])->name('rates.update');
        Route::delete('rates/{rate}', [Admin\RateController::class, 'destroy'])->name('rates.destroy');
        Route::get('reservations', [Admin\ReservationController::class, 'index'])->name('reservations.index');
        Route::post('reservations/{reservation}/cancel', [Admin\ReservationController::class, 'cancel'])->name('reservations.cancel');
        Route::get('products', [Admin\ProductController::class, 'index'])->name('products.index');
        Route::post('products', [Admin\ProductController::class, 'store'])->name('products.store');
        Route::post('products/{product}', [Admin\ProductController::class, 'update'])->name('products.update');
        Route::get('inventory', [Admin\InventoryController::class, 'index'])->name('inventory.index');
        Route::post('inventory/{product}', [Admin\InventoryController::class, 'store'])->name('inventory.store');
        Route::get('members', [Admin\MemberController::class, 'index'])->name('members.index');
        Route::get('members/{user}', [Admin\MemberController::class, 'show'])->name('members.show');
        Route::post('members/{user}/points', [Admin\MemberController::class, 'points'])->name('members.points');
        Route::put('tiers/{tier}', [Admin\MemberController::class, 'updateTier'])->name('tiers.update');
        Route::get('tournaments', [Admin\TournamentController::class, 'index'])->name('tournaments.index');
        Route::post('tournaments', [Admin\TournamentController::class, 'store'])->name('tournaments.store');
        Route::get('tournaments/{tournament}', [Admin\TournamentController::class, 'show'])->name('tournaments.show');
        Route::put('tournaments/{tournament}', [Admin\TournamentController::class, 'update'])->name('tournaments.update');
        Route::post('tournaments/{tournament}/draw', [Admin\TournamentController::class, 'draw'])->name('tournaments.draw');
        Route::post('tournaments/{tournament}/matches/{match}', [Admin\TournamentController::class, 'result'])->name('tournaments.result');
        Route::get('staff', [Admin\StaffController::class, 'index'])->name('staff.index');
        Route::post('staff', [Admin\StaffController::class, 'store'])->name('staff.store');
        Route::put('staff/{user}', [Admin\StaffController::class, 'update'])->name('staff.update');
        Route::get('promos', [Admin\PromoController::class, 'index'])->name('promos.index');
        Route::post('promos', [Admin\PromoController::class, 'store'])->name('promos.store');
        Route::put('promos/{promo}', [Admin\PromoController::class, 'update'])->name('promos.update');
        Route::get('transactions', [Admin\TransactionController::class, 'index'])->name('transactions.index');
        Route::post('transactions/{invoice}/void', [Admin\TransactionController::class, 'void'])->name('transactions.void');
        Route::get('audit-logs', [Admin\AuditLogController::class, 'index'])->name('audit.index');
    });

    // Owner analytics
    Route::middleware('role:owner')->prefix('owner')->name('owner.')->group(function () {
        Route::get('/', [Owner\DashboardController::class, 'index'])->name('dashboard');
        Route::get('reports', [Owner\ReportController::class, 'index'])->name('reports');
        Route::get('reports/export', [Owner\ReportController::class, 'export'])->name('reports.export');
        Route::get('staff', [Owner\DashboardController::class, 'staff'])->name('staff');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
