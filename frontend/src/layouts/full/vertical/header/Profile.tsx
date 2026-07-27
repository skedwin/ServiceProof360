'use client';

import { Icon } from '@iconify/react';
import { useNavigate } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'src/components/ui/dropdown-menu';
import { Button } from 'src/components/ui/button';
import { useAuth } from 'src/context/AuthContext';

const Profile = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate('/auth/login');
  };

  return (
    <div className="relative group/menu ps-1 sm:ps-15 shrink-0">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <span className="hover:text-primary hover:bg-lightprimary rounded-full flex justify-center items-center cursor-pointer group-hover/menu:bg-lightprimary group-hover/menu:text-primary h-9 w-9 bg-lightprimary text-primary font-semibold">
            {(user?.name || 'U').slice(0, 1).toUpperCase()}
          </span>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-screen sm:w-[260px] pb-4 pt-4 rounded-sm">
          <div className="px-4 pb-2">
            <p className="text-sm font-medium">{user?.name}</p>
            <p className="text-xs text-muted-foreground">{user?.email}</p>
            {user?.organization?.name && (
              <p className="text-xs text-primary mt-1">{user.organization.name}</p>
            )}
          </div>

          <DropdownMenuSeparator className="my-2" />
          <DropdownMenuItem className="px-4 py-2 cursor-pointer" onClick={() => navigate('/settings')}>
            <Icon icon="solar:settings-linear" className="text-lg me-2" />
            Settings
          </DropdownMenuItem>

          <DropdownMenuSeparator className="my-2" />
          <DropdownMenuItem className="px-4 py-2 cursor-pointer" onClick={onLogout}>
            <Icon icon="solar:logout-2-linear" className="text-lg me-2" />
            Logout
          </DropdownMenuItem>
          <div className="pt-2 px-4">
            <Button variant="outline" className="w-full rounded-md" onClick={onLogout}>
              Sign out
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default Profile;
