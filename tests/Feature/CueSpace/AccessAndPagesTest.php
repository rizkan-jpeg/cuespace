<?php

namespace Tests\Feature\CueSpace;

use App\Models\Invoice;
use App\Models\PlaySession;
use App\Models\Product;
use App\Models\Reservation;
use App\Models\Tournament;
use App\Models\User;
use App\Services\ReservationService;
use App\Services\SessionService;
use App\Services\TournamentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class AccessAndPagesTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, User> */
    private function scenario(): array
    {
        $this->venue('2026-12-17 18:00:00');
        $u = ['customer' => $this->user(), 'cashier' => $this->cashierOnShift(), 'admin' => $this->user('admin'), 'owner' => $this->user('owner')];
        $res = app(ReservationService::class);
        $r = $res->create($u['customer'], $this->table('R05'), Carbon::parse('2026-12-18 19:00', 'Asia/Jakarta'), 120, 2);
        $res->pay($r, 'qris_sim');
        app(SessionService::class)->startWalkIn($this->table('R01'), $u['cashier'], $u['customer'], null, 60);
        $t = Tournament::create(['name' => 'Open', 'slug' => 'open', 'format' => 'single_elimination', 'game' => '9-ball', 'status' => 'registration', 'max_players' => 8,
            'entry_fee' => 0, 'prize_pool' => 500000, 'race_to' => 3, 'registration_closes_at' => now()->addDay(), 'starts_at' => now()->addDays(2)]);
        app(TournamentService::class)->register($u['customer'], $t, 'qris_sim');

        return $u;
    }

    public function test_every_page_renders_for_its_role(): void
    {
        $u = $this->scenario();
        $r = Reservation::firstOrFail();
        $s = PlaySession::firstOrFail();
        $inv = Invoice::firstOrFail();
        $pages = [
            null => ['/' => 'welcome', '/tournaments' => 'tournaments/index', '/tournaments/open' => 'tournaments/show', '/login' => 'auth/login', '/register' => 'auth/register'],
            'customer' => ['/home' => 'customer/dashboard', '/book' => 'customer/book', '/book?date=2026-12-20' => 'customer/book', '/bookings' => 'customer/bookings', '/bookings?tab=past' => 'customer/bookings',
                "/bookings/{$r->code}" => 'customer/booking-show', '/my-table' => 'customer/my-table', '/membership' => 'customer/membership', '/my-invoices' => 'customer/invoices',
                "/invoices/{$inv->number}" => 'invoices/show', '/notifications' => 'notifications', '/tournaments/open' => 'tournaments/show', '/settings/profile' => 'settings/profile'],
            'cashier' => ['/pos' => 'pos/floor', "/pos/sessions/{$s->code}" => 'pos/session', "/pos/sessions/{$s->code}?promo=HAPPYCUE" => 'pos/session', '/pos/counter' => 'pos/counter',
                '/pos/invoices' => 'pos/invoices', '/pos/shift' => 'pos/shift', "/invoices/{$inv->number}" => 'invoices/show'],
            'admin' => ['/admin' => 'admin/dashboard', '/admin/tables' => 'admin/tables', '/admin/rates' => 'admin/rates', '/admin/reservations' => 'admin/reservations',
                '/admin/reservations?status=confirmed&q=a&sort=quoted_amount&dir=asc' => 'admin/reservations', '/admin/products' => 'admin/products', '/admin/inventory' => 'admin/inventory',
                '/admin/inventory?type=sale' => 'admin/inventory', '/admin/members' => 'admin/members', "/admin/members/{$u['customer']->id}" => 'admin/member-show',
                '/admin/tournaments' => 'admin/tournaments', '/admin/tournaments/open' => 'admin/tournament-show', '/admin/staff' => 'admin/staff', '/admin/promos' => 'admin/promos',
                '/admin/transactions' => 'admin/transactions', '/admin/transactions?status=paid&method=cash' => 'admin/transactions', '/admin/audit-logs' => 'admin/audit', '/pos' => 'pos/floor'],
            'owner' => ['/owner' => 'owner/dashboard', '/owner?preset=7d' => 'owner/dashboard', '/owner?preset=custom&from=2026-11-01&to=2026-12-17' => 'owner/dashboard',
                '/owner/reports' => 'owner/reports', '/owner/reports?period=daily&date=2026-12-17' => 'owner/reports', '/owner/reports?period=monthly' => 'owner/reports',
                '/owner/staff' => 'owner/staff', '/admin' => 'admin/dashboard', '/admin/staff' => 'admin/staff'],
        ];
        foreach ($pages as $role => $routes) {
            foreach ($routes as $url => $component) {
                $req = $role ? $this->actingAs($u[$role]) : $this;
                if (! $role) {
                    auth()->logout();
                }
                $req->get($url)->assertOk()->assertInertia(fn (AssertableInertia $p) => $p->component($component));
            }
        }
    }

    public function test_server_enforces_role_boundaries(): void
    {
        $u = $this->scenario();
        $forbidden = [
            'customer' => ['/pos', '/pos/counter', '/admin', '/admin/members', '/owner', '/owner/reports/export?format=csv'],
            'cashier' => ['/admin', '/admin/transactions', '/owner', '/home', '/book'],
            'admin' => ['/owner', '/owner/reports', '/home'],
            'owner' => ['/pos', '/home'],
        ];
        foreach ($forbidden as $role => $urls) {
            foreach ($urls as $url) {
                $this->actingAs($u[$role])->get($url)->assertForbidden();
            }
        }
        // Mutations too, not just pages.
        $this->actingAs($u['customer'])->post('/admin/promos', ['code' => 'FREE'])->assertForbidden();
        $this->actingAs($u['cashier'])->post('/admin/transactions/1/void', ['reason' => 'nope'])->assertForbidden();
        $this->actingAs($u['customer'])->post("/pos/tables/{$this->table('R02')->id}/start", ['planned_minutes' => 60])->assertForbidden();

        auth()->logout();
        foreach (['/home', '/pos', '/admin', '/owner', '/notifications'] as $url) {
            $this->get($url)->assertRedirect('/login');
        }
    }

    public function test_dashboard_redirects_each_role_home_and_invoices_are_private(): void
    {
        $u = $this->scenario();
        foreach (['customer' => '/home', 'cashier' => '/pos', 'admin' => '/admin', 'owner' => '/owner'] as $role => $home) {
            $this->actingAs($u[$role])->get('/dashboard')->assertRedirect($home);
        }
        $inv = Invoice::firstOrFail();
        $this->actingAs($this->user())->get("/invoices/{$inv->number}")->assertNotFound();
        $this->actingAs($this->user())->get("/invoices/{$inv->number}/pdf")->assertNotFound();
        $pdf = $this->actingAs($u['customer'])->get("/invoices/{$inv->number}/pdf");
        $pdf->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
    }

    public function test_registration_cannot_escalate_role_and_deactivated_staff_cannot_sign_in(): void
    {
        $this->venue();
        $this->post('/register', ['name' => 'Eve', 'email' => 'eve@example.test', 'password' => 'password123', 'password_confirmation' => 'password123', 'role' => 'owner'])->assertRedirect();
        $eve = User::where('email', 'eve@example.test')->first();
        $this->assertSame('customer', $eve->role->value);
        $this->assertSame(1, $eve->membership_tier_id);
        auth()->logout();

        $cashier = $this->user('cashier', ['is_active' => false]);
        $this->post('/login', ['email' => $cashier->email, 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_admin_can_manage_cashiers_but_not_admins_or_owners(): void
    {
        $this->venue();
        $admin = $this->user('admin');
        $other = $this->user('admin');
        $owner = $this->user('owner');
        $cashier = $this->user('cashier');
        $this->actingAs($admin)->put("/admin/staff/{$other->id}", ['role' => 'cashier', 'is_active' => false])->assertForbidden();
        $this->actingAs($admin)->put("/admin/staff/{$owner->id}", ['role' => 'cashier', 'is_active' => false])->assertForbidden();
        $this->actingAs($admin)->put("/admin/staff/{$admin->id}", ['role' => 'cashier', 'is_active' => true])->assertForbidden();
        $this->actingAs($admin)->post('/admin/staff', ['name' => 'X', 'email' => 'x@cuespace.test', 'role' => 'admin', 'password' => 'password123'])->assertSessionHasErrors('role');
        $this->actingAs($admin)->put("/admin/staff/{$cashier->id}", ['role' => 'cashier', 'is_active' => false])->assertSessionHasNoErrors();
        $this->assertFalse($cashier->refresh()->is_active);
        $this->actingAs($owner)->put("/admin/staff/{$other->id}", ['role' => 'cashier', 'is_active' => true])->assertSessionHasNoErrors();
        $this->assertSame('cashier', $other->refresh()->role->value);
    }

    public function test_product_images_must_be_real_images(): void
    {
        Storage::fake('public');
        $this->venue();
        $admin = $this->user('admin');
        $p = Product::first();
        $base = ['product_category_id' => $p->product_category_id, 'sku' => $p->sku, 'name' => $p->name, 'price' => $p->price, 'cost' => $p->cost, 'low_stock_threshold' => 5, 'is_active' => true];
        $this->actingAs($admin)->post("/admin/products/{$p->id}", $base + ['image' => UploadedFile::fake()->create('shell.php', 10, 'application/x-php')])->assertSessionHasErrors('image');
        $this->actingAs($admin)->post("/admin/products/{$p->id}", $base + ['image' => UploadedFile::fake()->image('latte.jpg', 600, 600)])->assertSessionHasNoErrors();
        $this->assertStringStartsWith('/storage/products/', $p->refresh()->image_url);
        $this->assertStringNotContainsString('latte', $p->image_url);
    }

    public function test_security_headers_are_sent(): void
    {
        $this->venue();
        $this->get('/')->assertHeader('X-Content-Type-Options', 'nosniff')->assertHeader('X-Frame-Options', 'SAMEORIGIN')->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    }
}
