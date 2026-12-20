import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

try {
    await prisma.$connect();
    console.log('CONNECTED TO TIDB SUCCESSFULLY');

    const result = await prisma.$queryRaw`SELECT 1 AS test`;
    console.log(result);
} catch (error) {
    console.error('DATABASE CONNECTION FAILED');
    console.error(error);
} finally {
    await prisma.$disconnect();
}