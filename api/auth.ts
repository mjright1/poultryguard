import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  ALL_VALID_ROLES,
  getStorageBackendInfo,
  hashPasswordServer,
  loadRbacSnapshot,
  sanitizeUser,
  saveRbacSnapshot,
  serverAuditEntry,
  sha256Hex,
  signSessionToken,
  verifyPasswordServer,
  verifySessionToken,
  type CloudAccountStatus,
  type CloudDirectoryUser,
  type CloudRbacSnapshot,
  type CloudRoleId,
} from './_store.js';

function getAction(req: VercelRequest): string {
  const q = req.query.action;
  if (typeof q === 'string' && q.trim()) return q.trim().toLowerCase();
  return req.method === 'GET' ? 'directory' : '';
}

function parseBody(req: VercelRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof req.body === 'object') return req.body as Record<string, unknown>;
  return {};
}

async function resolveAuthenticatedUser(
  req: VercelRequest,
  snapshot: CloudRbacSnapshot,
): Promise<CloudDirectoryUser | null> {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
  const claims = await verifySessionToken(authHeader);
  if (!claims) return null;
  return snapshot.users.find((u) => u.userId === claims.sub) ?? null;
}

function requireSuperAdmin(
  actor: CloudDirectoryUser | null,
  res: VercelResponse,
): actor is CloudDirectoryUser {
  if (!actor) {
    res.status(401).json({ ok: false, message: 'Authentication required.' });
    return false;
  }
  if (actor.status !== 'active' || !actor.approvedRoleIds.includes('platform_super_admin')) {
    res.status(403).json({ ok: false, message: 'Forbidden: Platform Super Administrator role required.' });
    return false;
  }
  return true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const action = getAction(req);
  const storageInfo = getStorageBackendInfo();

  try {
    if (req.method === 'GET' && action === 'health') {
      const snapshot = await loadRbacSnapshot();
      res.status(200).json({
        ok: true,
        ...storageInfo,
        userCount: snapshot.users.length,
        updatedAt: snapshot.updatedAt,
      });
      return;
    }

    const snapshot = await loadRbacSnapshot();
    const actor = await resolveAuthenticatedUser(req, snapshot);

    if (req.method === 'GET' && action === 'directory') {
      const isSuperAdmin = Boolean(
        actor && actor.status === 'active' && actor.approvedRoleIds.includes('platform_super_admin'),
      );

      if (isSuperAdmin) {
        res.status(200).json({
          ok: true,
          ...storageInfo,
          users: snapshot.users.map(sanitizeUser),
          securityAudit: snapshot.securityAudit,
          permissionOverrides: snapshot.permissionOverrides,
          customRoles: snapshot.customRoles,
          updatedAt: snapshot.updatedAt,
        });
        return;
      }

      if (actor) {
        const publicDirectory = snapshot.users.map((u) =>
          u.userId === actor.userId
            ? sanitizeUser(u)
            : {
                ...sanitizeUser(u),
                email: u.email.endsWith('.demo') ? u.email : `${u.email.slice(0, 2)}***@***`,
              },
        );
        res.status(200).json({
          ok: true,
          ...storageInfo,
          currentUser: sanitizeUser(actor),
          users: publicDirectory,
          permissionOverrides: snapshot.permissionOverrides,
          customRoles: snapshot.customRoles,
          updatedAt: snapshot.updatedAt,
        });
        return;
      }

      // Unauthenticated visitors see seeded demo cards only (never private registered users' emails)
      const demoUsers = snapshot.users
        .filter((u) => u.email.endsWith('.demo'))
        .map(sanitizeUser);
      res.status(200).json({
        ok: true,
        ...storageInfo,
        users: demoUsers,
        permissionOverrides: snapshot.permissionOverrides,
        customRoles: snapshot.customRoles,
        updatedAt: snapshot.updatedAt,
      });
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, message: 'Method not allowed.' });
      return;
    }

    const body = parseBody(req);

    if (action === 'register') {
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : undefined;
      const requestedRoleId = body.requestedRoleId as CloudRoleId;
      const organizationName = typeof body.organizationName === 'string' ? body.organizationName.trim() : undefined;
      const country = typeof body.country === 'string' ? body.country : undefined;
      const preferredLanguage = typeof body.preferredLanguage === 'string' ? body.preferredLanguage : undefined;
      const avatarDataUrl = typeof body.avatarDataUrl === 'string' && body.avatarDataUrl.startsWith('data:image/')
        ? body.avatarDataUrl.slice(0, 120_000)
        : undefined;

      if (!fullName || !email || !email.includes('@')) {
        res.status(400).json({ ok: false, message: 'Enter a valid full name and email address.' });
        return;
      }
      if (password !== undefined && password.length < 8) {
        res.status(400).json({ ok: false, message: 'Password must be at least 8 characters long.' });
        return;
      }
      if (!requestedRoleId || !ALL_VALID_ROLES.includes(requestedRoleId)) {
        res.status(400).json({ ok: false, message: 'Select a valid stakeholder role.' });
        return;
      }
      if (requestedRoleId === 'platform_super_admin') {
        snapshot.securityAudit.unshift(
          serverAuditEntry(actor, 'Self-escalation blocked', 'rbac_users_roles', 'deny', `Blocked register for platform_super_admin (${email}).`),
        );
        await saveRbacSnapshot(snapshot);
        res.status(403).json({ ok: false, message: 'Platform Super Administrator cannot be requested during self-registration.' });
        return;
      }
      if (snapshot.users.some((u) => u.email.toLowerCase() === email)) {
        res.status(409).json({ ok: false, message: 'An account with this email already exists.' });
        return;
      }

      const isFarmerSelfRegistration = requestedRoleId === 'farmer';
      const newUser: CloudDirectoryUser = {
        userId: `user-${crypto.randomUUID().slice(0, 8)}`,
        fullName,
        email,
        passwordHash: password ? hashPasswordServer(password) : undefined,
        status: isFarmerSelfRegistration ? 'active' : 'pending_approval',
        approvedRoleIds: isFarmerSelfRegistration ? ['farmer'] : [],
        requestedRoleId,
        activeRoleId: requestedRoleId,
        organizationName: organizationName || undefined,
        avatarDataUrl,
        country,
        preferredLanguage,
        ownedFarmIds: isFarmerSelfRegistration ? ['farm-kawempe-1'] : [],
        assignedFarmIds: isFarmerSelfRegistration ? ['farm-kawempe-1'] : [],
        createdAt: new Date().toISOString().slice(0, 10),
      };

      snapshot.users.unshift(newUser);
      snapshot.securityAudit.unshift(
        serverAuditEntry(
          actor,
          isFarmerSelfRegistration
            ? 'Farmer self-registration auto-activated'
            : 'Cloud registration submitted (pending approval)',
          'rbac_users_roles',
          isFarmerSelfRegistration ? 'allow' : 'info',
          isFarmerSelfRegistration
            ? `${fullName} (${email}) activated immediately as Farmer.`
            : `${fullName} (${email}) requested role ${requestedRoleId}.`,
        ),
      );
      snapshot.securityAudit = snapshot.securityAudit.slice(0, 120);
      await saveRbacSnapshot(snapshot);

      const token = isFarmerSelfRegistration ? await signSessionToken(newUser) : undefined;
      res.status(201).json({
        ok: true,
        ...storageInfo,
        token,
        user: sanitizeUser(newUser),
        message: isFarmerSelfRegistration
          ? 'Farmer account created and activated! You can now sign in from any device.'
          : 'Registration saved to FLOCKORA Cloud Directory. An Administrator must approve this organization/entity role before portal access is enabled across devices.',
      });
      return;
    }

    if (action === 'login') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) {
        res.status(400).json({ ok: false, message: 'Enter both email address and password.' });
        return;
      }
      const target = snapshot.users.find((u) => u.email.toLowerCase() === email);
      if (!target) {
        res.status(401).json({ ok: false, message: 'No account found for that email address.' });
        return;
      }
      if (target.status !== 'active') {
        snapshot.securityAudit.unshift(
          serverAuditEntry(target, 'Login blocked (inactive account)', 'auth', 'deny', `${target.email} status is ${target.status}.`),
        );
        await saveRbacSnapshot(snapshot);
        res.status(403).json({
          ok: false,
          message: `Account "${target.fullName}" exists and is ${target.status.replace('_', ' ')} — Platform Admin approval is required before signing in.`,
        });
        return;
      }
      if (!verifyPasswordServer(password, target)) {
        snapshot.securityAudit.unshift(
          serverAuditEntry(target, 'Failed login attempt', 'auth', 'deny', `Invalid password for ${email}.`),
        );
        await saveRbacSnapshot(snapshot);
        res.status(401).json({ ok: false, message: 'Incorrect password. Use Account Recovery if you forgot it.' });
        return;
      }

      const token = await signSessionToken(target);
      snapshot.securityAudit.unshift(
        serverAuditEntry(target, 'Cross-device cloud login', 'auth', 'allow', `Authenticated ${target.email} (${target.activeRoleId}).`),
      );
      snapshot.securityAudit = snapshot.securityAudit.slice(0, 120);
      await saveRbacSnapshot(snapshot);

      res.status(200).json({
        ok: true,
        ...storageInfo,
        token,
        user: sanitizeUser(target),
        message: `Welcome back, ${target.fullName}.`,
      });
      return;
    }

    if (action === 'demo-session') {
      const userId = typeof body.userId === 'string' ? body.userId : '';
      const target = snapshot.users.find((u) => u.userId === userId);
      if (!target || !target.email.toLowerCase().endsWith('.demo')) {
        res.status(403).json({ ok: false, message: 'Demo quick switcher only applies to seeded demonstration profiles.' });
        return;
      }
      if (target.status !== 'active') {
        res.status(403).json({ ok: false, message: `Demo profile "${target.fullName}" is ${target.status.replace('_', ' ')}.` });
        return;
      }
      const token = await signSessionToken(target);
      res.status(200).json({
        ok: true,
        ...storageInfo,
        token,
        user: sanitizeUser(target),
        message: `Signed in as ${target.fullName}.`,
      });
      return;
    }

    if (action === 'recover-request') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!email || !email.includes('@')) {
        res.status(400).json({ ok: false, message: 'Enter a valid email address.' });
        return;
      }
      const target = snapshot.users.find((u) => u.email.toLowerCase() === email);
      if (!target) {
        res.status(404).json({ ok: false, message: 'No registered account found with that email.' });
        return;
      }
      if (target.status === 'suspended' || target.status === 'revoked') {
        res.status(403).json({ ok: false, message: `Account is ${target.status}. Contact Platform Administrator to reactivate.` });
        return;
      }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      target.recoveryCodeHash = sha256Hex(`${target.userId}:${code}`);
      target.recoveryExpiresAt = Date.now() + 15 * 60 * 1000;
      snapshot.securityAudit.unshift(
        serverAuditEntry(target, 'Cloud recovery code issued', 'auth', 'info', `Issued time-limited recovery code for ${email}.`),
      );
      await saveRbacSnapshot(snapshot);
      res.status(200).json({
        ok: true,
        demoCode: code,
        message: `Cloud recovery code generated (valid 15 min). Enter code ${code} below to reset your password across devices.`,
      });
      return;
    }

    if (action === 'recover-complete') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (!email || !code || newPassword.length < 8) {
        res.status(400).json({ ok: false, message: 'Provide email, 6-digit recovery code, and a new password (8+ characters).' });
        return;
      }
      const target = snapshot.users.find((u) => u.email.toLowerCase() === email);
      if (!target || !target.recoveryCodeHash || !target.recoveryExpiresAt) {
        res.status(404).json({ ok: false, message: 'No active recovery request found for this email.' });
        return;
      }
      if (Date.now() > target.recoveryExpiresAt) {
        res.status(410).json({ ok: false, message: 'Recovery code expired. Request a new code.' });
        return;
      }
      if (sha256Hex(`${target.userId}:${code}`) !== target.recoveryCodeHash) {
        res.status(403).json({ ok: false, message: 'Invalid recovery code.' });
        return;
      }
      target.passwordHash = hashPasswordServer(newPassword);
      target.recoveryCodeHash = undefined;
      target.recoveryExpiresAt = undefined;
      snapshot.securityAudit.unshift(
        serverAuditEntry(target, 'Cloud password recovered', 'auth', 'allow', `Password reset completed for ${email}.`),
      );
      await saveRbacSnapshot(snapshot);
      res.status(200).json({
        ok: true,
        message: 'Password updated across all devices. You can now sign in with your new password.',
      });
      return;
    }

    if (action === 'switch-role') {
      if (!actor) {
        res.status(401).json({ ok: false, message: 'Sign in required.' });
        return;
      }
      const roleId = body.roleId as CloudRoleId;
      if (!roleId || !actor.approvedRoleIds.includes(roleId)) {
        res.status(403).json({ ok: false, message: 'Role is not approved for this account.' });
        return;
      }
      actor.activeRoleId = roleId;
      const token = await signSessionToken(actor);
      await saveRbacSnapshot(snapshot);
      res.status(200).json({ ok: true, token, user: sanitizeUser(actor) });
      return;
    }

    if (action === 'profile-photo') {
      if (!actor) {
        res.status(401).json({ ok: false, message: 'Sign in required.' });
        return;
      }
      const avatarDataUrl = typeof body.avatarDataUrl === 'string' && body.avatarDataUrl.startsWith('data:image/')
        ? body.avatarDataUrl.slice(0, 120_000)
        : undefined;
      actor.avatarDataUrl = avatarDataUrl;
      await saveRbacSnapshot(snapshot);
      res.status(200).json({ ok: true, user: sanitizeUser(actor) });
      return;
    }

    if (action === 'admin-approve') {
      if (!requireSuperAdmin(actor, res)) return;
      const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId : '';
      const roleId = body.roleId as CloudRoleId;
      if (!targetUserId || !ALL_VALID_ROLES.includes(roleId)) {
        res.status(400).json({ ok: false, message: 'Valid targetUserId and roleId required.' });
        return;
      }
      const target = snapshot.users.find((u) => u.userId === targetUserId);
      if (!target) {
        res.status(404).json({ ok: false, message: 'User not found.' });
        return;
      }
      target.status = 'active';
      target.approvedRoleIds = Array.from(new Set([...target.approvedRoleIds, roleId]));
      target.activeRoleId = roleId;
      if ((roleId === 'farmer' || roleId === 'farm_manager' || roleId === 'farm_worker') && target.assignedFarmIds.length === 0) {
        target.assignedFarmIds = ['farm-kawempe-1'];
      }
      if (roleId === 'farmer' && target.ownedFarmIds.length === 0) {
        target.ownedFarmIds = ['farm-kawempe-1'];
      }
      snapshot.securityAudit.unshift(
        serverAuditEntry(actor, 'Cloud account approved', 'rbac_users_roles', 'allow', `Approved ${target.email} as ${roleId}.`),
      );
      await saveRbacSnapshot(snapshot);
      res.status(200).json({ ok: true, user: sanitizeUser(target), users: snapshot.users.map(sanitizeUser) });
      return;
    }

    if (action === 'admin-status') {
      if (!requireSuperAdmin(actor, res)) return;
      const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId : '';
      const status = body.status as CloudAccountStatus;
      if (!targetUserId || !['active', 'pending_approval', 'suspended', 'revoked'].includes(status)) {
        res.status(400).json({ ok: false, message: 'Valid targetUserId and status required.' });
        return;
      }
      const target = snapshot.users.find((u) => u.userId === targetUserId);
      if (!target) {
        res.status(404).json({ ok: false, message: 'User not found.' });
        return;
      }
      target.status = status;
      snapshot.securityAudit.unshift(
        serverAuditEntry(actor, `Account status set to ${status}`, 'rbac_users_roles', 'allow', `Updated ${target.email} -> ${status}.`),
      );
      await saveRbacSnapshot(snapshot);
      res.status(200).json({ ok: true, user: sanitizeUser(target), users: snapshot.users.map(sanitizeUser) });
      return;
    }

    if (action === 'admin-roles') {
      if (!requireSuperAdmin(actor, res)) return;
      const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId : '';
      const roleIds = Array.isArray(body.roleIds)
        ? (body.roleIds.filter((r): r is CloudRoleId => typeof r === 'string' && ALL_VALID_ROLES.includes(r as CloudRoleId)))
        : [];
      const target = snapshot.users.find((u) => u.userId === targetUserId);
      if (!target || roleIds.length === 0) {
        res.status(400).json({ ok: false, message: 'Valid user and non-empty roles required.' });
        return;
      }
      target.approvedRoleIds = roleIds;
      if (!roleIds.includes(target.activeRoleId)) {
        target.activeRoleId = roleIds[0]!;
      }
      snapshot.securityAudit.unshift(
        serverAuditEntry(actor, 'Roles updated', 'rbac_users_roles', 'allow', `Assigned [${roleIds.join(', ')}] to ${target.email}.`),
      );
      await saveRbacSnapshot(snapshot);
      res.status(200).json({ ok: true, user: sanitizeUser(target), users: snapshot.users.map(sanitizeUser) });
      return;
    }

    if (action === 'admin-scope') {
      if (!requireSuperAdmin(actor, res)) return;
      const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId : '';
      const target = snapshot.users.find((u) => u.userId === targetUserId);
      if (!target) {
        res.status(404).json({ ok: false, message: 'User not found.' });
        return;
      }
      target.organizationId = typeof body.organizationId === 'string' ? body.organizationId : target.organizationId;
      target.organizationName = typeof body.organizationName === 'string' ? body.organizationName : target.organizationName;
      if (Array.isArray(body.ownedFarmIds)) {
        target.ownedFarmIds = body.ownedFarmIds.filter((x): x is string => typeof x === 'string');
      }
      if (Array.isArray(body.assignedFarmIds)) {
        target.assignedFarmIds = body.assignedFarmIds.filter((x): x is string => typeof x === 'string');
      }
      snapshot.securityAudit.unshift(
        serverAuditEntry(actor, 'Farm & org scope updated', 'rbac_users_roles', 'allow', `Updated scope for ${target.email}.`),
      );
      await saveRbacSnapshot(snapshot);
      res.status(200).json({ ok: true, user: sanitizeUser(target), users: snapshot.users.map(sanitizeUser) });
      return;
    }

    res.status(400).json({ ok: false, message: `Unknown auth action "${action}".` });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Cloud directory unavailable.',
    });
  }
}
