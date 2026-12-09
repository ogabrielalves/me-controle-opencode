import pytest
from unittest.mock import MagicMock, patch
from datetime import date


# ── helpers ───────────────────────────────────────────────────────────────────

def _groq_response(content):
    mock = MagicMock()
    mock.choices[0].message.content = content
    return mock


# ── formatar_valor ────────────────────────────────────────────────────────────

class TestFormatarValor:
    def test_inteiro(self):
        from groqIA import formatar_valor
        assert formatar_valor(15) == "R$ 15,00"

    def test_decimal(self):
        from groqIA import formatar_valor
        assert formatar_valor(15.5) == "R$ 15,50"

    def test_milhar(self):
        from groqIA import formatar_valor
        assert formatar_valor(1500.50) == "R$ 1.500,50"

    def test_zero(self):
        from groqIA import formatar_valor
        assert formatar_valor(0) == "R$ 0,00"

    def test_string_numerica(self):
        from groqIA import formatar_valor
        assert formatar_valor("25.50") == "R$ 25,50"

    def test_valor_grande(self):
        from groqIA import formatar_valor
        assert formatar_valor(10000.99) == "R$ 10.000,99"


# ── gerar_resumo ──────────────────────────────────────────────────────────────

_GASTO = {"descricao": "Uber", "valor": 20.0, "categoria": "uber", "tipo": "gasto", "data": "2026-06-01"}
_RECEITA = {"descricao": "Salário", "valor": 3000.0, "categoria": "salaryExtra", "tipo": "receita", "data": "2026-06-05"}


class TestGerarResumo:
    def test_sem_transacoes(self):
        from groqIA import gerar_resumo
        r = gerar_resumo([], 6, 2026)
        assert "Nenhuma transação encontrada" in r
        assert "Junho" in r
        assert "2026" in r

    def test_apenas_gastos(self):
        from groqIA import gerar_resumo
        r = gerar_resumo([_GASTO], 6, 2026)
        assert "R$ 20,00" in r

    def test_apenas_receitas(self):
        from groqIA import gerar_resumo
        r = gerar_resumo([_RECEITA], 6, 2026)
        assert "R$ 3.000,00" in r

    def test_saldo_positivo(self):
        from groqIA import gerar_resumo
        r = gerar_resumo([_GASTO, _RECEITA], 6, 2026)
        assert "🟢" in r
        assert "azul" in r.lower()

    def test_saldo_negativo(self):
        from groqIA import gerar_resumo
        gastos = [{"descricao": "X", "valor": 5000.0, "categoria": "other", "tipo": "gasto", "data": "2026-06-01"}]
        receitas = [{"descricao": "Y", "valor": 1000.0, "categoria": "otherIncome", "tipo": "receita", "data": "2026-06-05"}]
        r = gerar_resumo(gastos + receitas, 6, 2026)
        assert "🔴" in r
        assert "vermelho" in r.lower()

    def test_multiplas_categorias_ordenadas_por_valor(self):
        from groqIA import gerar_resumo
        transacoes = [
            {"descricao": "Almoço", "valor": 100.0, "categoria": "food", "tipo": "gasto", "data": "2026-06-01"},
            {"descricao": "Uber", "valor": 20.0, "categoria": "uber", "tipo": "gasto", "data": "2026-06-02"},
        ]
        r = gerar_resumo(transacoes, 6, 2026)
        assert r.find("Alimentação") < r.find("Uber / 99")

    def test_maior_gasto_exibido(self):
        from groqIA import gerar_resumo
        transacoes = [
            {"descricao": "Aluguel", "valor": 1500.0, "categoria": "home", "tipo": "gasto", "data": "2026-06-01"},
            {"descricao": "Uber", "valor": 20.0, "categoria": "uber", "tipo": "gasto", "data": "2026-06-02"},
        ]
        r = gerar_resumo(transacoes, 6, 2026)
        assert "Aluguel" in r

    def test_nome_mes_em_portugues(self):
        from groqIA import gerar_resumo
        assert "JANEIRO" in gerar_resumo([_GASTO], 1, 2026)
        assert "DEZEMBRO" in gerar_resumo([_GASTO], 12, 2026)

    def test_categoria_desconhecida_usa_capitalize(self):
        from groqIA import gerar_resumo
        transacoes = [{"descricao": "X", "valor": 50.0, "categoria": "xyzdesconhecida", "tipo": "gasto", "data": "2026-06-01"}]
        r = gerar_resumo(transacoes, 6, 2026)
        assert "Xyzdesconhecida" in r

    def test_barra_progresso_presente(self):
        from groqIA import gerar_resumo
        r = gerar_resumo([_GASTO], 6, 2026)
        assert "█" in r

    def test_total_gastos_e_receitas_corretos(self):
        from groqIA import gerar_resumo
        transacoes = [_GASTO, _RECEITA]
        r = gerar_resumo(transacoes, 6, 2026)
        assert "R$ 20,00" in r
        assert "R$ 3.000,00" in r


