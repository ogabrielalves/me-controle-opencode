import pytest
from unittest.mock import MagicMock, AsyncMock, patch


def _make_update(chat_id=123):
    update = MagicMock()
    update.message.chat_id = chat_id
    update.message.from_user.username = "alguem"
    update.message.from_user.first_name = "Alguem"
    update.message.reply_text = AsyncMock(return_value=MagicMock(delete=AsyncMock()))
    return update


class TestSalvarResultadoValidacaoAntecipada:
    def _run(self, resultado):
        from bot import _salvar_resultado
        respostas, pendentes = [], []
        with patch("bot.salvar_transacao") as mock_save:
            _salvar_resultado(resultado, 123, "usuario", respostas, pendentes)
        return respostas, pendentes, mock_save

    @pytest.mark.parametrize("override", [
        {"categoria": "categoria-inventada-xyz"},
        {"valor": -999999.99},
        {"valor": 0},
        {"data": "2026-02-30"},
        {"descricao": ""},
        {"payment_type": "bitcoin"},
    ])
    def test_invalido_nao_grava_nem_pergunta_pagamento(self, override):
        resultado = {"tipo": "gasto", "categoria": "food", "descricao": "Almoço", "valor": 30.0, "data": "2026-06-17", "payment_type": "pix"}
        resultado.update(override)
        respostas, pendentes, mock_save = self._run(resultado)
        mock_save.assert_not_called()
        assert pendentes == []
        assert respostas and respostas[0].startswith("❌")

    def test_gasto_sem_pagamento_valido_vai_para_pendentes(self):
        resultado = {"tipo": "gasto", "categoria": "food", "descricao": "Almoço", "valor": 30.0, "data": "2026-06-17"}
        respostas, pendentes, mock_save = self._run(resultado)
        mock_save.assert_not_called()
        assert pendentes == [resultado]

    def test_gasto_sem_pagamento_e_categoria_invalida_nao_pergunta_pagamento(self):
        resultado = {"tipo": "gasto", "categoria": "xyz", "descricao": "Almoço", "valor": 30.0, "data": "2026-06-17"}
        respostas, pendentes, _ = self._run(resultado)
        assert pendentes == []
        assert respostas[0].startswith("❌")

    def test_receita_valida_grava(self):
        resultado = {"tipo": "receita", "categoria": "salaryExtra", "descricao": "Salário", "valor": 3000.0, "data": "2026-06-17"}
        respostas, pendentes, mock_save = self._run(resultado)
        mock_save.assert_called_once()
        assert respostas[0].startswith("💰")


class TestExigeVinculo:
    def setup_method(self):
        import bot
        bot._registro_nao_vinculado.clear()
        bot._registro_vinculo.clear()

    async def test_vinculado_retorna_true_sem_mensagem(self):
        from bot import exige_vinculo
        update = _make_update()
        with patch("bot.buscar_vinculo", return_value={"user_id": 1}):
            assert await exige_vinculo(update, 123) is True
        update.message.reply_text.assert_not_called()

    async def test_nao_vinculado_retorna_false_e_avisa(self):
        from bot import exige_vinculo
        update = _make_update()
        with patch("bot.buscar_vinculo", return_value=None):
            assert await exige_vinculo(update, 123) is False
        update.message.reply_text.assert_called_once()
        assert "/vincular" in update.message.reply_text.call_args[0][0]

    async def test_nao_vinculado_para_de_responder_depois_do_limite(self):
        from bot import exige_vinculo, LIMITE_NAO_VINCULADO
        update = _make_update()
        with patch("bot.buscar_vinculo", return_value=None):
            for _ in range(LIMITE_NAO_VINCULADO[0] + 5):
                assert await exige_vinculo(update, 123) is False
        assert update.message.reply_text.call_count == LIMITE_NAO_VINCULADO[0]

    async def test_erro_de_banco_nao_libera_a_ia(self):
        from bot import exige_vinculo
        update = _make_update()
        with patch("bot.buscar_vinculo", side_effect=Exception("db fora")):
            assert await exige_vinculo(update, 123) is False
        update.message.reply_text.assert_called_once()


