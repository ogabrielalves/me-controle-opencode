import pytest
from unittest.mock import MagicMock, AsyncMock, patch


# ── is_rate_limit_error ────────────────────────────────────────────────────────

class TestIsRateLimitError:
    def setup_method(self):
        from bot import is_rate_limit_error
        self.fn = is_rate_limit_error

    def test_codigo_429(self):
        assert self.fn("Error 429 Too Many Requests") is True

    def test_quota_minusculo(self):
        assert self.fn("quota exceeded") is True

    def test_quota_maiusculo(self):
        assert self.fn("QUOTA EXCEEDED") is True

    def test_resource_exhausted(self):
        assert self.fn("ResourceExhausted limit reached") is True

    def test_rate_limit_minusculo(self):
        assert self.fn("rate_limit_exceeded") is True

    def test_rate_limit_maiusculo(self):
        assert self.fn("RATE_LIMIT_EXCEEDED") is True

    def test_erro_comum_false(self):
        assert self.fn("Connection refused") is False

    def test_erro_vazio_false(self):
        assert self.fn("") is False

    def test_erro_banco_false(self):
        assert self.fn("psycopg2.OperationalError: could not connect") is False

    def test_erro_generico_ia_false(self):
        assert self.fn("model not found") is False


# ── formatar_lista_transacoes ─────────────────────────────────────────────────

class TestFormatarListaTransacoes:
    def setup_method(self):
        from bot import formatar_lista_transacoes
        self.fn = formatar_lista_transacoes

    def test_lista_vazia(self):
        assert self.fn([]) == ""

    def test_um_item(self):
        t = [{"descricao": "Uber", "valor": 15.0, "data": "2026-06-17"}]
        r = self.fn(t)
        assert "1." in r
        assert "Uber" in r
        assert "R$ 15,00" in r

    def test_dois_itens_numerados(self):
        t = [
            {"descricao": "Uber", "valor": 15.0, "data": "2026-06-17"},
            {"descricao": "Almoço", "valor": 32.0, "data": "2026-06-17"},
        ]
        r = self.fn(t)
        assert "1." in r
        assert "2." in r
        assert len(r.split("\n")) == 2

    def test_formato_por_linha(self):
        t = [{"descricao": "Mercado", "valor": 150.0, "data": "2026-06-10"}]
        r = self.fn(t)
        assert "Mercado" in r
        assert "R$ 150,00" in r
        assert "2026-06-10" in r


# ── _salvar_resultado ─────────────────────────────────────────────────────────

