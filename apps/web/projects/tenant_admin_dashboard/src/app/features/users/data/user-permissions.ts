import { TenantUser, UserRole } from 'shared/api';
import { SessionUser } from '../../../core/auth/auth.models';

export const ROLES: UserRole[] = ['Owner', 'Admin', 'Member'];

/** What the signed-in user may do to `user`. */
export interface UserActions {
  deactivate: boolean;
  activate: boolean;
  changeRole: boolean;
}

/**
 * Mirrors the backend rules, so the UI only offers what will be accepted: nobody acts on themselves, only an Owner
 * (de)activates an Owner, only an Owner changes roles. "The last active Owner" is not known here — the backend
 * rejects it with a 400 whose message is shown.
 */
export function userActions(caller: SessionUser, user: TenantUser): UserActions {
  const self = caller.id === user.id;
  const canManage = !self && (user.role !== 'Owner' || caller.role === 'Owner');
  return {
    deactivate: canManage && user.isActive,
    activate: canManage && !user.isActive,
    changeRole: !self && caller.role === 'Owner',
  };
}

/** Roles the caller may give a new user: only an Owner may add an Owner. */
export function assignableRoles(callerRole: UserRole): UserRole[] {
  return callerRole === 'Owner' ? ROLES : ROLES.filter((role) => role !== 'Owner');
}
