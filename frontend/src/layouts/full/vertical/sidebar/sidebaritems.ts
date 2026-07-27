export interface ChildItem {
  id?: number | string;
  name?: string;
  icon?: string;
  children?: ChildItem[];
  item?: unknown;
  url?: string;
  color?: string;
  disabled?: boolean;
  subtitle?: string;
  badge?: boolean;
  badgeType?: string;
  isPro?: boolean;
  permission?: string | string[];
  platformOnly?: boolean;
}

export interface MenuItem {
  heading?: string;
  name?: string;
  icon?: string;
  id?: number;
  to?: string;
  items?: MenuItem[];
  children?: ChildItem[];
  url?: string;
  disabled?: boolean;
  subtitle?: string;
  badgeType?: string;
  badge?: boolean;
  isPro?: boolean;
  permission?: string | string[];
  platformOnly?: boolean;
}

import { uniqueId } from 'lodash';

const SidebarContent: MenuItem[] = [
  {
    heading: 'Platform',
    children: [
      {
        name: 'Dashboard',
        icon: 'solar:widget-2-linear',
        id: uniqueId(),
        url: '/platform',
        isPro: false,
        platformOnly: true,
      },
      {
        name: 'Institutions',
        icon: 'solar:buildings-2-linear',
        id: uniqueId(),
        url: '/platform/institutions',
        isPro: false,
        platformOnly: true,
      },
      {
        name: 'Audit logs',
        icon: 'solar:clipboard-list-linear',
        id: uniqueId(),
        url: '/platform/audit',
        isPro: false,
        platformOnly: true,
      },
      {
        name: 'SMTP / Email',
        icon: 'solar:letter-linear',
        id: uniqueId(),
        url: '/platform/mail',
        isPro: false,
        platformOnly: true,
      },
    ],
  },
  {
    heading: 'ServiceProof360',
    children: [
      {
        name: 'Dashboard',
        icon: 'solar:widget-2-linear',
        id: uniqueId(),
        url: '/',
        isPro: false,
        permission: 'view dashboard',
      },
      {
        name: 'Assets',
        icon: 'solar:box-linear',
        id: uniqueId(),
        url: '/assets',
        isPro: false,
        permission: ['view assets', 'manage assets'],
      },
      {
        name: 'Contracts',
        icon: 'solar:document-text-linear',
        id: uniqueId(),
        url: '/contracts',
        isPro: false,
        permission: ['view contracts', 'manage contracts'],
      },
      {
        name: 'Vendors',
        icon: 'solar:case-round-linear',
        id: uniqueId(),
        url: '/vendors',
        isPro: false,
        permission: ['view contracts', 'manage contracts'],
      },
      {
        name: 'QR Verify',
        icon: 'solar:qr-code-linear',
        id: uniqueId(),
        url: '/verify',
        isPro: false,
        permission: ['view assets', 'manage assets'],
      },
      {
        name: 'Preventive',
        icon: 'solar:calendar-linear',
        id: uniqueId(),
        url: '/preventive',
        isPro: false,
        permission: ['view tickets', 'manage tickets'],
      },
      {
        name: 'Tickets',
        icon: 'solar:clipboard-list-linear',
        id: uniqueId(),
        url: '/tickets',
        isPro: false,
        permission: ['view tickets', 'manage tickets'],
      },
      {
        name: 'My Jobs',
        icon: 'solar:user-hand-up-linear',
        id: uniqueId(),
        url: '/my-jobs',
        isPro: false,
        permission: ['view job cards', 'manage job cards'],
      },
      {
        name: 'Job Cards',
        icon: 'solar:file-check-linear',
        id: uniqueId(),
        url: '/job-cards',
        isPro: false,
        permission: ['view job cards', 'manage job cards'],
      },
      {
        name: 'Approvals',
        icon: 'solar:check-circle-linear',
        id: uniqueId(),
        url: '/approvals',
        isPro: false,
        permission: 'approve services',
      },
      {
        name: 'Invoices',
        icon: 'solar:bill-list-linear',
        id: uniqueId(),
        url: '/invoices',
        isPro: false,
        permission: ['view invoices', 'manage invoices', 'validate invoices'],
      },
      {
        name: 'Reports',
        icon: 'solar:chart-square-linear',
        id: uniqueId(),
        url: '/reports',
        isPro: false,
        permission: 'view reports',
      },
      {
        name: 'Audit Trail',
        icon: 'solar:shield-check-linear',
        id: uniqueId(),
        url: '/audit',
        isPro: false,
        permission: 'view audit logs',
      },
    ],
  },
  {
    heading: 'Administration',
    children: [
      {
        name: 'Users',
        icon: 'solar:user-speak-linear',
        id: uniqueId(),
        url: '/users',
        isPro: false,
        permission: 'manage users',
      },
      {
        name: 'Settings',
        icon: 'solar:settings-linear',
        id: uniqueId(),
        url: '/settings',
        isPro: false,
        permission: 'manage settings',
      },
    ],
  },
];

export default SidebarContent;