class TestSalvarResultado:
    def _run(self, resultado, sufixo_log=""):
        from bot import _salvar_resultado
        respostas, pendentes = [], []
        with patch("bot.salvar_transacao") as mock_save:
            _salvar_resultado(resultado, 123, "usuario", respostas, pendentes, sufixo_log)
        return respostas, pendentes, mock_save

    def _run_with_error(self, resultado):
        from bot import _salvar_resultado
        respostas, pendentes = [], []
        with patch("bot.salvar_transacao", side_effect=Exception("DB error")):
            _salvar_resultado(resultado, 123, "usuario", respostas, pendentes)
        return respostas, pendentes

    def test_receita_chama_salvar_com_income(self):
        resultado = {"tipo": "receita", "categoria": "salaryExtra", "descricao": "Salário", "valor": 3000.0, "data": "2026-06-17"}
        _, _, mock_save = self._run(resultado)
        mock_save.assert_called_once_with(
            categoria="salaryExtra", descricao="Salário", valor=3000.0,
            data="2026-06-17", telegram_id=123, transaction_type="income", payment_type=None
        )

    def test_receita_adiciona_emoji_correto(self):
        resultado = {"tipo": "receita", "categoria": "salaryExtra", "descricao": "Salário", "valor": 3000.0, "data": "2026-06-17"}
        respostas, _, _ = self._run(resultado)
        assert len(respostas) == 1
        assert "💰" in respostas[0]

    def test_gasto_com_payment_type_chama_salvar_com_expense(self):
        resultado = {"tipo": "gasto", "categoria": "uber", "descricao": "Uber", "valor": 15.0, "data": "2026-06-17", "payment_type": "pix"}
        _, _, mock_save = self._run(resultado)
        mock_save.assert_called_once_with(
            categoria="uber", descricao="Uber", valor=15.0,
            data="2026-06-17", telegram_id=123, transaction_type="expense", payment_type="pix"
        )

    def test_gasto_com_payment_type_adiciona_emoji_correto(self):
        resultado = {"tipo": "gasto", "categoria": "uber", "descricao": "Uber", "valor": 15.0, "data": "2026-06-17", "payment_type": "pix"}
        respostas, _, _ = self._run(resultado)
        assert "💸" in respostas[0]

    def test_gasto_com_payment_type_exibe_tipo_capitalizado(self):
        resultado = {"tipo": "gasto", "categoria": "uber", "descricao": "Uber", "valor": 15.0, "data": "2026-06-17", "payment_type": "credit"}
        respostas, _, _ = self._run(resultado)
        assert "Credit" in respostas[0]

    def test_gasto_sem_payment_type_fica_pendente(self):
        resultado = {"tipo": "gasto", "categoria": "uber", "descricao": "Uber", "valor": 15.0, "data": "2026-06-17", "payment_type": None}
        respostas, pendentes, mock_save = self._run(resultado)
        mock_save.assert_not_called()
        assert len(pendentes) == 1
        assert pendentes[0]["descricao"] == "Uber"
        assert len(respostas) == 0

    def test_excecao_receita_adiciona_mensagem_de_erro(self):
        resultado = {"tipo": "receita", "categoria": "salaryExtra", "descricao": "Salário", "valor": 3000.0, "data": "2026-06-17"}
        respostas, _ = self._run_with_error(resultado)
        assert len(respostas) == 1
        assert "❌" in respostas[0]
        assert "DB error" in respostas[0]

    def test_excecao_gasto_adiciona_mensagem_de_erro(self):
        resultado = {"tipo": "gasto", "categoria": "food", "descricao": "Almoço", "valor": 30.0, "data": "2026-06-17", "payment_type": "cash"}
        respostas, _ = self._run_with_error(resultado)
        assert "❌" in respostas[0]
        assert "Almoço" in respostas[0]

    def test_sufixo_log_via_comprovante_aparece_no_log(self):
        from bot import _salvar_resultado
        resultado = {"tipo": "receita", "categoria": "salaryExtra", "descricao": "Salário", "valor": 100.0, "data": "2026-06-17"}
        respostas, pendentes = [], []
        with patch("bot.salvar_transacao"):
            with patch("bot.logger") as mock_logger:
                _salvar_resultado(resultado, 123, "usuario", respostas, pendentes, sufixo_log=" via comprovante")
        log_msg = mock_logger.info.call_args[0][0]
        assert "via comprovante" in log_msg

    def test_multiplos_resultados_acumulam_respostas(self):
        from bot import _salvar_resultado
        respostas, pendentes = [], []
        for i in range(3):
            resultado = {"tipo": "receita", "categoria": "salaryExtra", "descricao": f"Item {i}", "valor": float(i), "data": "2026-06-17"}
            with patch("bot.salvar_transacao"):
                _salvar_resultado(resultado, 123, "usuario", respostas, pendentes)
        assert len(respostas) == 3


# ── _finalizar_registros ──────────────────────────────────────────────────────

def _make_update():
    update = MagicMock()
    update.message.reply_text = AsyncMock()
    return update


async def test_finalizar_sem_nada_nao_envia():
    from bot import _finalizar_registros
    update = _make_update()
    await _finalizar_registros(update, 123, [], [])
    update.message.reply_text.assert_not_called()


async def test_finalizar_um_salvo_envia_confirmacao():
    from bot import _finalizar_registros
    update = _make_update()
    await _finalizar_registros(update, 123, ["💸 *Uber* — R$ 15,00 (Pix)"], [])
    update.message.reply_text.assert_called_once()
    msg = update.message.reply_text.call_args[0][0]
    assert "✅" in msg
    assert "1 registro(s) salvos" in msg


