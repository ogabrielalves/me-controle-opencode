import { type NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { clampInt, isValidAmount, isValidISODate, isValidPaymentType, isValidText, NAME_MAX, CATEGORY_MAX } from "@/lib/validation"
import {
  addUserExpense,
  addUserExpenses,
  getUserExpenses,
  searchUserExpenses,
  deleteUserExpensesByMonth,
  updateUserExpense,
  getInstallmentSeries,
  deleteUserExpensesByIds,
} from "@/lib/userExpense"
import { materializeRecurring } from "@/lib/userRecurring";
import { ExpenseRequest } from "@/app/types/expenses";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const { searchParams } = new URL(request.url)

    const monthParam = searchParams.get("month")
    const month = Number(monthParam)
    const year = Number(searchParams.get("year"))
    const page = searchParams.get("page")
    const limit = searchParams.get("limit")
    const transactionType = (searchParams.get("transactionType") || "all") as any
    const category = searchParams.get("category") || undefined
    const paymentType = searchParams.get("paymentType") || undefined
    const search = searchParams.get("search")?.slice(0, 100) || undefined

    if (!Number.isInteger(year) || year < 2000 || year > 2100 || (monthParam !== null && monthParam !== "" && (!Number.isInteger(month) || month < 1 || month > 12))) {
      return NextResponse.json(
        { error: "Parametros invalidos: year e month" },
        { status: 400 }
      )
    }

    await materializeRecurring(userId)

    if (page || limit || transactionType !== "all" || category || paymentType || search) {
      const result = await searchUserExpenses({
        userId,
        month: month ? Number(month) : undefined,
        year: Number(year),
        page: clampInt(page, 1, 100000, 1),
        limit: clampInt(limit, 1, 100, 20),
        transactionType:
          transactionType === "expense" || transactionType === "income" ? transactionType : "all",
        category,
        paymentType,
        search,
      })

      return NextResponse.json(result)
    }

    const expenses = await getUserExpenses(userId, month ? Number(month) : undefined, Number(year))
    return NextResponse.json({ expenses })
  } catch (error) {
    console.error("Erro critico na API de expenses:", error)
    console.error("Stack trace:", error instanceof Error ? error.stack : "N/A")

    return NextResponse.json(
      { error: "Erro interno do servidor" },
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (auth instanceof NextResponse) return auth;
    const userId = auth.id;

    const body = await request.json();
    const { type, name, amount, category, paymentType, date, installments } = body;

    if (!type || !name || !amount || !category || !date) {
      return NextResponse.json({ error: "Campos obrigatorios: type, name, amount, category, date" }, { status: 400 });
    }

    if (type !== "income" && type !== "expense") {
      return NextResponse.json({ error: "Campo type deve ser 'income' ou 'expense'" }, { status: 400 });
    }

    if (type === "expense" && !isValidPaymentType(paymentType)) {
      return NextResponse.json({ error: "Forma de pagamento invalida (credit, debit, pix ou cash)" }, { status: 400 });
    }

    const amountNumber = Number(amount);
    if (!isValidAmount(amountNumber)) {
      return NextResponse.json({ error: "Valor invalido" }, { status: 400 });
    }
    if (!isValidText(name, NAME_MAX - 10) || !isValidText(category, CATEGORY_MAX)) {
      return NextResponse.json({ error: "Descricao ou categoria invalida" }, { status: 400 });
    }
    if (!isValidISODate(date)) {
      return NextResponse.json({ error: "Data invalida" }, { status: 400 });
    }

    const effectivePaymentType = type === "income" ? null : paymentType;
    const installmentCount = effectivePaymentType === "credit" ? Number(installments ?? 1) : 1;
    if (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 48) {
      return NextResponse.json({ error: "Numero de parcelas invalido (1-48)" }, { status: 400 });
    }

    const [year, month, day] = String(date).split("-").map(Number);
    const baseDate = new Date(Date.UTC(year, month - 1, day));

    const expensesInput: ExpenseRequest[] = [];
    if (effectivePaymentType === "credit" && installmentCount > 1) {
      const totalCents = Math.round(amountNumber * 100);
      const baseInstallmentCents = Math.floor(totalCents / installmentCount);
      const remainderCents = totalCents % installmentCount;

      for (let index = 0; index < installmentCount; index++) {
        const installmentCents = baseInstallmentCents + (index < remainderCents ? 1 : 0);
        const installmentDate = new Date(baseDate);
        installmentDate.setUTCMonth(installmentDate.getUTCMonth() + index);

        expensesInput.push({
          type: "expense",
          name: `${name} (${index + 1}/${installmentCount})`,
          amount: installmentCents / 100,
          category,
          payment_type: effectivePaymentType,
          expense_date: installmentDate.toISOString().slice(0, 10),
        });
      }
    } else {
      expensesInput.push({
        type,
        name,
        amount: amountNumber,
        category,
        payment_type: effectivePaymentType,
        expense_date: date
      });
    }

    if (expensesInput.length > 1) {
      const createdExpenses = await addUserExpenses(userId, expensesInput);
      if (!createdExpenses) {
        return NextResponse.json({ error: "Erro ao adicionar despesas parceladas" }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        expenses: createdExpenses,
        createdCount: createdExpenses.length,
        installmentCount,
      });
    }

    const newExpense = await addUserExpense(userId, expensesInput[0]);

    if (!newExpense) {
      return NextResponse.json({ error: "Erro ao adicionar despesa" }, { status: 500 });
    }

    return NextResponse.json({ success: true, expense: newExpense });
  } catch (error) {
    console.error("Erro critico na API de expenses POST:", error);
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (auth instanceof NextResponse) return auth;
    const userId = auth.id;

    const { searchParams } = new URL(request.url);
    const expenseId = searchParams.get("expenseId");
    const month = Number(searchParams.get("month"));
    const year = Number(searchParams.get("year"));
    const transactionTypeParam = searchParams.get("transactionType");
    const transactionType =
      transactionTypeParam === "income" || transactionTypeParam === "all"
        ? transactionTypeParam
        : "expense";

    if (expenseId) {
      // scope=following: esta parcela e as próximas do mesmo parcelamento
      let ids = [expenseId];
      if (searchParams.get("scope") === "following") {
        const series = await getInstallmentSeries(userId, expenseId);
        if (series) ids = series.following.map((row) => row.id);
      }

      const deleted = await deleteUserExpensesByIds(userId, ids);
      if (!deleted || deleted.length === 0) {
        return NextResponse.json({ error: "Erro ao deletar despesa" }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        deletedCount: deleted.length,
        deleted: deleted.map((row) => ({
          type: row.type,
          name: row.name,
          amount: Number(row.amount),
          category: row.category,
          paymentType: row.payment_type,
          date: row.expense_date.toISOString().slice(0, 10),
        })),
      });
    }

    if (!Number.isInteger(month) || !Number.isInteger(year) || month < 1 || month > 12 || year < 2000 || year > 2100) {
      return NextResponse.json(
        { error: "Parametros obrigatorios para limpeza em lote: userId, month (1-12) e year" },
        { status: 400 }
      );
    }

    const deletedCount = await deleteUserExpensesByMonth(userId, month, year, transactionType);

    if (deletedCount === null) {
      return NextResponse.json({ error: "Erro ao limpar despesas do mes" }, { status: 500 });
    }

    return NextResponse.json({ success: true, deletedCount });
  } catch (error) {
    console.error("Erro critico na API de expenses DELETE:", error);
    console.error("Stack trace:", error instanceof Error ? error.stack : "N/A");

    return NextResponse.json(
      { error: "Erro interno do servidor" },
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const body = await request.json()
    const { expenseId, type, name, amount, category, paymentType, date } = body

    if (!expenseId || !type || !name || !amount || !category || !date) {
      return NextResponse.json({ error: "Todos os campos sao obrigatorios" }, { status: 400 })
    }

    if (type !== "income" && type !== "expense") {
      return NextResponse.json({ error: "Campo type deve ser 'income' ou 'expense'" }, { status: 400 })
    }

    if (type === "expense" && !isValidPaymentType(paymentType)) {
      return NextResponse.json({ error: "Forma de pagamento invalida (credit, debit, pix ou cash)" }, { status: 400 })
    }

    const amountNumber = Number(amount)
    if (!isValidAmount(amountNumber)) {
      return NextResponse.json({ error: "Valor invalido" }, { status: 400 })
    }
    if (!isValidText(name, NAME_MAX) || !isValidText(category, CATEGORY_MAX)) {
      return NextResponse.json({ error: "Descricao ou categoria invalida" }, { status: 400 })
    }
    if (!isValidISODate(date)) {
      return NextResponse.json({ error: "Data invalida" }, { status: 400 })
    }

    const updatedExpense = await updateUserExpense(expenseId, userId, {
      type,
      name,
      amount: amountNumber,
      category,
      payment_type: type === "income" ? null : paymentType,
      expense_date: date,
    })

    if (!updatedExpense) {
      return NextResponse.json({ error: "Nao foi possivel atualizar a transacao" }, { status: 404 })
    }

    return NextResponse.json({ success: true, expense: updatedExpense })
  } catch (error) {
    console.error("Erro critico na API de expenses PATCH:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
