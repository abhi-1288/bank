-- Bootstrap role granted to the first self-registered platform administrator.
INSERT INTO platform.platform_roles (role_code, name, active)
VALUES ('PlatformSuperAdmin', 'Platform Super Admin', true)
ON CONFLICT (role_code) DO UPDATE SET name = EXCLUDED.name, active = true;

INSERT INTO platform.platform_role_permissions (role_code, permission_code)
VALUES
  ('PlatformSuperAdmin', 'portal.platform.access'),
  ('PlatformSuperAdmin', 'platform.tenant.provision'),
  ('PlatformSuperAdmin', 'platform.tenant.read'),
  ('PlatformSuperAdmin', 'platform.tenant.update'),
  ('PlatformSuperAdmin', 'platform.user.manage'),
  ('PlatformSuperAdmin', 'platform.health.read'),
  ('PlatformSuperAdmin', 'audit.read')
ON CONFLICT DO NOTHING;
