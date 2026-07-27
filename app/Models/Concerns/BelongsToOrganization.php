<?php

namespace App\Models\Concerns;

use App\Support\Tenant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

trait BelongsToOrganization
{
    public static function bootBelongsToOrganization(): void
    {
        static::addGlobalScope('organization', function (Builder $builder) {
            // Platform portal (not entered into an institution) sees cross-tenant data.
            if (Tenant::isPlatformAdmin() && ! Tenant::isActingAsInstitution()) {
                return;
            }

            $orgId = Tenant::id();
            $table = $builder->getModel()->getTable();

            if ($orgId) {
                $builder->where($table.'.organization_id', $orgId);

                return;
            }

            // Authenticated users without an org must not see tenant data.
            if (Tenant::user()) {
                $builder->whereRaw('1 = 0');
            }
        });

        static::creating(function (Model $model) {
            if (! $model->getAttribute('organization_id') && Tenant::id()) {
                $model->setAttribute('organization_id', Tenant::id());
            }
        });
    }
}
