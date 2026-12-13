<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pool_tables', function (Blueprint $table) {
            $table->id();
            $table->string('code', 8)->unique();
            $table->string('name');
            $table->string('type', 16)->index(); // regular | vip
            $table->string('zone', 32);
            $table->string('status', 16)->default('available')->index(); // available | occupied | maintenance
            $table->unsignedSmallInteger('capacity')->default(4);
            $table->string('cloth_color', 7)->default('#1f5e3b');
            // Floor plan geometry in a 1000x640 coordinate space.
            $table->unsignedSmallInteger('pos_x');
            $table->unsignedSmallInteger('pos_y');
            $table->unsignedSmallInteger('rotation')->default(0);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('rate_rules', function (Blueprint $table) {
            $table->id();
            $table->string('table_type', 16)->index();
            $table->string('label');
            $table->unsignedInteger('hourly_rate');
            $table->json('days'); // ISO weekday numbers 1..7
            $table->time('starts_at');
            $table->time('ends_at');
            $table->unsignedSmallInteger('priority')->default(0);
            $table->boolean('is_happy_hour')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rate_rules');
        Schema::dropIfExists('pool_tables');
    }
};