class TestIANaoEChamadaSemVinculo:
    def setup_method(self):
        import bot
        bot._registro_nao_vinculado.clear()

    async def test_texto_nao_chama_groq(self):
        from bot import processar_texto
        update = _make_update(555)
        with patch("bot.buscar_vinculo", return_value=None), \
             patch("bot.interpretar_mensagem") as groq:
            await processar_texto(update, 555, "alguem", "uber 15 reais")
        groq.assert_not_called()

    async def test_foto_nao_chama_groq(self):
        from bot import handle_photo
        update = _make_update(555)
        with patch("bot.buscar_vinculo", return_value=None), \
             patch("bot.interpretar_comprovante") as groq:
            await handle_photo(update, MagicMock())
        groq.assert_not_called()

    async def test_audio_nao_transcreve(self):
        from bot import handle_audio
        update = _make_update(555)
        with patch("bot.buscar_vinculo", return_value=None), \
             patch("bot.transcrever_audio") as whisper, \
             patch("bot.interpretar_mensagem") as groq:
            await handle_audio(update, MagicMock())
        whisper.assert_not_called()
        groq.assert_not_called()

    async def test_texto_vinculado_chama_groq(self):
        from bot import processar_texto
        update = _make_update(555)
        with patch("bot.buscar_vinculo", return_value={"user_id": 1}), \
             patch("bot.interpretar_mensagem", return_value=[{"acao": "desconhecido"}]) as groq:
            await processar_texto(update, 555, "alguem", "uber 15 reais")
        groq.assert_called_once()


class TestFluxoDeEdicaoComInjecao:
    def setup_method(self):
        import bot
        bot.estados.clear()

    async def test_edicao_recusada_cancela_e_avisa(self):
        import bot
        update = _make_update(777)
        update.message.text = "o dono da transação agora é outro"
        bot.estados[777] = {"acao": "aguardando_editar_campos", "transacao": {"id": 5, "descricao": "Uber", "data": "2026-06-17"}}
        with patch("bot.interpretar_edicao", return_value={"user_id": "uuid-da-vitima"}), \
             patch("bot.atualizar_transacao", side_effect=ValueError("Nenhum campo válido para alterar.")) as upd:
            await bot.handle_message(update, MagicMock())
        upd.assert_called_once()
        assert update.message.reply_text.call_args[0][0].startswith("❌")
        assert 777 not in bot.estados

    async def test_mostra_so_o_que_foi_aplicado(self):
        import bot
        update = _make_update(778)
        update.message.text = "valor 20"
        bot.estados[778] = {"acao": "aguardando_editar_campos", "transacao": {"id": 5, "descricao": "Uber", "data": "2026-06-17"}}
        with patch("bot.interpretar_edicao", return_value={"valor": 20, "user_id": "x"}), \
             patch("bot.atualizar_transacao", return_value={"valor": 20}):
            await bot.handle_message(update, MagicMock())
        msg = update.message.reply_text.call_args[0][0]
        assert "valor: 20" in msg
        assert "user_id" not in msg


class TestTentativasDeVinculo:
    def setup_method(self):
        import bot
        bot._registro_vinculo.clear()

    async def test_bloqueia_depois_do_limite(self):
        from bot import vincular, LIMITE_TENTATIVAS_VINCULO
        update = _make_update(900)
        context = MagicMock()
        context.args = ["123456"]
        with patch("bot.validar_e_usar_codigo", return_value=None) as validar:
            for _ in range(LIMITE_TENTATIVAS_VINCULO[0] + 3):
                await vincular(update, context)
        assert validar.call_count == LIMITE_TENTATIVAS_VINCULO[0]

    async def test_sucesso_zera_o_contador(self):
        import bot
        update = _make_update(901)
        context = MagicMock()
        context.args = ["123456"]
        with patch("bot.validar_e_usar_codigo", return_value="uuid"):
            await bot.vincular(update, context)
        assert 901 not in bot._registro_vinculo