# ── responder_consulta ────────────────────────────────────────────────────────

class TestResponderConsulta:
    def test_sem_transacoes(self):
        from groqIA import responder_consulta
        r = responder_consulta([], "uber")
        assert "Nenhuma transação encontrada" in r

    def test_lista_curta(self):
        from groqIA import responder_consulta
        t = [{"descricao": "Uber", "valor": 15.0, "data": "2026-06-01"}]
        r = responder_consulta(t, "uber")
        assert "Uber" in r
        assert "R$ 15,00" in r
        assert "1 transações" in r

    def test_data_como_string(self):
        from groqIA import responder_consulta
        t = [{"descricao": "Uber", "valor": 15.0, "data": "2026-06-15"}]
        r = responder_consulta(t, "uber")
        assert "15/06/2026" in r

    def test_data_como_objeto_date(self):
        from groqIA import responder_consulta
        t = [{"descricao": "Uber", "valor": 15.0, "data": date(2026, 6, 15)}]
        r = responder_consulta(t, "uber")
        assert "15/06/2026" in r

    def test_mais_de_15_truncado(self):
        from groqIA import responder_consulta
        t = [{"descricao": f"Item {i}", "valor": float(i), "data": "2026-06-01"} for i in range(20)]
        r = responder_consulta(t, "todos")
        assert "...e mais 5 transações" in r

    def test_exatamente_15_sem_truncar(self):
        from groqIA import responder_consulta
        t = [{"descricao": f"Item {i}", "valor": float(i), "data": "2026-06-01"} for i in range(15)]
        r = responder_consulta(t, "todos")
        assert "e mais" not in r

    def test_total_somado_corretamente(self):
        from groqIA import responder_consulta
        t = [
            {"descricao": "A", "valor": 10.0, "data": "2026-06-01"},
            {"descricao": "B", "valor": 20.0, "data": "2026-06-02"},
        ]
        r = responder_consulta(t, "gastos")
        assert "R$ 30,00" in r

    def test_pergunta_capitalizada_no_cabecalho(self):
        from groqIA import responder_consulta
        t = [{"descricao": "Uber", "valor": 10.0, "data": "2026-06-01"}]
        r = responder_consulta(t, "uber de hoje")
        assert r.startswith("🔍 Uber de hoje")

    def test_itens_numerados(self):
        from groqIA import responder_consulta
        t = [
            {"descricao": "A", "valor": 5.0, "data": "2026-06-01"},
            {"descricao": "B", "valor": 10.0, "data": "2026-06-02"},
        ]
        r = responder_consulta(t, "teste")
        assert "1." in r
        assert "2." in r


# ── interpretar_mensagem ──────────────────────────────────────────────────────

class TestInterpretarMensagem:
    def test_registrar_gasto(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"registrar","tipo":"gasto","categoria":"uber","descricao":"Uber","valor":15.0,"data":"2026-06-17","payment_type":null}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("uber 15")
        assert result[0]["acao"] == "registrar"
        assert result[0]["tipo"] == "gasto"
        assert result[0]["valor"] == 15.0

    def test_registrar_com_payment_type(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"registrar","tipo":"gasto","categoria":"uber","descricao":"Uber","valor":15.0,"data":"2026-06-17","payment_type":"pix"}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("uber 15 no pix")
        assert result[0]["payment_type"] == "pix"

    def test_registrar_receita(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"registrar","tipo":"receita","categoria":"salaryExtra","descricao":"Salário","valor":3000.0,"data":"2026-06-17","payment_type":null}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("recebi salário 3000")
        assert result[0]["tipo"] == "receita"

    def test_multiplos_registros(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"registrar","tipo":"gasto","categoria":"food","descricao":"Almoço","valor":32.0,"data":"2026-06-17","payment_type":null},{"acao":"registrar","tipo":"gasto","categoria":"uber","descricao":"Uber","valor":18.0,"data":"2026-06-17","payment_type":null}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("almoco 32, uber 18")
        assert len(result) == 2

    def test_resumo(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"resumo","mes":6,"ano":2026}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("resumo do mês")
        assert result[0]["acao"] == "resumo"
        assert result[0]["mes"] == 6
        assert result[0]["ano"] == 2026

    def test_consulta(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"consulta","filtro":"descricao","valor_filtro":"uber","data_inicio":null,"data_fim":null}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("quanto gastei de uber")
        assert result[0]["acao"] == "consulta"
        assert result[0]["filtro"] == "descricao"
        assert result[0]["valor_filtro"] == "uber"

    def test_consulta_por_categoria(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"consulta","filtro":"categoria","valor_filtro":"food","data_inicio":"2026-06-01","data_fim":"2026-06-30"}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("gastos de alimentação em junho")
        assert result[0]["filtro"] == "categoria"

    def test_deletar(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"deletar","descricao":"uber","data_inicio":"2026-06-17","data_fim":"2026-06-17"}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("deletar uber de hoje")
        assert result[0]["acao"] == "deletar"
        assert result[0]["descricao"] == "uber"

    def test_editar(self):
        from groqIA import interpretar_mensagem
        content = '[{"acao":"editar","descricao":"uber","data_inicio":"2026-06-17","data_fim":"2026-06-17"}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_mensagem("editar uber de hoje")
        assert result[0]["acao"] == "editar"

    def test_json_invalido_retorna_desconhecido(self):
        from groqIA import interpretar_mensagem
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response("isso não é json")
            result = interpretar_mensagem("mensagem estranha")
        assert result == [{"acao": "desconhecido"}]

    def test_desconhecido_explícito(self):
        from groqIA import interpretar_mensagem
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('[{"acao":"desconhecido"}]')
            result = interpretar_mensagem("xkjhsdkjhsd")
        assert result[0]["acao"] == "desconhecido"


