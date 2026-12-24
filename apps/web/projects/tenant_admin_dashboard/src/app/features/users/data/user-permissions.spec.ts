import { TenantUser, UserRole } from 'shared/api';
import { assignableRoles, userActions } from './user-permissions';

function user(id: string, role: UserRole, isActive = true): TenantUser {
  return {
    id,
    firstName: 'F',
    lastName: 'L',
    email: `${id}@x.rs`,
    phoneNumber: '1',
    role,
    isActive,
    createdAt: '2026-01-01T00:00:00Z',
    imgUrl: null,
  };
}

const owner = { id: 'me', role: 'Owner' as const, tenantId: 't' };
const admin = { id: 'me', role: 'Admin' as const, tenantId: 't' };

describe('userActions', () => {
  it('offers nothing on yourself', () => {
    expect(userActions(owner, user('me', 'Owner'))).toEqual({
      deactivate: false,
      activate: false,
      changeRole: false,
    });
    expect(userActions(admin, user('me', 'Admin'))).toEqual({
      deactivate: false,
      activate: false,
      changeRole: false,
    });
  });

  it('lets an Owner deactivate anyone else and change their role', () => {
    for (const role of ['Owner', 'Admin', 'Member'] as const) {
      expect(userActions(owner, user('u', role))).toEqual({
        deactivate: true,
        activate: false,
        changeRole: true,
      });
    }
  });

  it('offers activate instead of deactivate for a deactivated user', () => {
    expect(userActions(owner, user('u', 'Member', false))).toEqual({
      deactivate: false,
      activate: true,
      changeRole: true,
    });
  });

  it('lets an Admin (de)activate Admins and Members but never change roles', () => {
    expect(userActions(admin, user('u', 'Member'))).toEqual({
      deactivate: true,
      activate: false,
      changeRole: false,
    });
    expect(userActions(admin, user('u', 'Admin', false))).toEqual({
      deactivate: false,
      activate: true,
      changeRole: false,
    });
  });

  it('does not let an Admin touch an Owner', () => {
    expect(userActions(admin, user('u', 'Owner'))).toEqual({
      deactivate: false,
      activate: false,
      changeRole: false,
    });
    expect(userActions(admin, user('u', 'Owner', false))).toEqual({
      deactivate: false,
      activate: false,
      changeRole: false,
    });
  });
});

describe('assignableRoles', () => {
  it('lets only an Owner add an Owner', () => {
    expect(assignableRoles('Owner')).toEqual(['Owner', 'Admin', 'Member']);
    expect(assignableRoles('Admin')).toEqual(['Admin', 'Member']);
  });
});
