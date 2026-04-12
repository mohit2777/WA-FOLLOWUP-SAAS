const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const user = await p.user.update({
    where: { email: 'mppatelelectric@gmail.com' },
    data: { isSuperAdmin: true },
    select: { id: true, email: true, name: true, isSuperAdmin: true }
  });
  console.log('Updated:', JSON.stringify(user, null, 2));
  await p.$disconnect();
}

main().catch(console.error);
