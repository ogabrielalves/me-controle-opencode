import psycopg2
import psycopg2.extras
from dotenv import load_dotenv
from datetime import date
import os
import logging

import validacao

load_dotenv()

logger = logging.getLogger(__name__)

DATABASE_URL = os.getenv("DATABASE_URL")


def get_conn():
    return psycopg2.connect(DATABASE_URL)


# ─── VÍNCULO TELEGRAM ────────────────────────────────────────────

def buscar_vinculo(telegram_id):
    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT user_id FROM telegram_bindings WHERE telegram_id = %s",
                (telegram_id,)
            )
            return cur.fetchone()


def validar_e_usar_codigo(code, telegram_id):
    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                UPDATE telegram_link_codes SET used = TRUE
                WHERE code = %s AND used IS NOT TRUE AND expires_at > (NOW() AT TIME ZONE 'UTC')
                RETURNING user_id
                """,
                (code,)
            )
            row = cur.fetchone()
            logger.info(f"Código de vinculação: {'aceito' if row else 'inválido, usado ou expirado'}")

            if not row:
                return None

            user_id = row["user_id"]

            # Cria ou atualiza vínculo
            cur.execute(
                """
                INSERT INTO telegram_bindings (telegram_id, user_id)
                VALUES (%s, %s)
                ON CONFLICT (telegram_id) DO UPDATE SET user_id = EXCLUDED.user_id
                """,
                (telegram_id, user_id)
            )

        conn.commit()
        return user_id

# ─── TRANSAÇÕES ──────────────────────────────────────────────────

def salvar_transacao(categoria, descricao, valor, data, telegram_id, transaction_type="expense", payment_type=None):
    vinculo = buscar_vinculo(telegram_id)
    if not vinculo:
        raise Exception("Conta não vinculada. Use /vincular para conectar sua conta.")

    user_id = vinculo["user_id"]

    v = validacao.validar_transacao(categoria, descricao, valor, data, transaction_type, payment_type)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO user_transactions (user_id, type, name, amount, category, payment_type, expense_date)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (user_id, v["tipo"], v["descricao"].capitalize(), v["valor"], v["categoria"], v["payment_type"], v["data"])
            )
        conn.commit()


def buscar_transacoes_mes(ano, mes, telegram_id):
    vinculo = buscar_vinculo(telegram_id)
    if not vinculo:
        raise Exception("Conta não vinculada. Use /vincular para conectar sua conta.")

    user_id = vinculo["user_id"]
    inicio = f"{ano}-{mes:02d}-01"
    fim = f"{ano + 1}-01-01" if mes == 12 else f"{ano}-{mes + 1:02d}-01"

    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                SELECT
                    name as descricao,
                    amount as valor,
                    category as categoria,
                    CASE WHEN type = 'income' THEN 'receita' ELSE 'gasto' END as tipo,
                    expense_date as data
                FROM user_transactions
                WHERE user_id = %s AND expense_date >= %s AND expense_date < %s
                ORDER BY expense_date DESC
                """,
                (user_id, inicio, fim)
            )
            rows = cur.fetchall()
            return [dict(r) for r in rows]