# ── interpretar_edicao ────────────────────────────────────────────────────────

class TestInterpretarEdicao:
    def test_apenas_valor(self):
        from groqIA import interpretar_edicao
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('{"valor": 18.0}')
            result = interpretar_edicao("valor 18 reais")
        assert result == {"valor": 18.0}

    def test_apenas_categoria(self):
        from groqIA import interpretar_edicao
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('{"categoria": "alimentacao"}')
            result = interpretar_edicao("categoria alimentacao")
        assert result["categoria"] == "alimentacao"

    def test_apenas_descricao(self):
        from groqIA import interpretar_edicao
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('{"descricao": "iFood"}')
            result = interpretar_edicao("descrição ifood")
        assert result["descricao"] == "iFood"

    def test_multiplos_campos(self):
        from groqIA import interpretar_edicao
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('{"valor": 25.0, "categoria": "lazer"}')
            result = interpretar_edicao("valor 25 e categoria lazer")
        assert result["valor"] == 25.0
        assert result["categoria"] == "lazer"

    def test_json_invalido_retorna_vazio(self):
        from groqIA import interpretar_edicao
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response("não é json")
            result = interpretar_edicao("qualquer coisa")
        assert result == {}


# ── interpretar_comprovante ───────────────────────────────────────────────────

class TestInterpretarComprovante:
    def test_comprovante_com_pix(self):
        from groqIA import interpretar_comprovante
        content = '[{"acao":"registrar","tipo":"gasto","categoria":"food","descricao":"iFood","valor":45.0,"data":"2026-06-17","payment_type":"pix"}]'
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response(content)
            result = interpretar_comprovante("base64string")
        assert result[0]["acao"] == "registrar"
        assert result[0]["payment_type"] == "pix"
        assert result[0]["valor"] == 45.0

    def test_comprovante_desconhecido(self):
        from groqIA import interpretar_comprovante
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('[{"acao":"desconhecido"}]')
            result = interpretar_comprovante("base64string")
        assert result[0]["acao"] == "desconhecido"

    def test_json_invalido_retorna_desconhecido(self):
        from groqIA import interpretar_comprovante
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response("erro de parsing")
            result = interpretar_comprovante("base64string")
        assert result == [{"acao": "desconhecido"}]

    def test_usa_model_vision(self):
        from groqIA import interpretar_comprovante, MODEL_VISION
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('[{"acao":"desconhecido"}]')
            interpretar_comprovante("base64string")
        call_kwargs = m.chat.completions.create.call_args
        assert call_kwargs[1]["model"] == MODEL_VISION or call_kwargs[0][0] == MODEL_VISION or \
               m.chat.completions.create.call_args.kwargs.get("model") == MODEL_VISION or \
               m.chat.completions.create.call_args.args[0] if m.chat.completions.create.call_args.args else \
               m.chat.completions.create.call_args.kwargs["model"] == MODEL_VISION

    def test_imagem_enviada_como_base64(self):
        from groqIA import interpretar_comprovante
        with patch("groqIA.client") as m:
            m.chat.completions.create.return_value = _groq_response('[{"acao":"desconhecido"}]')
            interpretar_comprovante("meu_base64")
        messages = m.chat.completions.create.call_args.kwargs["messages"]
        content = messages[0]["content"]
        image_part = next(p for p in content if p.get("type") == "image_url")
        assert "meu_base64" in image_part["image_url"]["url"]
