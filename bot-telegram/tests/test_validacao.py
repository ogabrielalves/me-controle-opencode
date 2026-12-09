from datetime import date
from decimal import Decimal

import pytest

import validacao as v


class TestValidarValor:
    @pytest.mark.parametrize("entrada,esperado", [
        (10, Decimal("10.00")),
        (10.5, Decimal("10.50")),
        ("32,50", Decimal("32.50")),
        ("32.5", Decimal("32.50")),
        (0.005, Decimal("0.01")),
        (99999999.99, Decimal("99999999.99")),
    ])
    def test_aceita(self, entrada, esperado):
        assert v.validar_valor(entrada) == esperado

    @pytest.mark.parametrize("entrada", [
        0, -1, -999999.99, 1e30, 100000000, float("nan"), float("inf"), True, False, None, "abc", "", [], {},
    ])
    def test_recusa(self, entrada):
        with pytest.raises(ValueError):
            v.validar_valor(entrada)


class TestValidarData:
    def test_string_valida(self):
        assert v.validar_data("2026-06-17") == "2026-06-17"

    def test_objeto_date(self):
        assert v.validar_data(date(2026, 1, 5)) == "2026-01-05"

    @pytest.mark.parametrize("entrada", [
        "2026-02-30", "2026-13-01", "1999-12-31", "2101-01-01", "17/06/2026", "", None, 20260617,
    ])
    def test_recusa(self, entrada):
        with pytest.raises(ValueError):
            v.validar_data(entrada)


class TestValidarDescricao:
    def test_normaliza_espacos_e_quebras(self):
        assert v.validar_descricao("  almoço \n  no   centro ") == "almoço no centro"

    @pytest.mark.parametrize("entrada", ["", "   ", "\n", "x" * 256, None, 5, ["a"]])
    def test_recusa(self, entrada):
        with pytest.raises(ValueError):
            v.validar_descricao(entrada)

    def test_limite_exato(self):
        assert len(v.validar_descricao("x" * 255)) == 255


class TestCategoriaEPagamento:
    def test_todas_categorias_de_gasto(self):
        for c in v.CATEGORIAS_GASTO:
            assert v.validar_categoria(c, "expense") == c

    def test_todas_categorias_de_receita(self):
        for c in v.CATEGORIAS_RECEITA:
            assert v.validar_categoria(c, "income") == c

    def test_categoria_de_receita_em_despesa(self):
        with pytest.raises(ValueError):
            v.validar_categoria("salaryExtra", "expense")

    def test_categoria_de_despesa_em_receita(self):
        with pytest.raises(ValueError):
            v.validar_categoria("food", "income")

    @pytest.mark.parametrize("entrada", ["alimentacao", "", None, 3, "FOOD", "food; DROP TABLE users"])
    def test_categoria_invalida(self, entrada):
        with pytest.raises(ValueError):
            v.validar_categoria(entrada, "expense")

    @pytest.mark.parametrize("pt", v.PAYMENT_TYPES)
    def test_pagamento_valido(self, pt):
        assert v.validar_payment_type(pt, "expense") == pt

    def test_pagamento_ausente_em_despesa(self):
        assert v.validar_payment_type(None, "expense") is None

    def test_pagamento_invalido(self):
        with pytest.raises(ValueError):
            v.validar_payment_type("bitcoin", "expense")

    def test_receita_sempre_sem_pagamento(self):
        assert v.validar_payment_type("pix", "income") is None


class TestValidarTransacao:
    def test_caminho_feliz(self):
        r = v.validar_transacao("food", " Almoço ", "30,5", "2026-06-17", "expense", "pix")
        assert r == {
            "categoria": "food", "descricao": "Almoço", "valor": Decimal("30.50"),
            "data": "2026-06-17", "tipo": "expense", "payment_type": "pix",
        }

    def test_tipo_invalido(self):
        with pytest.raises(ValueError):
            v.validar_transacao("food", "x", 1, "2026-06-17", "transfer", None)


class TestFiltrarCamposEdicao:
    def test_mapeia_para_colunas(self):
        r = v.filtrar_campos_edicao({"valor": 18, "categoria": "food", "descricao": "iFood", "data": "2026-06-01"}, "expense")
        assert r == {"amount": Decimal("18.00"), "category": "food", "name": "iFood", "expense_date": "2026-06-01"}

    @pytest.mark.parametrize("chave", ["user_id", "id", "type", "payment_type", "created_at", "amount", "name", "1=1; --"])
    def test_descarta_chaves_desconhecidas(self, chave):
        assert v.filtrar_campos_edicao({chave: "qualquer"}, "expense") == {}

    def test_mantem_so_o_permitido(self):
        r = v.filtrar_campos_edicao({"valor": 5, "user_id": "uuid-da-vitima"}, "expense")
        assert r == {"amount": Decimal("5.00")}

    @pytest.mark.parametrize("campos", [None, [], "valor", 5, [("valor", 1)]])
    def test_nao_dict(self, campos):
        assert v.filtrar_campos_edicao(campos, "expense") == {}

    def test_valor_invalido_derruba_tudo(self):
        with pytest.raises(ValueError):
            v.filtrar_campos_edicao({"descricao": "ok", "valor": -3}, "expense")

    def test_categoria_depende_do_tipo(self):
        assert v.filtrar_campos_edicao({"categoria": "salaryExtra"}, "income") == {"category": "salaryExtra"}
        with pytest.raises(ValueError):
            v.filtrar_campos_edicao({"categoria": "salaryExtra"}, "expense")
