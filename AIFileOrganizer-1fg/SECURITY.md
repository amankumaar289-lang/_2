# 🔒 Security Notes

## Test Credentials in Documentation

This repository contains **example/test credentials ONLY** for development purposes:

### Files with test data:
- `.env.example` - Template for environment variables (not actual secrets)
- `README_BACKEND.md` - Documentation with curl examples
- `database/seed.sql` - Test data for local development
- `scripts/init-db.ts` - Database initialization script

### Important Notes:
1. ⚠️ **Never use these credentials in production**
2. ✅ Real credentials should be in `.env` (which is in `.gitignore`)
3. ✅ All passwords in seed data are hashed with bcrypt
4. ✅ JWT secrets should be randomly generated for production

### Production Deployment Checklist:
- [ ] Generate strong random JWT_SECRET (min 32 chars)
- [ ] Use strong database passwords
- [ ] Enable HTTPS/TLS
- [ ] Configure rate limiting
- [ ] Set up proper monitoring/logging
- [ ] Use environment-specific secrets management
- [ ] Remove all test accounts from production database

## Reporting Security Issues

If you discover a security vulnerability, please email: [security contact to be added]
