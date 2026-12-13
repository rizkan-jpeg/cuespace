<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tournaments', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('format', 24); // single_elimination | round_robin
            $table->string('game', 24)->default('8-ball');
            $table->string('status', 16)->index(); // draft | registration | ongoing | completed | cancelled
            $table->unsignedSmallInteger('max_players');
            $table->unsignedInteger('entry_fee')->default(0);
            $table->unsignedBigInteger('prize_pool')->default(0);
            $table->unsignedSmallInteger('race_to')->default(3);
            $table->timestamp('registration_closes_at');
            $table->timestamp('starts_at');
            $table->text('description')->nullable();
            $table->text('rules')->nullable();
            $table->foreignId('champion_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('tournament_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained()->nullOnDelete();
            $table->string('status', 16); // confirmed | withdrawn
            $table->unsignedSmallInteger('seed')->nullable();
            $table->timestamps();
            $table->unique(['tournament_id', 'user_id']);
        });

        Schema::create('tournament_matches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('round');
            $table->unsignedSmallInteger('position');
            $table->foreignId('player1_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('player2_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedSmallInteger('score1')->nullable();
            $table->unsignedSmallInteger('score2')->nullable();
            $table->foreignId('winner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('pool_table_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('next_match_id')->nullable()->constrained('tournament_matches')->nullOnDelete();
            $table->unsignedTinyInteger('next_slot')->nullable();
            $table->string('status', 16)->default('pending'); // pending | ready | completed | bye
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
            $table->index(['tournament_id', 'round', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tournament_matches');
        Schema::dropIfExists('tournament_registrations');
        Schema::dropIfExists('tournaments');
    }
};
