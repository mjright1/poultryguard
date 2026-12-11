import { Body1, Button, Card, MessageBar, MessageBarBody, MessageBarTitle, Title2 } from '@fluentui/react-components';
import { LockClosedRegular, ShieldDismissRegular } from '@fluentui/react-icons';
import { useEffect, type PropsWithChildren } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { getPortalForRole } from '../rbac/portals';
import type { AuthorizationContext, PermissionAction, ResourceDomain } from '../rbac/types';
import { useAuth } from '../state/AuthProvider';

interface ProtectedRouteProps extends PropsWithChildren {
  resource: ResourceDomain;
  action?: PermissionAction;
  context?: AuthorizationContext;
}

export function ProtectedRoute({ resource, action = 'view', context, children }: ProtectedRouteProps) {
  const { actor, can, recordAuditEvent } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryFarmId = new URLSearchParams(location.search).get('farmId') ?? undefined;
  const effectiveContext: AuthorizationContext | undefined =
    queryFarmId ? { ...context, farmId: queryFarmId } : context;
  const decision = can(action, resource, effectiveContext);

  useEffect(() => {
    if (!decision.allowed) {
      recordAuditEvent(
        'Route access denied',
        resource,
        'deny',
        `Blocked ${location.pathname} (${action}:${resource}) — ${decision.reason}`,
      );
    }
  }, [decision.allowed, decision.reason, action, resource, location.pathname, recordAuditEvent]);

  if (!actor) {
    return (
      <div className="page-stack">
        <Card className="content-card">
          <MessageBar intent="warning">
            <LockClosedRegular />
            <MessageBarBody>
              <MessageBarTitle>Authentication required</MessageBarTitle>
              Sign in to an active FLOCKORA account to access {location.pathname}.
            </MessageBarBody>
          </MessageBar>
          <div style={{ marginTop: 14 }}>
            <Button appearance="primary" onClick={() => navigate('/auth')}>Go to Sign In &amp; Portal Switcher</Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!decision.allowed) {
    const portal = getPortalForRole(actor.activeRoleId);
    return (
      <div className="page-stack">
        <Card className="content-card">
          <div className="row-title" style={{ marginBottom: 10 }}>
            <ShieldDismissRegular style={{ fontSize: 24, color: '#b42318' }} />
            <Title2>403 · Access Restricted</Title2>
          </div>
          <MessageBar intent="error">
            <MessageBarBody>
              <MessageBarTitle>Permission denied by FLOCKORA RBAC policy</MessageBarTitle>
              {decision.reason}
            </MessageBarBody>
          </MessageBar>
          <Body1 style={{ marginTop: 12 }}>
            Signed in as <strong>{actor.fullName}</strong> ({ROLE_DEFINITIONS[actor.activeRoleId].name}). Direct URL navigation to restricted modules is blocked and recorded in the security audit log.
          </Body1>
          <div className="hero-actions" style={{ marginTop: 16 }}>
            <Button appearance="primary" onClick={() => navigate(portal.homeRoute)}>Return to {portal.title}</Button>
            <Button appearance="secondary" onClick={() => navigate('/auth')}>Switch Account / Role</Button>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