async def test_finalizar_dois_salvos_cabecalho_correto():
    from bot import _finalizar_registros
    update = _make_update()
    respostas = ["💸 *A* — R$ 10,00 (Pix)", "💸 *B* — R$ 20,00 (Cash)"]
    await _finalizar_registros(update, 123, respostas, [])
    msg = update.message.reply_text.call_args[0][0]
    assert "2 registro(s) salvos" in msg


async def test_finalizar_is_comprovante_cabecalho_diferente():
    from bot import _finalizar_registros
    update = _make_update()
    await _finalizar_registros(update, 123, ["💸 *iFood* — R$ 45,00 (Pix)"], [], is_comprovante=True)
    msg = update.message.reply_text.call_args[0][0]
    assert "Comprovante registrado" in msg
    assert "registro(s) salvos" not in msg


async def test_finalizar_nao_entendido_envia_mensagem_de_erro():
    from bot import _finalizar_registros
    update = _make_update()
    await _finalizar_registros(update, 123, ["🤔 Não entendi sua mensagem."], [])
    update.message.reply_text.assert_called_once()
    msg = update.message.reply_text.call_args[0][0]
    assert "🤔" in msg


async def test_finalizar_salvo_e_nao_entendido_envia_dois_mensagens():
    from bot import _finalizar_registros
    update = _make_update()
    respostas = ["💸 *Uber* — R$ 15,00 (Pix)", "🤔 Não entendi."]
    await _finalizar_registros(update, 123, respostas, [])
    assert update.message.reply_text.call_count == 2


async def test_finalizar_pendentes_envia_teclado():
    from bot import _finalizar_registros, estados
    update = _make_update()
    pendentes = [{"descricao": "Uber", "valor": 15.0, "tipo": "gasto", "payment_type": None}]
    await _finalizar_registros(update, 200, [], pendentes)
    call_kwargs = update.message.reply_text.call_args[1]
    assert "reply_markup" in call_kwargs
    estados.pop(200, None)


async def test_finalizar_pendentes_salva_estado():
    from bot import _finalizar_registros, estados
    update = _make_update()
    pendentes = [{"descricao": "Mercado", "valor": 100.0, "tipo": "gasto", "payment_type": None}]
    respostas_ja_salvas = ["💸 *Uber* — R$ 15,00 (Pix)"]
    await _finalizar_registros(update, 201, respostas_ja_salvas, pendentes)
    assert estados[201]["acao"] == "aguardando_pagamento"
    assert estados[201]["transacoes_pendentes"] == pendentes
    assert estados[201]["transacoes_salvas"] == respostas_ja_salvas
    estados.pop(201, None)


async def test_finalizar_pendentes_com_respostas_nao_envia_confirmacao_prematura():
    from bot import _finalizar_registros, estados
    update = _make_update()
    respostas = ["💸 *Uber* — R$ 15,00 (Pix)"]
    pendentes = [{"descricao": "Mercado", "valor": 100.0, "tipo": "gasto", "payment_type": None}]
    await _finalizar_registros(update, 202, respostas, pendentes)
    # Só envia o teclado de pagamento (não o resumo de salvos)
    assert update.message.reply_text.call_count == 1
    msg = update.message.reply_text.call_args[0][0]
    assert "💳" in msg
    estados.pop(202, None)


async def test_finalizar_pendentes_mensagem_contem_descricao_e_valor():
    from bot import _finalizar_registros, estados
    update = _make_update()
    pendentes = [{"descricao": "iFood", "valor": 45.50, "tipo": "gasto", "payment_type": None}]
    await _finalizar_registros(update, 203, [], pendentes)
    msg = update.message.reply_text.call_args[0][0]
    assert "iFood" in msg
    assert "45,50" in msg
    estados.pop(203, None)


async def test_finalizar_so_nao_entendido_sem_salvos_nao_manda_confirmacao():
    from bot import _finalizar_registros
    update = _make_update()
    await _finalizar_registros(update, 123, ["🤔 Não entendi."], [])
    msg = update.message.reply_text.call_args[0][0]
    assert "✅" not in msg
