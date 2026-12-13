<?php

namespace App\Enums;

enum Role: string
{
    case Customer = 'customer';
    case Cashier = 'cashier';
    case Admin = 'admin';
    case Owner = 'owner';

    public function label(): string
    {
        return ucfirst($this->value);
    }

    /** Route a signed-in user lands on. */
    public function homeRoute(): string
    {
        return match ($this) {
            self::Customer => 'customer.dashboard',
            self::Cashier => 'pos.floor',
            self::Admin => 'admin.dashboard',
            self::Owner => 'owner.dashboard',
        };
    }

    public function isStaff(): bool
    {
        return $this !== self::Customer;
    }
}
