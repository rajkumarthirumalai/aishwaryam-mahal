-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table: profiles
CREATE TABLE profiles (
    id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('ADMIN', 'STAFF')),
    name TEXT NOT NULL
);

-- Table: bookings
CREATE TABLE bookings (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    created_by UUID REFERENCES profiles(id) NOT NULL,
    customer_name TEXT NOT NULL,
    phone_number TEXT NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    total_amount NUMERIC NOT NULL,
    advance_paid NUMERIC NOT NULL,
    receipt_image_url TEXT,
    status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------
-- RLS Policies for Profiles
-- --------------------------------------------------------

-- All authenticated users can view profiles (to see names/roles of staff/admin)
CREATE POLICY "Allow all authenticated users to read profiles"
ON profiles FOR SELECT
TO authenticated
USING (true);

-- Assuming profiles are inserted via Supabase Auth triggers or by Admins,
-- we'll restrict inserts to Admins (or service role logic).
CREATE POLICY "Admins can manage profiles"
ON profiles FOR ALL
TO authenticated
USING ( (SELECT role FROM profiles WHERE id = auth.uid()) = 'ADMIN' );

-- --------------------------------------------------------
-- RLS Policies for Bookings
-- --------------------------------------------------------

-- Admins: Full read/write/update/cancel
CREATE POLICY "Admins have full access to bookings"
ON bookings FOR ALL
TO authenticated
USING ( (SELECT role FROM profiles WHERE id = auth.uid()) = 'ADMIN' );

-- Staff: Can view all bookings
CREATE POLICY "Staff can view all bookings"
ON bookings FOR SELECT
TO authenticated
USING ( (SELECT role FROM profiles WHERE id = auth.uid()) = 'STAFF' );

-- Staff: Can insert new bookings
CREATE POLICY "Staff can insert bookings"
ON bookings FOR INSERT
TO authenticated
WITH CHECK ( (SELECT role FROM profiles WHERE id = auth.uid()) = 'STAFF' );

-- Note: Staff cannot UPDATE or DELETE bookings. 
-- The lack of UPDATE/DELETE policies for STAFF enforces this.

-- --------------------------------------------------------
-- Storage Policies for Receipts
-- --------------------------------------------------------

-- If the receipts bucket isn't created yet, run:
-- INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', true);

CREATE POLICY "Authenticated users can upload receipts"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id = 'receipts' );

CREATE POLICY "Anyone can view receipts"
ON storage.objects FOR SELECT
USING ( bucket_id = 'receipts' );
