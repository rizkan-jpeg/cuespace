<?php

namespace Database\Seeders;

use App\Models\MembershipTier;
use App\Models\PoolTable;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Promo;
use App\Models\RateRule;
use Illuminate\Database\Seeder;

/** Venue setup: tiers, tables, rates, menu and promos. All fictional. */
class ReferenceSeeder extends Seeder
{
    public function run(): void
    {
        foreach ([
            ['Classic', 'classic', 0, 0, 0, 1.0, 7, '#a8a29e', 'Book up to 7 days ahead · Earn 1 point per Rp20.000'],
            ['Silver', 'silver', 150, 5, 0, 1.25, 14, '#cbd5e1', '5% off table time · 1.25× points · Book 14 days ahead'],
            ['Gold', 'gold', 400, 10, 5, 1.5, 21, '#c9a45c', '10% off table time · 5% off food & drinks · 1.5× points'],
            ['Black', 'black', 1000, 15, 10, 2.0, 30, '#f3ecdd', '15% off table time · 10% off food & drinks · 2× points · 30-day booking window'],
        ] as [$name, $slug, $min, $td, $fd, $mult, $window, $color, $perks]) {
            MembershipTier::create(['name' => $name, 'slug' => $slug, 'min_points' => $min, 'table_discount_percent' => $td,
                'fnb_discount_percent' => $fd, 'points_multiplier' => $mult, 'booking_window_days' => $window, 'color' => $color, 'perks' => $perks]);
        }

        // Floor plan coordinates live in a 1000×640 space (see FloorPlan.tsx).
        $tables = [
            ['R01', 'Table 1', 'regular', 'Main hall', 90, 120, 0],
            ['R02', 'Table 2', 'regular', 'Main hall', 300, 120, 0],
            ['R03', 'Table 3', 'regular', 'Main hall', 510, 120, 0],
            ['R04', 'Table 4', 'regular', 'Main hall', 90, 330, 0],
            ['R05', 'Table 5', 'regular', 'Main hall', 300, 330, 0],
            ['R06', 'Table 6', 'regular', 'Main hall', 510, 330, 0],
            ['R07', 'Table 7', 'regular', 'Window bay', 300, 520, 0],
            ['V01', 'Emerald Room', 'vip', 'VIP lounge', 760, 90, 90],
            ['V02', 'Brass Room', 'vip', 'VIP lounge', 760, 300, 90],
            ['V03', 'Onyx Room', 'vip', 'VIP lounge', 760, 500, 90],
        ];
        foreach ($tables as [$code, $name, $type, $zone, $x, $y, $rot]) {
            PoolTable::create(['code' => $code, 'name' => $name, 'type' => $type, 'zone' => $zone, 'pos_x' => $x, 'pos_y' => $y,
                'rotation' => $rot, 'capacity' => $type === 'vip' ? 6 : 4, 'cloth_color' => $type === 'vip' ? '#14532d' : '#1f5e3b']);
        }

        $all = [1, 2, 3, 4, 5, 6, 7];
        foreach ([
            ['regular', 'Standard', 40000, $all, '00:00', '00:00', 0, false],
            ['regular', 'Weekend prime time', 55000, [5, 6, 7], '18:00', '00:00', 10, false],
            ['regular', 'Happy hour', 30000, [1, 2, 3, 4], '13:00', '17:00', 20, true],
            ['vip', 'VIP standard', 90000, $all, '00:00', '00:00', 0, false],
            ['vip', 'VIP weekend prime', 120000, [5, 6, 7], '18:00', '00:00', 10, false],
            ['vip', 'VIP happy hour', 70000, [1, 2, 3, 4], '13:00', '17:00', 20, true],
        ] as [$type, $label, $rate, $days, $from, $to, $prio, $happy]) {
            RateRule::create(['table_type' => $type, 'label' => $label, 'hourly_rate' => $rate, 'days' => $days,
                'starts_at' => $from, 'ends_at' => $to, 'priority' => $prio, 'is_happy_hour' => $happy]);
        }

        $menu = [
            'Coffee' => [['CF-ESP', 'Espresso', 22000, 7000], ['CF-LAT', 'Iced Cafe Latte', 32000, 11000], ['CF-GUL', 'Kopi Susu Gula Aren', 28000, 9000], ['CF-SAN', 'Sanger Aceh', 25000, 8000]],
            'Non-coffee' => [['NC-TEA', 'Lemon Tea', 22000, 6000], ['NC-MAT', 'Iced Matcha', 30000, 11000], ['NC-SOD', 'Sparkling Yuzu', 28000, 9000], ['NC-WTR', 'Mineral Water', 10000, 3000]],
            'Food' => [['FD-RBW', 'Chicken Rice Bowl', 38000, 15000], ['FD-NAS', 'Nasi Goreng Kampung', 35000, 13000], ['FD-MIE', 'Mie Aceh Daging', 40000, 16000], ['FD-SND', 'Club Sandwich', 42000, 17000]],
            'Snacks' => [['SN-FRY', 'Truffle Fries', 30000, 10000], ['SN-WNG', 'Spicy Wings (6)', 45000, 18000], ['SN-NAC', 'Loaded Nachos', 40000, 15000], ['SN-PIS', 'Pisang Goreng Keju', 25000, 8000]],
            'Cue & gear' => [['GR-CHK', 'Chalk Cube', 8000, 3000], ['GR-GLV', 'Billiard Glove', 45000, 20000], ['GR-TIP', 'Cue Tip Replacement', 35000, 12000]],
        ];
        $sort = 0;
        foreach ($menu as $cat => $items) {
            $category = ProductCategory::create(['name' => $cat, 'slug' => str($cat)->slug(), 'sort' => $sort++]);
            foreach ($items as [$sku, $name, $price, $cost]) {
                Product::create(['product_category_id' => $category->id, 'sku' => $sku, 'name' => $name, 'price' => $price,
                    'cost' => $cost, 'stock' => 0, 'low_stock_threshold' => $cat === 'Cue & gear' ? 5 : 15]);
            }
        }

        foreach ([
            ['HAPPYCUE', 'Happy Cue 10% off table time', 'percent', 10, 'table', 50000, 30000, null, null, null],
            ['SNACK25K', 'Rp25.000 off food & drinks', 'fixed', 25000, 'fnb', 120000, null, null, null, null],
            ['NEWMEMBER', 'New member welcome 15%', 'percent', 15, 'all', 0, 50000, null, null, 500],
            ['RAMADAN24', 'Ramadan nights 20%', 'percent', 20, 'all', 0, 60000, now()->subMonths(10), now()->subMonths(9), null],
        ] as [$code, $name, $type, $value, $applies, $min, $max, $from, $to, $limit]) {
            Promo::create(['code' => $code, 'name' => $name, 'type' => $type, 'value' => $value, 'applies_to' => $applies, 'min_spend' => $min,
                'max_discount' => $max, 'starts_at' => $from, 'ends_at' => $to, 'usage_limit' => $limit]);
        }
    }
}
