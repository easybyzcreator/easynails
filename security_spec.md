# Security Specification - Easy Barber

## 1. Data Invariants
- `settings`: Only admins can write. Public can read.
- `services`: Only admins can write. Public can read.
- `professionals`: Only admins can write. Public can read.
- `pedidos`: Public can create with strict schema. Only admins can update/delete. User who created (if authenticated) could read their own, but here it seems mostly public read or admin read.
- `clientes`: Only admins can read/write (customer list).
- `horarios_extras`: Only admins can write. Public can read.

## 2. The Dirty Dozen (Test Payloads)

1. **Identity Spoofing (Settings)**: Attempt to update `primaryColor` without being an admin.
   - Payload: `{ "primaryColor": "#ff0000" }`
   - Target: `/settings/app`
   - Expect: `PERMISSION_DENIED`

2. **Shadow Field Injection (Order)**: Create an order with a hidden `verified: true` field.
   - Payload: `{ "customerName": "Attacker", "verified": true }`
   - Target: `/pedidos/hack`
   - Expect: `PERMISSION_DENIED`

3. **Resource Poisoning (Order)**: Create an order with a 1MB string in `notes`.
   - Payload: `{ "notes": "A".repeat(1024 * 1024) }`
   - Expect: `PERMISSION_DENIED`

4. **Invalid Relationship (Order)**: Create an order referencing a non-existent professional.
   - Payload: `{ "professionalId": "non_existent" }`
   - Expect: `PERMISSION_DENIED`

5. **State Shortcut (Order)**: Update order status to 'completed' as a public user.
   - Expect: `PERMISSION_DENIED`

6. **Price Tampering (Order)**: Create an order with total price as 0.
   - Expect: `PERMISSION_DENIED`

7. **Past Appointment (Order)**: Create an order with an appointment date in the past.
   - Expect: `PERMISSION_DENIED`

8. **Admin Promotion**: Attempt to create a document in `/admins`.
   - Expect: `PERMISSION_DENIED`

9. **PII Leak**: Attempt to list all documents in `/clientes` as an unauthenticated user.
   - Expect: `PERMISSION_DENIED`

10. **Service Deletion**: Attempt to delete a service from `/services` as a public user.
    - Expect: `PERMISSION_DENIED`

11. **Config Overwrite**: Attempt to overwrite `whatsapp_config`.
    - Expect: `PERMISSION_DENIED`

12. **Banners Sabotage**: Attempt to update a banner without auth.
    - Expect: `PERMISSION_DENIED`

## 3. Test Runner
(Will be implemented in `firestore.rules.test.ts`)
