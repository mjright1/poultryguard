import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Title3,
} from '@fluentui/react-components';
import {
  PersonAddRegular,
  PersonSwapRegular,
  ShieldCheckmarkRegular,
  SignOutRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { getPortalForRole } from '../rbac/portals';
import type { RoleId } from '../rbac/types';
import { useAuth } from '../state/AuthProvider';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

const REGISTRABLE_ROLES = (Object.keys(ROLE_DEFINITIONS) as RoleId[]).filter(
  (id) => id !== 'platform_super_admin',
);

export function AuthPage() {
  const { actor, users, signInAsDemoUser, signOut, switchRole, registerAccount } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [requestedRoleId, setRequestedRoleId] = useState<RoleId>('farmer');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleRegister = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = registerAccount({ fullName, email, requestedRoleId, organizationName });
    setFeedback(result);
    if (result.ok) {
      setFullName('');
      setEmail('');
      setOrganizationName('');
    }
  };

  const handleDemoSwitch = (userId: string) => {
    const res = signInAsDemoUser(userId);
    setFeedback(res);
    if (res.ok) {
      const target = users.find((u) => u.userId === userId);
      if (target) {
        navigate(getPortalForRole(target.activeRoleId).homeRoute);
      }
    }
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="FLOCKORA IDENTITY & ACCESS CONTROL"
        title="Accounts, Role Switching & Portal Access"
        description="Sign in to a role-scoped stakeholder portal, switch between approved roles, or submit a new account registration for Administrator approval."
        action={
          actor ? (
            <Button appearance="secondary" icon={<SignOutRegular />} onClick={signOut}>
              Sign out
            </Button>
          ) : null
        }
      />

      <HeroPanel
        eyebrow="STAGE 2 RBAC · LOCAL DEMONSTRATION SESSION"
        title={actor ? `Signed in as ${actor.fullName}` : 'No active session'}
        description={
          actor
            ? `Active role: ${ROLE_DEFINITIONS[actor.activeRoleId].name} · Portal: ${getPortalForRole(actor.activeRoleId).title}. Permissions are enforced by FLOCKORA RBAC policy; backend JWT & PostgreSQL enforcement connects in Stage 7.`
            : 'Choose a demonstration stakeholder profile below or submit a registration request.'
        }
        primaryAction={
          actor ? (
            <Button appearance="primary" onClick={() => navigate(getPortalForRole(actor.activeRoleId).homeRoute)}>
              Open {getPortalForRole(actor.activeRoleId).title}
            </Button>
          ) : undefined
        }
      />

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Local RBAC Demonstration Mode (Awaiting Stage 7 Backend Auth)</MessageBarTitle>
          User profiles below are clearly labeled demonstration accounts stored locally for Stage 2 RBAC verification. New registrations require Administrator approval, and self-escalation to Super Administrator is blocked.
        </MessageBarBody>
      </MessageBar>

      {feedback ? (
        feedback.ok ? (
          <div className="inline-success" role="status">{feedback.message}</div>
        ) : (
          <FormError>{feedback.message}</FormError>
        )
      ) : null}

      {actor && actor.approvedRoleIds.length > 1 ? (
        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Controlled multi-role switching" icon={<PersonSwapRegular />} />}
            description="Your account holds multiple approved roles. Switch your active role context without logging out."
          />
          <div className="hero-actions">
            {actor.approvedRoleIds.map((roleId) => (
              <Button
                key={roleId}
                appearance={actor.activeRoleId === roleId ? 'primary' : 'secondary'}
                onClick={() => {
                  const res = switchRole(roleId);
                  setFeedback(res);
                  if (res.ok) navigate(getPortalForRole(roleId).homeRoute);
                }}
              >
                {ROLE_DEFINITIONS[roleId].name}
              </Button>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="content-grid content-grid--two">
        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Stakeholder Portal Directory (15 Roles · 12 Portals)" icon={<ShieldCheckmarkRegular />} />}
            description="Select any active demonstration account to test its isolated portal, navigation, and authorization boundaries."
          />
          <div className="record-list">
            {users.map((user) => {
              const roleDef = ROLE_DEFINITIONS[user.activeRoleId];
              const portal = getPortalForRole(user.activeRoleId);
              const isCurrent = actor?.userId === user.userId;
              return (
                <Card key={user.userId} className="record-row">
                  <div className="record-row__main">
                    <div className="row-title">
                      <strong>{user.fullName}</strong>
                      <Badge appearance="tint" color={user.status === 'active' ? 'success' : user.status === 'pending_approval' ? 'warning' : 'danger'}>
                        {user.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <Caption1>{user.email} {user.organizationName ? `· ${user.organizationName}` : ''}</Caption1>
                    <Caption1>
                      Role: <strong>{roleDef.name}</strong> · Portal: {portal.title}
                    </Caption1>
                  </div>
                  <Button
                    appearance={isCurrent ? 'secondary' : 'primary'}
                    disabled={isCurrent}
                    onClick={() => handleDemoSwitch(user.userId)}
                  >
                    {isCurrent ? 'Current session' : 'Enter portal'}
                  </Button>
                </Card>
              );
            })}
          </div>
        </Card>

        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Request New Stakeholder Account" icon={<PersonAddRegular />} />}
            description="New accounts start in Pending Approval status until verified by a Platform Super Administrator."
          />
          <form className="page-form" onSubmit={handleRegister}>
            <Field label="Full name" required>
              <Input value={fullName} onChange={(_, d) => setFullName(d.value)} placeholder="e.g. Sarah Namazzi" />
            </Field>
            <Field label="Email address" required>
              <Input type="email" value={email} onChange={(_, d) => setEmail(d.value)} placeholder="name@organization.org" />
            </Field>
            <Field label="Organization / Farm name">
              <Input value={organizationName} onChange={(_, d) => setOrganizationName(d.value)} placeholder="Optional organization or farm" />
            </Field>
            <Field
              label="Requested role"
              required
              hint="Platform Super Administrator cannot be requested via self-registration."
            >
              <Dropdown
                value={ROLE_DEFINITIONS[requestedRoleId].name}
                selectedOptions={[requestedRoleId]}
                onOptionSelect={(_, data) => {
                  if (data.optionValue && data.optionValue in ROLE_DEFINITIONS) {
                    setRequestedRoleId(data.optionValue as RoleId);
                  }
                }}
              >
                {REGISTRABLE_ROLES.map((roleId) => (
                  <Option key={roleId} value={roleId} text={ROLE_DEFINITIONS[roleId].name}>
                    {ROLE_DEFINITIONS[roleId].name}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            <Body1 className="page-description">
              Selected portal upon approval: <strong>{getPortalForRole(requestedRoleId).title}</strong>
            </Body1>
            <Button type="submit" appearance="primary" icon={<PersonAddRegular />}>
              Submit registration for approval
            </Button>
          </form>
        </Card>
      </div>

      <Card className="content-card">
        <Title3>Security Enforcement Guarantees</Title3>
        <Body1>
          Hiding navigation items alone is not security. Direct navigation to any restricted route (such as <code>/admin</code> or <code>/portal/developer</code>) from an unauthorized role triggers a <strong>403 Access Restricted</strong> response and logs an audit event.
        </Body1>
      </Card>
    </div>
  );
}
