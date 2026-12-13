<?php

namespace App\Services;

use Illuminate\Support\Str;

final class Code
{
    /** Human-friendly unique-ish code, e.g. RSV-7K2QX9. Uniqueness is enforced by DB unique indexes. */
    public static function make(string $prefix, int $length = 6): string
    {
        $alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
        $out = '';
        for ($i = 0; $i < $length; $i++) {
            $out .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }

        return $prefix.'-'.$out;
    }

    public static function invoiceNumber(\DateTimeInterface $at): string
    {
        return 'INV-'.$at->format('ymd').'-'.Str::upper(Str::random(5));
    }
}
