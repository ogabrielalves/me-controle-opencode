// /lib/salary.ts
import { prisma } from "./prisma";
import { Decimal } from "@prisma/client/runtime/library";

export async function getUserSalary(userId: string): Promise<number> {
    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { salary: true },
        });

        return user?.salary ? Number(user.salary) : 0;
    } catch (error) {
        console.error("Erro ao buscar salário:", error);
        return 0;
    }
}

export async function setUserSalary(userId: string, salary: number): Promise<boolean> {
    try {
        const updated = await prisma.user.updateMany({
            where: { id: userId },
            data: {
                salary: new Decimal(salary),
                updated_at: new Date(),
            },
        });

        
        return updated.count > 0;
    } catch (error) {
        console.error("Erro ao salvar salário:", error);
        return false;
    }
}