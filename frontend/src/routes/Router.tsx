// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import Loadable from '../layouts/full/shared/loadable/Loadable';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import FullLayout from '../layouts/full/FullLayout';
import BlankLayout from '../layouts/blank/BlankLayout';
import Login2 from '../views/authentication/auth2/Login';
import Dashboard from '../views/sp360/Dashboard';

const Error = Loadable(lazy(() => import('../views/authentication/Error')));
const OrgRegister = Loadable(lazy(() => import('../views/authentication/auth2/OrgRegister')));
const AcceptInvite = Loadable(lazy(() => import('../views/authentication/auth2/AcceptInvite')));
const Assets = Loadable(lazy(() => import('../views/sp360/Assets')));
const AssetShow = Loadable(lazy(() => import('../views/sp360/AssetShow')));
const Contracts = Loadable(lazy(() => import('../views/sp360/Contracts')));
const ContractShow = Loadable(lazy(() => import('../views/sp360/ContractShow')));
const Verify = Loadable(lazy(() => import('../views/sp360/Verify')));
const Tickets = Loadable(lazy(() => import('../views/sp360/Tickets')));
const TicketShow = Loadable(lazy(() => import('../views/sp360/TicketShow')));
const JobCards = Loadable(lazy(() => import('../views/sp360/JobCards')));
const JobCardShow = Loadable(lazy(() => import('../views/sp360/JobCardShow')));
const MyJobs = Loadable(lazy(() => import('../views/sp360/MyJobs')));
const Approvals = Loadable(lazy(() => import('../views/sp360/Approvals')));
const Preventive = Loadable(lazy(() => import('../views/sp360/Preventive')));
const Invoices = Loadable(lazy(() => import('../views/sp360/Invoices')));
const InvoiceShow = Loadable(lazy(() => import('../views/sp360/InvoiceShow')));
const Reports = Loadable(lazy(() => import('../views/sp360/Reports')));
const Audit = Loadable(lazy(() => import('../views/sp360/Audit')));
const Users = Loadable(lazy(() => import('../views/sp360/Users')));
const Vendors = Loadable(lazy(() => import('../views/sp360/Vendors')));
const Settings = Loadable(lazy(() => import('../views/sp360/Settings')));
const PlatformDashboard = Loadable(lazy(() => import('../views/sp360/platform/Dashboard')));
const PlatformInstitutions = Loadable(lazy(() => import('../views/sp360/platform/Institutions')));
const PlatformInstitutionShow = Loadable(lazy(() => import('../views/sp360/platform/InstitutionShow')));
const PlatformMailSettings = Loadable(lazy(() => import('../views/sp360/platform/MailSettings')));
const PlatformAudit = Loadable(lazy(() => import('../views/sp360/platform/Audit')));
const ForgotPassword = Loadable(lazy(() => import('../views/authentication/auth2/ForgotPassword')));
const ResetPassword = Loadable(lazy(() => import('../views/authentication/auth2/ResetPassword')));

const basename = '/app';

const Router = [
  {
    path: '/',
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <FullLayout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'platform', element: <PlatformDashboard /> },
          { path: 'platform/institutions', element: <PlatformInstitutions /> },
          { path: 'platform/institutions/:id', element: <PlatformInstitutionShow /> },
          { path: 'platform/mail', element: <PlatformMailSettings /> },
          { path: 'platform/audit', element: <PlatformAudit /> },
          { path: 'assets', element: <Assets /> },
          { path: 'assets/:id', element: <AssetShow /> },
          { path: 'contracts', element: <Contracts /> },
          { path: 'contracts/:id', element: <ContractShow /> },
          { path: 'vendors', element: <Vendors /> },
          { path: 'verify', element: <Verify /> },
          { path: 'tickets', element: <Tickets /> },
          { path: 'tickets/:id', element: <TicketShow /> },
          { path: 'job-cards', element: <JobCards /> },
          { path: 'job-cards/:id', element: <JobCardShow /> },
          { path: 'my-jobs', element: <MyJobs /> },
          { path: 'approvals', element: <Approvals /> },
          { path: 'preventive', element: <Preventive /> },
          { path: 'invoices', element: <Invoices /> },
          { path: 'invoices/:id', element: <InvoiceShow /> },
          { path: 'reports', element: <Reports /> },
          { path: 'audit', element: <Audit /> },
          { path: 'users', element: <Users /> },
          { path: 'settings', element: <Settings /> },
          { path: '*', element: <Navigate to="/" /> },
        ],
      },
    ],
  },
  {
    path: '/',
    element: <BlankLayout />,
    children: [
      { path: 'auth/login', element: <Login2 /> },
      { path: 'auth/register', element: <OrgRegister /> },
      { path: 'auth/forgot-password', element: <ForgotPassword /> },
      { path: 'auth/reset-password', element: <ResetPassword /> },
      { path: 'auth/invite/:token', element: <AcceptInvite /> },
      { path: 'auth/auth2/login', element: <Navigate to="/auth/login" replace /> },
      { path: 'auth/404', element: <Error /> },
      { path: '*', element: <Navigate to="/auth/login" /> },
    ],
  },
];

const router = createBrowserRouter(Router, { basename });

export default router;