def buscar_por_filtro(telegram_id, filtro, valor_filtro, data_inicio=None, data_fim=None):
    vinculo = buscar_vinculo(telegram_id)
    if not vinculo:
        raise Exception("Conta não vinculada. Use /vincular para conectar sua conta.")

    user_id = vinculo["user_id"]

    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            if filtro == "categoria":
                if data_inicio and data_fim:
                    cur.execute(
                        """
                        SELECT id, name as descricao, amount as valor, category as categoria,
                               expense_date as data
                        FROM user_transactions
                        WHERE user_id = %s AND category ILIKE %s
                          AND expense_date >= %s AND expense_date <= %s
                        ORDER BY expense_date DESC
                        """,
                        (user_id, f"%{valor_filtro}%", data_inicio, data_fim)
                    )
                else:
                    cur.execute(
                        """
                        SELECT id, name as descricao, amount as valor, category as categoria,
                               expense_date as data
                        FROM user_transactions
                        WHERE user_id = %s AND category ILIKE %s
                        ORDER BY expense_date DESC
                        """,
                        (user_id, f"%{valor_filtro}%")
                    )

            elif filtro == "descricao":
                if data_inicio and data_fim:
                    cur.execute(
                        """
                        SELECT id, name as descricao, amount as valor, category as categoria,
                               expense_date as data
                        FROM user_transactions
                        WHERE user_id = %s AND name ILIKE %s
                          AND expense_date >= %s AND expense_date <= %s
                        ORDER BY expense_date DESC
                        """,
                        (user_id, f"%{valor_filtro}%", data_inicio, data_fim)
                    )
                else:
                    cur.execute(
                        """
                        SELECT id, name as descricao, amount as valor, category as categoria,
                               expense_date as data
                        FROM user_transactions
                        WHERE user_id = %s AND name ILIKE %s
                        ORDER BY expense_date DESC
                        """,
                        (user_id, f"%{valor_filtro}%")
                    )

            elif filtro == "data" and data_inicio and data_fim:
                cur.execute(
                    """
                    SELECT id, name as descricao, amount as valor, category as categoria,
                           expense_date as data
                    FROM user_transactions
                    WHERE user_id = %s AND expense_date >= %s AND expense_date <= %s
                    ORDER BY expense_date DESC
                    """,
                    (user_id, data_inicio, data_fim)
                )
            else:
                return []

            rows = cur.fetchall()
            return [dict(r) for r in rows]


def buscar_para_deletar_editar(telegram_id, descricao, data_inicio=None, data_fim=None):
    vinculo = buscar_vinculo(telegram_id)
    if not vinculo:
        raise Exception("Conta não vinculada. Use /vincular para conectar sua conta.")

    user_id = vinculo["user_id"]

    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            if data_inicio and data_fim:
                cur.execute(
                    """
                    SELECT id, name as descricao, amount as valor, category as categoria,
                           expense_date as data
                    FROM user_transactions
                    WHERE user_id = %s AND name ILIKE %s
                      AND expense_date >= %s AND expense_date <= %s
                    ORDER BY expense_date DESC
                    LIMIT 5
                    """,
                    (user_id, f"%{descricao}%", data_inicio, data_fim)
                )
            else:
                cur.execute(
                    """
                    SELECT id, name as descricao, amount as valor, category as categoria,
                           expense_date as data
                    FROM user_transactions
                    WHERE user_id = %s AND name ILIKE %s
                    ORDER BY expense_date DESC
                    LIMIT 5
                    """,
                    (user_id, f"%{descricao}%")
                )
            rows = cur.fetchall()
            return [dict(r) for r in rows]


def deletar_transacao(id, telegram_id):
    vinculo = buscar_vinculo(telegram_id)
    if not vinculo:
        raise Exception("Conta não vinculada.")

    user_id = vinculo["user_id"]

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM user_transactions WHERE id = %s AND user_id = %s",
                (id, user_id)
            )
        conn.commit()


def atualizar_transacao(id, telegram_id, campos):
    vinculo = buscar_vinculo(telegram_id)
    if not vinculo:
        raise Exception("Conta não vinculada.")

    user_id = vinculo["user_id"]

    with get_conn() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT type FROM user_transactions WHERE id = %s AND user_id = %s",
                (id, user_id)
            )
            atual = cur.fetchone()
            if not atual:
                raise ValueError("Transação não encontrada.")

            campos_db = validacao.filtrar_campos_edicao(campos, atual["type"])
            if not campos_db:
                raise ValueError("Nenhum campo válido para alterar.")

            sets = ", ".join(f"{coluna} = %s" for coluna in campos_db)
            cur.execute(
                f"UPDATE user_transactions SET {sets} WHERE id = %s AND user_id = %s",
                list(campos_db.values()) + [id, user_id]
            )
        conn.commit()

    reverso = {coluna: chave for chave, coluna in validacao.CAMPOS_EDITAVEIS.items()}
    return {reverso[coluna]: valor for coluna, valor in campos_db.items()}
