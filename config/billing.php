<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Trial
    |--------------------------------------------------------------------------
    */
    'trial_days' => (int) env('BILLING_TRIAL_DAYS', 14),

    /*
    | Past-due grace before hard lock (days).
    */
    'grace_days' => (int) env('BILLING_GRACE_DAYS', 3),

    /*
    |--------------------------------------------------------------------------
    | Plans (flat monthly per institution)
    |--------------------------------------------------------------------------
    | Set STRIPE_PRICE_* in .env once prices exist in Stripe Dashboard.
    */
    'plans' => [
        'starter' => [
            'name' => 'Starter',
            'price_id' => env('STRIPE_PRICE_STARTER'),
            'amount_display' => 'KES 15,000 / month',
            'limits' => [
                'users' => 10,
                'assets' => 500,
                'vendors' => 5,
            ],
        ],
        'pro' => [
            'name' => 'Pro',
            'price_id' => env('STRIPE_PRICE_PRO'),
            'amount_display' => 'KES 35,000 / month',
            'limits' => [
                'users' => 50,
                'assets' => 5000,
                'vendors' => 25,
            ],
        ],
        'enterprise' => [
            'name' => 'Enterprise',
            'price_id' => env('STRIPE_PRICE_ENTERPRISE'),
            'amount_display' => 'Custom',
            'limits' => [
                'users' => null,
                'assets' => null,
                'vendors' => null,
            ],
        ],
    ],

    'active_statuses' => ['trialing', 'active'],
];
