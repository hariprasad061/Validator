-- Seed data for XML Validator Portal (Supabase/Postgres)

-- Insert rails
insert into rails (id, name, description) values
  (gen_random_uuid(), 'CBPR+', 'Cross-border payments CBPR+'),
  (gen_random_uuid(), 'CHAPS', 'UK CHAPS'),
  (gen_random_uuid(), 'TARGET2', 'TARGET2'),
  (gen_random_uuid(), 'EBA', 'EBA Clearing'),
  (gen_random_uuid(), 'SIC', 'Swiss Interbank Clearing');

-- Insert example message types for CBPR+
with r as (select id from rails where name='CBPR+' limit 1)
insert into message_types (rail_id, name, description)
select r.id, v.name, v.description from r,
  (values
    ('pacs.008.001.08','FI to FI Customer Credit Transfer'),
    ('pacs.009.001.08','Financial Institution Credit Transfer'),
    ('pacs.004.001.09','PaymentReturn')
  ) as v(name, description);

-- Insert example message types for CHAPS
with r as (select id from rails where name='CHAPS' limit 1)
insert into message_types (rail_id, name, description)
select r.id, v.name, v.description from r,
  (values
    ('pacs.008.001.08','Customer Credit Transfer'),
    ('pacs.002.001.10','PaymentStatusReport')
  ) as v(name, description);

-- Create a placeholder admin user (note: prefer Supabase Auth in production)
insert into users (email, role)
values ('admin@example.com','admin')
on conflict (email) do nothing;

-- Attach a sample XSD and rules for a single message type (pacs.008.001.08)
-- This uses a lightweight example XSD and a single rule; replace with real artifacts in admin UI

with r as (select id from rails where name='CBPR+' limit 1),
     m as (select id from message_types where name='pacs.008.001.08' and rail_id=(select id from r) limit 1),
     u as (select id from users where email='admin@example.com' limit 1)
insert into schemas (rail_id, message_type_id, version, xsd_text, file_path, created_by, is_active)
select (select id from r), (select id from m), 1, $$
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <xs:element name="root">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="person">
          <xs:complexType>
            <xs:sequence>
              <xs:element name="name" type="xs:string"/>
              <xs:element name="email" type="xs:string"/>
            </xs:sequence>
          </xs:complexType>
        </xs:element>
      </xs:sequence>
    </xs:complexType>
  </xs:element>
</xs:schema>
$$, null, (select id from u), true
on conflict do nothing;

-- Insert sample rules for the above schema
with s as (select id from schemas where message_type_id=(select id from message_types where name='pacs.008.001.08') limit 1),
     r as (select id from rails where name='CBPR+' limit 1),
     m as (select id from message_types where name='pacs.008.001.08' and rail_id=(select id from r) limit 1),
     u as (select id from users where email='admin@example.com' limit 1)
insert into rules (schema_id, rail_id, message_type_id, version, rules_json, created_by, is_active)
select (select id from s), (select id from r), (select id from m), 1,
  $$[
    {"xpath":"/root/person/email","type":"regex","expected":"^\\S+@\\S+\\.\\S+$","message":"Email must be valid"}
  ]$$,
  (select id from u), true
on conflict do nothing;
