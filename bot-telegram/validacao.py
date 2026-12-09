import math
import re
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

CATEGORIAS_GASTO = [
    "food", "transport", "uber", "gasoline", "health", "personalCare", "education",
    "entertainment", "shopping", "bills", "subscriptions", "travel", "home", "pets",
    "gifts", "charity", "work", "investments", "taxes", "other",
]
CATEGORIAS_RECEITA = [
    "salaryExtra", "freelance", "sales", "refund", "bonus",
    "investmentIncome", "giftIncome", "otherIncome",
]

PAYMENT_TYPES = ("credit", "debit", "pix", "cash")
TIPOS = ("expense", "income")
VALOR_MAX = Decimal("99999999.99")
DESCRICAO_MAX = 255
ANO_MIN, ANO_MAX = 2000, 2100
CAMPOS_EDITAVEIS = {
    "descricao": "name",
    "valor": "amount",
    "categoria": "category",
    "data": "expense_date",
}

_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def categorias_do_tipo(tipo):
    return CATEGORIAS_RECEITA if tipo == "income" else CATEGORIAS_GASTO


def validar_valor(valor):
    if isinstance(valor, bool) or valor is None:
        raise ValueError("Valor inválido.")
    if isinstance(valor, float) and not math.isfinite(valor):
        raise ValueError("Valor inválido.")
    try:
        numero = Decimal(str(valor).strip().replace(",", ".")) if isinstance(valor, str) else Decimal(str(valor))
    except (InvalidOperation, ValueError):
        raise ValueError("Valor inválido.")
    if not numero.is_finite():
        raise ValueError("Valor inválido.")
    if numero > VALOR_MAX:
        raise ValueError("Valor muito alto.")
    numero = numero.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if numero <= 0:
        raise ValueError("O valor precisa ser maior que zero.")
    return numero


def validar_descricao(descricao):
    if not isinstance(descricao, str):
        raise ValueError("Descrição inválida.")
    texto = " ".join(descricao.split())
    if not texto:
        raise ValueError("Descrição vazia.")
    if len(texto) > DESCRICAO_MAX:
        raise ValueError("Descrição muito longa.")
    return texto


def validar_data(data):
    if isinstance(data, date):
        texto = data.isoformat()
    elif isinstance(data, str) and _ISO.match(data.strip()):
        texto = data.strip()
    else:
        raise ValueError("Data inválida.")
    try:
        d = date.fromisoformat(texto)
    except ValueError:
        raise ValueError("Data inválida.")
    if not ANO_MIN <= d.year <= ANO_MAX:
        raise ValueError("Data fora do intervalo permitido.")
    return d.isoformat()


def validar_categoria(categoria, tipo):
    if not isinstance(categoria, str) or categoria not in categorias_do_tipo(tipo):
        raise ValueError("Categoria inválida.")
    return categoria


def validar_payment_type(payment_type, tipo):
    if tipo == "income":
        return None
    if payment_type is None:
        return None
    if payment_type not in PAYMENT_TYPES:
        raise ValueError("Forma de pagamento inválida.")
    return payment_type


def validar_transacao(categoria, descricao, valor, data, tipo="expense", payment_type=None):
    if tipo not in TIPOS:
        raise ValueError("Tipo inválido.")
    return {
        "categoria": validar_categoria(categoria, tipo),
        "descricao": validar_descricao(descricao),
        "valor": validar_valor(valor),
        "data": validar_data(data),
        "tipo": tipo,
        "payment_type": validar_payment_type(payment_type, tipo),
    }


def filtrar_campos_edicao(campos, tipo):
    if not isinstance(campos, dict):
        return {}

    validadores = {
        "descricao": validar_descricao,
        "valor": validar_valor,
        "categoria": lambda v: validar_categoria(v, tipo),
        "data": validar_data,
    }
    resultado = {}
    for chave, valor in campos.items():
        if chave in CAMPOS_EDITAVEIS:
            resultado[CAMPOS_EDITAVEIS[chave]] = validadores[chave](valor)
    return resultado
