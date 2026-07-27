<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

class PlatformAdminSeeder extends Seeder
{
    public function run(): void
    {
        $role = Role::findOrCreate('Super Administrator');

        $user = User::query()->firstOrCreate(
            ['email' => 'platform@serviceproof360.test'],
            [
                'organization_id' => null,
                'name' => 'Platform Administrator',
                'password' => Hash::make('password'),
                'is_active' => true,
            ]
        );

        $user->forceFill([
            'organization_id' => null,
            'is_active' => true,
        ])->save();

        if (! $user->hasRole($role)) {
            $user->assignRole($role);
        }
    }
}
