-- Prisma's own history table is public too; keep it away from Supabase REST clients.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
