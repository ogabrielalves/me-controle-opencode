// /lib/auth.ts
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma"; 
import { User } from "@/app/types/users"; 
import { AuthResult } from "@/app/types/auth";
import { Prisma } from "@prisma/client";
export type { User } from "@/app/types/users";

const DUMMY_HASH = "$2b$12$ZQRH84yso7bubFrD664g4uhtdWBXZ9kz5surKg94ur.2sK111T1KO";

async function findUserIdByEmail(email: string): Promise<string | null> {
  const exact = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exact) return exact.id;
  const lower = email.toLowerCase();
  if (lower !== email) {
    const byLower = await prisma.user.findUnique({ where: { email: lower }, select: { id: true } });
    if (byLower) return byLower.id;
  }
  const loose = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    orderBy: { created_at: "asc" },
    select: { id: true },
  });
  return loose?.id ?? null;
}

export async function registerUser(email: string, name: string, password: string): Promise<AuthResult> {
  try {

    // Verifica se usuário já existe
    email = email.trim().toLowerCase();
    const existingUser = await findUserIdByEmail(email);

    if (existingUser) {
      return { success: false, error: "Não foi possível criar a conta com esses dados" };
    }

    // Gera hash da senha
    const passwordHash = await bcrypt.hash(password, 12);

    // Cria usuário no banco
    const newUser = await prisma.user.create({
      data: {
        email,
        name,
        password_hash: passwordHash,
        role: "user",
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        salary: true, 
        created_at: true,
      },
    });

    return { success: true, user: newUser as User };
  } catch (error) {
    console.error("💥 Erro ao registrar usuário:", error);
    

    if (error instanceof Error && error.message.includes("connect")) {
      return { success: false, error: "Erro de conexão com o banco de dados" };
    }

    return { success: false, error: "Erro interno do servidor" };
  }
}

export async function loginUser(email: string, password: string): Promise<AuthResult> {
  try {

    // Busca o usuário pelo email, trazendo todos os campos necessários, exceto password_hash
    const userId = await findUserIdByEmail(email);
    const userRecord = userId && await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        salary: true,
        created_at: true,
        password_hash: true, // precisamos apenas temporariamente para validar senha
      },
    });

    if (!userRecord) {
      await bcrypt.compare(password, DUMMY_HASH);
      return { success: false, error: "Email ou senha incorretos" };
    }

    // Verifica a senha
    const isValidPassword = await bcrypt.compare(password, userRecord.password_hash);
    if (!isValidPassword) {
      return { success: false, error: "Email ou senha incorretos" };
    }

    // Remove password_hash antes de retornar
    const { password_hash, ...userWithoutPassword } = userRecord;

    return { success: true, user: userWithoutPassword as User };
  } catch (error) {
    console.error("💥 Erro ao fazer login:", error);
    

    return { success: false, error: "Erro interno do servidor" };
  }
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<AuthResult> {
  try {

    // Busca usuário com hash da senha
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { password_hash: true },
    });

    if (!user) {
      return { success: false, error: "Usuário não encontrado" };
    }

    // Verifica senha atual
    const isValidPassword = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValidPassword) {
      return { success: false, error: "Senha atual incorreta" };
    }

    // Gera hash da nova senha
    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    // Atualiza no banco
    await prisma.user.update({
      where: { id: userId },
      data: { password_hash: newPasswordHash, session_version: { increment: 1 } },
    });

    return { success: true };
  } catch (error) {
    console.error("💥 Erro ao trocar senha:", error);
    
    return { success: false, error: "Erro interno do servidor" };
  }
}

export async function getAllUsers(): Promise<User[]> {
  try {

    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        salary: true,
        created_at: true,
        expenses: {
          orderBy: [{ expense_date: "desc" }, { created_at: "desc" }],
          take: 1,
          select: {
            expense_date: true,
            name: true,
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    const normalizedUsers = users.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      salary: user.salary,
      created_at: user.created_at,
      last_transaction_at: user.expenses[0]?.expense_date ?? null,
      last_transaction_name: user.expenses[0]?.name ?? null,
    }));

    return normalizedUsers as User[];
  } catch (error) {
    console.error("💥 Erro ao buscar usuários:", error);
    
    return [];
  }
}

export async function getUsersPage({
  page = 1,
  limit = 20,
}: {
  page?: number
  limit?: number
}): Promise<{
  users: User[]
  total: number
  page: number
  limit: number
  summary: { total: number; admins: number; regular: number }
}> {
  try {
    const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit)))
    const safePage = Math.max(1, Math.trunc(page))
    const skip = (safePage - 1) * safeLimit

    const [total, byRole] = await Promise.all([
      prisma.user.count(),
      prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    ])

    const admins = byRole.find((r) => r.role === "admin")?._count._all ?? 0
    const regular = byRole.find((r) => r.role === "user")?._count._all ?? 0

    // Evita N+1: traz a última transação por usuário via LATERAL JOIN em uma só consulta.
    const rows = await prisma.$queryRaw<
      Array<{
        id: string
        email: string
        name: string
        role: string
        salary: any
        created_at: Date
        last_transaction_at: Date | null
        last_transaction_name: string | null
      }>
    >(Prisma.sql`
      SELECT
        u.id,
        u.email,
        u.name,
        u.role,
        u.salary,
        u.created_at,
        le.expense_date AS last_transaction_at,
        le.name AS last_transaction_name
      FROM users u
      LEFT JOIN LATERAL (
        SELECT e.expense_date, e.name
        FROM user_transactions e
        WHERE e.user_id = u.id
        ORDER BY e.expense_date DESC, e.created_at DESC
        LIMIT 1
      ) le ON true
      ORDER BY u.created_at DESC
      LIMIT ${safeLimit} OFFSET ${skip}
    `)

    const users = rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      salary: row.salary,
      created_at: row.created_at,
      last_transaction_at: row.last_transaction_at ?? null,
      last_transaction_name: row.last_transaction_name ?? null,
    })) as User[]

    return { users, total, page: safePage, limit: safeLimit, summary: { total, admins, regular } }
  } catch (error) {
    console.error("Erro ao buscar usuários paginados:", error)
    console.error("Stack trace:", error instanceof Error ? error.stack : "N/A")
    return { users: [], total: 0, page: 1, limit: 20, summary: { total: 0, admins: 0, regular: 0 } }
  }
}

export async function deleteUser(userId: string): Promise<boolean> {
  try {

    // Deleta usuário pelo ID
    await prisma.$transaction([
      prisma.userExpense.deleteMany({ where: { user_id: userId } }),
      prisma.recurringExpense.deleteMany({ where: { user_id: userId } }),
      prisma.user.delete({ where: { id: userId } }),
    ]);

    return true;
  } catch (error) {
    console.error("💥 Erro ao deletar usuário:", error);
    

    // Se o erro for por usuário não encontrado, pode optar por retornar false
    return false;
  }
}
