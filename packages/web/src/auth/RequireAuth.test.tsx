import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '@/test/render';
import { RequireAuth } from './RequireAuth';

const USER = {
  id: 'u1',
  email: 'ze@padaria.com.br',
  name: 'Jose da Silva',
  status: 'ACTIVE' as const,
  tenantId: 't1',
  lastLoginAt: null,
  avatarUrl: null,
};

function routes() {
  return (
    <Routes>
      <Route path="/login" element={<p>Tela de login</p>} />
      <Route path="/" element={<p>Início</p>} />
      <Route element={<RequireAuth allow={['SUPERADMIN']} />}>
        <Route path="/admin" element={<p>Área da Kosmos</p>} />
      </Route>
    </Routes>
  );
}

function rootRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<p>Tela de login</p>} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<p>Início</p>} />
      </Route>
    </Routes>
  );
}

describe('RequireAuth', () => {
  it('waits rather than flashing the login screen while the session loads', () => {
    renderWithProviders(routes(), { route: '/admin', auth: { status: 'loading' } });

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Tela de login')).not.toBeInTheDocument();
  });

  it('sends a signed-out visitor to the login screen', () => {
    renderWithProviders(routes(), { route: '/admin', auth: { status: 'unauthenticated' } });

    expect(screen.getByText('Tela de login')).toBeInTheDocument();
  });

  it('sends a signed-out visitor at the bare domain to the product page', () => {
    vi.stubEnv('PROD', true);
    const replace = vi.fn();
    vi.stubGlobal('location', { ...window.location, replace });
    try {
      renderWithProviders(rootRoutes(), { route: '/', auth: { status: 'unauthenticated' } });

      expect(replace).toHaveBeenCalledWith('/lp/');
      expect(screen.queryByText('Tela de login')).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });

  it('keeps the login screen for the bare domain outside production', () => {
    renderWithProviders(rootRoutes(), { route: '/', auth: { status: 'unauthenticated' } });

    expect(screen.getByText('Tela de login')).toBeInTheDocument();
  });

  it('shows the signed-in visitor their home at the bare domain', () => {
    vi.stubEnv('PROD', true);
    try {
      renderWithProviders(rootRoutes(), {
        route: '/',
        auth: { status: 'authenticated', user: { ...USER, role: 'CLIENT_MEMBER' } },
      });

      expect(screen.getByText('Início')).toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('sends a signed-in visitor without the role back home', () => {
    renderWithProviders(routes(), {
      route: '/admin',
      auth: { status: 'authenticated', user: { ...USER, role: 'CLIENT_MEMBER' } },
    });

    expect(screen.getByText('Início')).toBeInTheDocument();
    expect(screen.queryByText('Área da Kosmos')).not.toBeInTheDocument();
  });

  it('lets the right role through', () => {
    renderWithProviders(routes(), {
      route: '/admin',
      auth: {
        status: 'authenticated',
        user: { ...USER, role: 'SUPERADMIN', tenantId: null },
      },
    });

    expect(screen.getByText('Área da Kosmos')).toBeInTheDocument();
  });
});
