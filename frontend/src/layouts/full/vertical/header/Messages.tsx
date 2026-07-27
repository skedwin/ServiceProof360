'use client';

import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import SimpleBar from 'simplebar-react';
import 'simplebar-react/dist/simplebar.min.css';
import { Link, useNavigate } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from 'src/components/ui/dropdown-menu';
import { Badge } from 'src/components/ui/badge';
import { Button } from 'src/components/ui/button';
import api from 'src/lib/api';
import { useAuth } from 'src/context/AuthContext';

type AppNotification = {
  id: string;
  title: string;
  body: string;
  url?: string | null;
  read_at?: string | null;
  created_at?: string | null;
};

const Messages = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/api/notifications/unread');
      setItems(data.data || []);
      setUnread(data.unread_count || 0);
    } catch {
      setItems([]);
      setUnread(0);
    }
  }, [user]);

  useEffect(() => {
    // Defer bell fetch so dashboard/page data can win the network race.
    const start = window.setTimeout(load, 800);
    const timer = window.setInterval(load, 60000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [load]);

  const openItem = async (item: AppNotification) => {
    try {
      await api.post(`/api/notifications/${item.id}/read`);
      await refreshUser();
      await load();
    } catch {
      // ignore
    }
    if (item.url) {
      navigate(item.url);
    }
  };

  const markAll = async () => {
    await api.post('/api/notifications/read-all');
    await refreshUser();
    await load();
  };

  const enabled = Boolean(user);

  return (
    <div className="relative group/menu px-4 sm:px-15 ">
      <DropdownMenu onOpenChange={(open) => open && load()}>
        <DropdownMenuTrigger asChild>
          <div className="relative">
            <span className="relative after:absolute after:w-10 after:h-10 after:rounded-full hover:text-primary after:-top-1/2 hover:after:bg-lightprimary text-foreground dark:text-muted-foreground rounded-full flex justify-center items-center cursor-pointer group-hover/menu:after:bg-lightprimary group-hover/menu:!text-primary">
              <Icon icon="tabler:bell-ringing" height={20} />
            </span>
            {enabled && unread > 0 && (
              <span className="rounded-full absolute -end-[6px] -top-[5px] text-[10px] h-2 w-2 bg-primary flex justify-center items-center"></span>
            )}
          </div>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-screen sm:w-[320px] py-6 rounded-sm border border-ld"
        >
          <div className="flex items-center px-6 justify-between gap-2">
            <h3 className="mb-0 text-lg font-semibold text-ld">Notifications</h3>
            {unread > 0 && <Badge variant="primary">{unread} new</Badge>}
          </div>

          {!enabled && (
            <p className="px-6 pt-3 text-sm text-muted-foreground">
              In-app notifications are off.{' '}
              <Link to="/profile" className="text-primary">Enable in Profile</Link>
            </p>
          )}

          <SimpleBar className="max-h-80 mt-3">
            {items.map((item) => (
              <DropdownMenuItem
                className="px-6 py-3 flex justify-between items-center bg-hover group/link w-full cursor-pointer"
                key={item.id}
                onClick={() => openItem(item)}
              >
                <div className="flex items-start gap-3 w-full">
                  <span className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                  <div className="min-w-0">
                    <h5 className="mb-1 text-sm group-hover/link:text-primary">{item.title}</h5>
                    <span className="text-xs block text-muted-foreground line-clamp-2">
                      {item.body}
                    </span>
                  </div>
                </div>
              </DropdownMenuItem>
            ))}
            {enabled && !items.length && (
              <p className="px-6 py-4 text-sm text-muted-foreground">No unread notifications.</p>
            )}
          </SimpleBar>

          <div className="pt-5 px-6 space-y-2">
            {unread > 0 && (
              <Button variant="outline" className="w-full" onClick={markAll}>
                Mark all read
              </Button>
            )}
            <Button asChild variant="outline" className="w-full">
              <Link to="/notifications">See all notifications</Link>
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default Messages;
