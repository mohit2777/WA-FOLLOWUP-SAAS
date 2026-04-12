const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const users = await p.user.findMany({
    select: { id: true, email: true, name: true, isSuperAdmin: true }
  });
  console.log(JSON.stringify(users, null, 2));
  await p.$disconnect();
}

main().catch(console.error);
