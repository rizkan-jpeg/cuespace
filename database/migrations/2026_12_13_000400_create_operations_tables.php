<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->timestamp('opened_at');
            $table->timestamp('closed_at')->nullable();
            $table->unsignedBigInteger('opening_cash');
            $table->unsignedBigInteger('expected_cash')->nullable();
            $table->unsignedBigInteger('counted_cash')->nullable();
            $table->bigInteger('variance')->nullable();
            $table->string('notes')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'closed_at']);
        });

        Schema::create('promos', function (Blueprint $table) {
            $table->id();
            $table->string('code', 24)->unique();
            $table->string('name');
            $table->string('type', 16); // percent | fixed
            $table->unsignedInteger('value');
            $table->string('applies_to', 16)->default('all'); // all | table | fnb
            $table->unsignedInteger('min_spend')->default(0);
            $table->unsignedInteger('max_discount')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedInteger('usage_limit')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('reservations', function (Blueprint $table) {
            $table->id();
            $table->string('code', 16)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('pool_table_id')->constrained()->restrictOnDelete();
            $table->timestamp('starts_at');
            $table->timestamp('ends_at');
            $table->unsignedSmallInteger('duration_minutes');
            $table->unsignedSmallInteger('party_size')->default(2);
            $table->string('status', 16)->index(); // pending_payment | confirmed | checked_in | completed | cancelled | no_show | expired
            $table->unsignedBigInteger('quoted_amount');
            $table->unsignedBigInteger('discount_amount')->default(0);
            $table->unsignedBigInteger('prepaid_amount')->default(0);
            $table->timestamp('hold_expires_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason')->nullable();
            $table->string('notes')->nullable();
            $table->timestamps();
            $table->index(['pool_table_id', 'starts_at', 'ends_at']);
            $table->index(['user_id', 'starts_at']);
        });

        Schema::create('play_sessions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 16)->unique();
            $table->foreignId('pool_table_id')->constrained()->restrictOnDelete();
            $table->foreignId('reservation_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('guest_name')->nullable();
            $table->foreignId('opened_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('shift_id')->nullable()->constrained()->nullOnDelete();
            $table->string('status', 16)->index(); // running | paused | ended
            $table->timestamp('started_at');
            $table->timestamp('paused_at')->nullable();
            $table->unsignedInteger('paused_seconds')->default(0);
            $table->unsignedSmallInteger('planned_minutes')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->unsignedInteger('billed_minutes')->nullable();
            $table->unsignedBigInteger('table_amount')->nullable();
            $table->timestamps();
            $table->index(['pool_table_id', 'status']);
            $table->index('started_at');
        });

        Schema::create('session_pauses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('play_session_id')->constrained()->cascadeOnDelete();
            $table->timestamp('paused_at');
            $table->timestamp('resumed_at')->nullable();
            $table->string('reason')->nullable();
            $table->timestamps();
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('code', 16)->unique();
            $table->string('channel', 16); // pos | online
            $table->foreignId('customer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('play_session_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('reservation_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 16)->index(); // open | billed | cancelled
            $table->unsignedBigInteger('subtotal')->default(0);
            $table->string('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('product_name');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('unit_price');
            $table->unsignedBigInteger('line_total');
            $table->timestamps();
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('number', 24)->unique();
            $table->string('type', 24)->index(); // session | reservation_prepay | tournament_entry | counter
            $table->foreignId('customer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('cashier_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('shift_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('play_session_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('reservation_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('promo_id')->nullable()->constrained()->nullOnDelete();
            $table->string('customer_name')->nullable();
            $table->unsignedBigInteger('table_amount')->default(0);
            $table->unsignedBigInteger('fnb_amount')->default(0);
            $table->unsignedBigInteger('other_amount')->default(0);
            $table->unsignedBigInteger('subtotal');
            $table->unsignedBigInteger('member_discount')->default(0);
            $table->unsignedBigInteger('promo_discount')->default(0);
            $table->unsignedBigInteger('prepaid_credit')->default(0);
            $table->unsignedBigInteger('tax_amount')->default(0);
            $table->unsignedBigInteger('total');
            $table->string('status', 16)->index(); // paid | void | refunded
            $table->unsignedInteger('points_earned')->default(0);
            $table->json('lines')->nullable();
            $table->timestamp('paid_at')->nullable()->index();
            $table->timestamp('voided_at')->nullable();
            $table->string('void_reason')->nullable();
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->string('method', 16); // cash | qris_sim | card_sim | transfer_sim
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('tendered')->nullable();
            $table->unsignedBigInteger('change_due')->default(0);
            $table->string('payer_label')->nullable();
            $table->string('reference', 32);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['payments', 'invoices', 'order_items', 'orders', 'session_pauses', 'play_sessions', 'reservations', 'promos', 'shifts'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
