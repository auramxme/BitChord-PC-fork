import { Navigate, type RouteObject } from 'react-router';
import { notFound, pageElement, pages } from '@/pageRegistry';
import { AppShell } from '@/shell/AppShell';
import { FloatingPlayerWindow } from '@/shell/FloatingPlayerWindow';

function RootShell() {
  return new URLSearchParams(window.location.search).has('floating-player')
    ? <FloatingPlayerWindow />
    : <AppShell />;
}

export const routes: RouteObject[] = [
  {
    element: <RootShell />,
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      ...pages.map((page) => ({ path: page.path, element: pageElement(page) })),
      { path: notFound.path, element: pageElement(notFound) },
    ],
  },
];
