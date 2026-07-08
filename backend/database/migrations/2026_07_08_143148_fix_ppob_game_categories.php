<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use App\Models\PpobCategory;
use App\Models\PpobProduct;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Create or retrieve the Game category
        $gameCategory = PpobCategory::firstOrCreate(
            ['slug' => 'game'],
            [
                'name'       => 'Game',
                'icon'       => 'trophy',
                'color'      => '#eb2f96',
                'sort_order' => 10,
                'is_active'  => true,
            ]
        );

        // 2. Identify products that should be in the Game category
        $products = PpobProduct::all();
        $updatedCount = 0;

        foreach ($products as $product) {
            $isGame = false;
            
            // Check raw_data category
            $rawData = $product->raw_data;
            if (is_array($rawData)) {
                $rawCategory = strtolower($rawData['category'] ?? '');
                if (str_contains($rawCategory, 'game') || str_contains($rawCategory, 'voucher')) {
                    $isGame = true;
                }
            }

            // Check name, brand or type
            $name = strtolower($product->name);
            $brand = strtolower($product->brand);
            $type = strtolower($product->type);

            if (
                str_contains($name, 'diamond') || 
                str_contains($name, 'voucher game') || 
                str_contains($name, 'mobile legends') || 
                str_contains($name, 'free fire') || 
                str_contains($name, 'pubg') || 
                str_contains($name, 'point blank') || 
                str_contains($brand, 'mobile legend') || 
                str_contains($brand, 'free fire') || 
                str_contains($brand, 'pubg') || 
                str_contains($brand, 'valorant') ||
                str_contains($type, 'game') ||
                str_contains($type, 'voucher')
            ) {
                $isGame = true;
            }

            if ($isGame) {
                $product->update(['category_id' => $gameCategory->id]);
                $updatedCount++;
            }
        }

        \Log::info("Migration updated {$updatedCount} PPOB products to the Game category.");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // No-op
    }
};
