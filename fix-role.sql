-- Fix: Update employee EMP-3C6991EF role from RetailCustomer to CustomerServiceOfficer
-- This grants branch portal access that RetailCustomer role lacks

BEGIN;

-- Step 1: Verify current assignment
SELECT 'Current employee role:' AS info;
SELECT e.employee_id, r.code AS current_role, r.scope
FROM banking.employees e
JOIN banking.roles r ON e.role_id = r.role_id
WHERE e.employee_id = 'EMP-3C6991EF';

-- Step 2: Update the role
UPDATE banking.employees
SET role_id = (SELECT role_id FROM banking.roles WHERE code = 'CustomerServiceOfficer'),
    updated_at = CURRENT_DATE
WHERE employee_id = 'EMP-3C6991EF';

-- Step 3: Verify the update
SELECT 'Updated employee role:' AS info;
SELECT e.employee_id, r.code AS new_role, r.scope
FROM banking.employees e
JOIN banking.roles r ON e.role_id = r.role_id
WHERE e.employee_id = 'EMP-3C6991EF';

-- Step 4: Verify new permissions
SELECT 'New permissions:' AS info;
SELECT rp.permission_code
FROM banking.role_permissions rp
JOIN banking.roles r ON r.tenant_id = rp.tenant_id AND r.role_id = rp.role_id
WHERE r.code = 'CustomerServiceOfficer';

COMMIT;