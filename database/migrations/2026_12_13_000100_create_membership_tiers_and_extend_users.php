<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('membership_tiers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->unsignedInteger('min_points')->default(0);
            $table->unsignedTinyInteger('table_discount_percent')->default(0);
            $table->unsignedTinyInteger('fnb_discount_percent')->default(0);
            $table->decimal('points_multiplier', 4, 2)->default(1);
            $table->unsignedSmallInteger('booking_window_days')->default(7);
            $table->string('color', 7)->default('#c9a45c');
            $table->text('perks')->nullable();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 16)->default('customer')->index();
            $table->string('phone', 32)->nullable();
            $table->foreignId('membership_tier_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('loyalty_points')->default(0);
            $table->unsignedInteger('lifetime_points')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamp('last_login_at')->nullable();
        });

        Schema::create('loyalty_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->integer('points');
            $table->unsignedInteger('balance_after');
            $table->string('reason', 32);
            $table->nullableMorphs('source');
            $table->string('description');
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_transactions');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('membership_tier_id');
            $table->dropColumn(['role', 'phone', 'loyalty_points', 'lifetime_points', 'is_active', 'last_login_at']);
        });
        Schema::dropIfExists('membership_tiers');
    }
};
