import pytest
from unittest.mock import MagicMock, patch


# ── helpers ───────────────────────────────────────────────────────────────────

def _make_db_mock(fetchone=None, fetchall=None):
    """
    Retorna (mock_conn, mock_cur) prontos para uso com `with get_conn() as conn:`.
    mock_conn suporta context manager; mock_cur tem fetchone/fetchall configurados.
    """
    mock_cur = MagicMock()
    mock_cur.fetchone.return_value = fetchone
    mock_cur.fetchall.return_value = fetchall if fetchall is not None else []

    cur_ctx = MagicMock()
    cur_ctx.__enter__ = MagicMock(return_value=mock_cur)
    cur_ctx.__exit__ = MagicMock(return_value=False)

    mock_conn = MagicMock()
    mock_conn.__enter__ = MagicMock(return_value=mock_conn)
    mock_conn.__exit__ = MagicMock(return_value=False)
    mock_conn.cursor.return_value = cur_ctx

    return mock_conn, mock_cur


# ── buscar_vinculo ─────────────────────────────────────────────────────────────

class TestBuscarVinculo:
    def test_encontrado(self):
        from database import buscar_vinculo
        conn, cur = _make_db_mock(fetchone={"user_id": 42})
        with patch("database.get_conn", return_value=conn):
            assert buscar_vinculo(123456) == {"user_id": 42}

    def test_nao_encontrado(self):
        from database import buscar_vinculo
        conn, cur = _make_db_mock(fetchone=None)
        with patch("database.get_conn", return_value=conn):
            assert buscar_vinculo(999) is None

    def test_usa_telegram_id_correto(self):
        from database import buscar_vinculo
        conn, cur = _make_db_mock(fetchone=None)
        with patch("database.get_conn", return_value=conn):
            buscar_vinculo(777)
        sql, params = cur.execute.call_args[0]
        assert "telegram_bindings" in sql
        assert 777 in params


# ── validar_e_usar_codigo ──────────────────────────────────────────────────────

class TestValidarEUsarCodigo:
    def test_codigo_valido_retorna_user_id(self):
        from database import validar_e_usar_codigo
        row = {"user_id": 99, "used": False, "expires_at": None}
        conn, cur = _make_db_mock(fetchone=row)
        with patch("database.get_conn", return_value=conn):
            result = validar_e_usar_codigo("123456", 111111)
        assert result == 99

    def test_codigo_valido_executa_update_e_insert(self):
        from database import validar_e_usar_codigo
        row = {"user_id": 99, "used": False, "expires_at": None}
        conn, cur = _make_db_mock(fetchone=row)
        with patch("database.get_conn", return_value=conn):
            validar_e_usar_codigo("123456", 111111)
        assert cur.execute.call_count == 2

    def test_codigo_marca_como_usado(self):
        from database import validar_e_usar_codigo
        row = {"user_id": 99, "used": False, "expires_at": None}
        conn, cur = _make_db_mock(fetchone=row)
        with patch("database.get_conn", return_value=conn):
            validar_e_usar_codigo("123456", 111111)
        sqls = [call[0][0] for call in cur.execute.call_args_list]
        assert any("used = TRUE" in sql for sql in sqls)

    def test_codigo_cria_vinculo(self):
        from database import validar_e_usar_codigo
        row = {"user_id": 99, "used": False, "expires_at": None}
        conn, cur = _make_db_mock(fetchone=row)
        with patch("database.get_conn", return_value=conn):
            validar_e_usar_codigo("123456", 111111)
        sqls = [call[0][0] for call in cur.execute.call_args_list]
        assert any("telegram_bindings" in sql for sql in sqls)

    def test_codigo_nao_encontrado_retorna_none(self):
        from database import validar_e_usar_codigo
        conn, cur = _make_db_mock(fetchone=None)
        with patch("database.get_conn", return_value=conn):
            assert validar_e_usar_codigo("000000", 111111) is None

    def test_codigo_nao_encontrado_nao_executa_update(self):
        from database import validar_e_usar_codigo
        conn, cur = _make_db_mock(fetchone=None)
        with patch("database.get_conn", return_value=conn):
            validar_e_usar_codigo("000000", 111111)
        # Só o SELECT foi executado
        assert cur.execute.call_count == 1


# ── salvar_transacao ───────────────────────────────────────────────────────────

class TestSalvarTransacao:
    def test_sem_vinculo_levanta_excecao(self):
        from database import salvar_transacao
        with patch("database.buscar_vinculo", return_value=None):
            with pytest.raises(Exception, match="não vinculada"):
                salvar_transacao("food", "Almoço", 30.0, "2026-06-17", 123456)

    def test_salva_gasto_com_payment_type(self):
        from database import salvar_transacao
        conn, cur = _make_db_mock()
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                salvar_transacao("food", "Almoço", 30.0, "2026-06-17", 123456, "expense", "pix")
        sql, params = cur.execute.call_args[0]
        assert "INSERT INTO user_transactions" in sql
        assert "expense" in params
        assert "pix" in params

    def test_salva_receita_sem_payment_type(self):
        from database import salvar_transacao
        conn, cur = _make_db_mock()
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                salvar_transacao("salaryExtra", "Salário", 3000.0, "2026-06-17", 123456, "income", None)
        sql, params = cur.execute.call_args[0]
        assert "income" in params
        assert None in params  # payment_type None

    def test_descricao_e_capitalizada(self):
        from database import salvar_transacao
        conn, cur = _make_db_mock()
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                salvar_transacao("food", "almoço no restaurante", 30.0, "2026-06-17", 123456)
        params = cur.execute.call_args[0][1]
        assert "Almoço no restaurante" in params

    def test_commit_chamado(self):
        from database import salvar_transacao
        conn, cur = _make_db_mock()
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                salvar_transacao("food", "Almoço", 30.0, "2026-06-17", 123456)
        conn.commit.assert_called_once()


# ── buscar_transacoes_mes ──────────────────────────────────────────────────────

class TestBuscarTransacoesMes:
    def test_sem_vinculo_levanta_excecao(self):
        from database import buscar_transacoes_mes
        with patch("database.buscar_vinculo", return_value=None):
            with pytest.raises(Exception, match="não vinculada"):
                buscar_transacoes_mes(2026, 6, 123456)

    def test_retorna_lista_de_dicts(self):
        from database import buscar_transacoes_mes
        rows = [{"descricao": "Uber", "valor": 15.0, "categoria": "uber", "tipo": "gasto", "data": "2026-06-01"}]
        conn, cur = _make_db_mock(fetchall=rows)
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                result = buscar_transacoes_mes(2026, 6, 123456)
        assert len(result) == 1
        assert result[0]["descricao"] == "Uber"

    def test_lista_vazia(self):
        from database import buscar_transacoes_mes
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                result = buscar_transacoes_mes(2026, 6, 123456)
        assert result == []

    def test_dezembro_data_fim_e_janeiro_do_ano_seguinte(self):
        from database import buscar_transacoes_mes
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_transacoes_mes(2026, 12, 123456)
        params = cur.execute.call_args[0][1]
        assert "2027-01-01" in params

    def test_mes_normal_data_fim_e_mes_seguinte(self):
        from database import buscar_transacoes_mes
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_transacoes_mes(2026, 6, 123456)
        params = cur.execute.call_args[0][1]
        assert "2026-07-01" in params

    def test_usa_user_id_do_vinculo(self):
        from database import buscar_transacoes_mes
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 42}):
            with patch("database.get_conn", return_value=conn):
                buscar_transacoes_mes(2026, 6, 123456)
        params = cur.execute.call_args[0][1]
        assert 42 in params


# ── buscar_por_filtro ──────────────────────────────────────────────────────────

class TestBuscarPorFiltro:
    def test_sem_vinculo_levanta_excecao(self):
        from database import buscar_por_filtro
        with patch("database.buscar_vinculo", return_value=None):
            with pytest.raises(Exception, match="não vinculada"):
                buscar_por_filtro(123456, "categoria", "food")

    def test_filtro_categoria_com_datas(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_por_filtro(123456, "categoria", "food", "2026-06-01", "2026-06-30")
        sql = cur.execute.call_args[0][0]
        assert "category ILIKE" in sql
        assert "expense_date >= %s" in sql

    def test_filtro_categoria_sem_datas(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_por_filtro(123456, "categoria", "food")
        sql = cur.execute.call_args[0][0]
        assert "category ILIKE" in sql
        assert "expense_date >= %s" not in sql

    def test_filtro_descricao_com_datas(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_por_filtro(123456, "descricao", "uber", "2026-06-01", "2026-06-30")
        sql = cur.execute.call_args[0][0]
        assert "name ILIKE" in sql
        assert "expense_date >= %s" in sql

    def test_filtro_descricao_sem_datas(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_por_filtro(123456, "descricao", "uber")
        sql = cur.execute.call_args[0][0]
        assert "name ILIKE" in sql
        assert "expense_date >= %s" not in sql

    def test_filtro_data(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_por_filtro(123456, "data", "", "2026-06-17", "2026-06-17")
        sql = cur.execute.call_args[0][0]
        assert "expense_date >= %s" in sql

    def test_filtro_invalido_retorna_vazio(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                result = buscar_por_filtro(123456, "invalido", "x")
        assert result == []

    def test_filtro_data_sem_datas_retorna_vazio(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                result = buscar_por_filtro(123456, "data", "")
        assert result == []

    def test_retorna_lista_de_dicts(self):
        from database import buscar_por_filtro
        rows = [{"id": 1, "descricao": "Uber", "valor": 15.0, "categoria": "uber", "data": "2026-06-01"}]
        conn, cur = _make_db_mock(fetchall=rows)
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                result = buscar_por_filtro(123456, "descricao", "uber")
        assert result[0]["descricao"] == "Uber"

    def test_wildcard_no_filtro_valor(self):
        from database import buscar_por_filtro
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_por_filtro(123456, "descricao", "uber")
        params = cur.execute.call_args[0][1]
        assert "%uber%" in params


# ── buscar_para_deletar_editar ─────────────────────────────────────────────────

class TestBuscarParaDeletarEditar:
    def test_sem_vinculo_levanta_excecao(self):
        from database import buscar_para_deletar_editar
        with patch("database.buscar_vinculo", return_value=None):
            with pytest.raises(Exception, match="não vinculada"):
                buscar_para_deletar_editar(123456, "uber")

    def test_com_datas_inclui_filtro_de_data(self):
        from database import buscar_para_deletar_editar
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_para_deletar_editar(123456, "uber", "2026-06-17", "2026-06-17")
        sql = cur.execute.call_args[0][0]
        assert "expense_date >= %s" in sql

    def test_sem_datas_sem_filtro_de_data(self):
        from database import buscar_para_deletar_editar
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_para_deletar_editar(123456, "uber")
        sql = cur.execute.call_args[0][0]
        assert "expense_date >= %s" not in sql

    def test_limite_de_5_resultados(self):
        from database import buscar_para_deletar_editar
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_para_deletar_editar(123456, "uber", "2026-06-01", "2026-06-30")
        assert "LIMIT 5" in cur.execute.call_args[0][0]

    def test_limite_de_5_sem_datas(self):
        from database import buscar_para_deletar_editar
        conn, cur = _make_db_mock(fetchall=[])
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                buscar_para_deletar_editar(123456, "uber")
        assert "LIMIT 5" in cur.execute.call_args[0][0]

    def test_retorna_lista_de_dicts(self):
        from database import buscar_para_deletar_editar
        rows = [{"id": 7, "descricao": "Uber", "valor": 15.0, "categoria": "uber", "data": "2026-06-17"}]
        conn, cur = _make_db_mock(fetchall=rows)
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                result = buscar_para_deletar_editar(123456, "uber")
        assert result[0]["id"] == 7


# ── deletar_transacao ──────────────────────────────────────────────────────────

class TestDeletarTransacao:
    def test_sem_vinculo_levanta_excecao(self):
        from database import deletar_transacao
        with patch("database.buscar_vinculo", return_value=None):
            with pytest.raises(Exception, match="não vinculada"):
                deletar_transacao(1, 123456)

    def test_deleta_pelo_id_e_user_id(self):
        from database import deletar_transacao
        conn, cur = _make_db_mock()
        with patch("database.buscar_vinculo", return_value={"user_id": 5}):
            with patch("database.get_conn", return_value=conn):
                deletar_transacao(42, 123456)
        sql, params = cur.execute.call_args[0]
        assert "DELETE FROM user_transactions" in sql
        assert 42 in params
        assert 5 in params

    def test_commit_chamado(self):
        from database import deletar_transacao
        conn, cur = _make_db_mock()
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                deletar_transacao(1, 123456)
        conn.commit.assert_called_once()


# ── atualizar_transacao ────────────────────────────────────────────────────────

class TestAtualizarTransacao:
    def test_sem_vinculo_levanta_excecao(self):
        from database import atualizar_transacao
        with patch("database.buscar_vinculo", return_value=None):
            with pytest.raises(Exception, match="não vinculada"):
                atualizar_transacao(1, 123456, {"valor": 20.0})

    def test_atualiza_valor_mapeia_para_amount(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                atualizar_transacao(42, 123456, {"valor": 25.0})
        sql = cur.execute.call_args[0][0]
        assert "amount = %s" in sql

    def test_atualiza_categoria_mapeia_para_category(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                atualizar_transacao(42, 123456, {"categoria": "food"})
        sql = cur.execute.call_args[0][0]
        assert "category = %s" in sql

    def test_atualiza_descricao_mapeia_para_name(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                atualizar_transacao(42, 123456, {"descricao": "Novo nome"})
        sql = cur.execute.call_args[0][0]
        assert "name = %s" in sql

    def test_atualiza_data_mapeia_para_expense_date(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                atualizar_transacao(42, 123456, {"data": "2026-06-01"})
        sql = cur.execute.call_args[0][0]
        assert "expense_date = %s" in sql

    def test_multiplos_campos(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                atualizar_transacao(42, 123456, {"valor": 25.0, "categoria": "food"})
        sql = cur.execute.call_args[0][0]
        assert "amount = %s" in sql
        assert "category = %s" in sql

    def test_where_usa_id_e_user_id(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                atualizar_transacao(99, 123456, {"valor": 10.0})
        sql, params = cur.execute.call_args[0]
        assert "WHERE id = %s AND user_id = %s" in sql
        assert 99 in params
        assert 7 in params

    def test_commit_chamado(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                atualizar_transacao(1, 123456, {"valor": 10.0})
        conn.commit.assert_called_once()


class TestAtualizarTransacaoSeguranca:
    def _executar(self, campos, tipo="expense", fetchone=None):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone=fetchone if fetchone is not None else {"type": tipo})
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                resultado = atualizar_transacao(99, 123456, campos)
        return resultado, cur

    def test_user_id_injetado_pela_ia_e_descartado(self):
        resultado, cur = self._executar({"valor": 10.0, "user_id": "uuid-da-vitima"})
        sql, params = cur.execute.call_args[0]
        assert "user_id = %s" not in sql.split("WHERE")[0]
        assert "uuid-da-vitima" not in params
        assert resultado == {"valor": validacao_valor("10.00")}

    def test_so_chaves_desconhecidas_nao_executa_update(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                with pytest.raises(ValueError):
                    atualizar_transacao(99, 123456, {"user_id": "x", "id": "y", "type": "income"})
        assert all("UPDATE" not in call[0][0] for call in cur.execute.call_args_list)

    def test_campos_nao_dict_levanta_valueerror(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                with pytest.raises(ValueError):
                    atualizar_transacao(99, 123456, ["user_id"])

    def test_transacao_de_outro_usuario_nao_e_encontrada(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone=None)
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                with pytest.raises(ValueError, match="não encontrada"):
                    atualizar_transacao(99, 123456, {"valor": 5})

    def test_categoria_invalida_recusada(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                with pytest.raises(ValueError):
                    atualizar_transacao(99, 123456, {"categoria": "inventada"})

    def test_categoria_de_receita_em_despesa_recusada(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                with pytest.raises(ValueError):
                    atualizar_transacao(99, 123456, {"categoria": "salaryExtra"})

    def test_valor_negativo_recusado(self):
        from database import atualizar_transacao
        conn, cur = _make_db_mock(fetchone={"type": "expense"})
        with patch("database.buscar_vinculo", return_value={"user_id": 7}):
            with patch("database.get_conn", return_value=conn):
                with pytest.raises(ValueError):
                    atualizar_transacao(99, 123456, {"valor": -5})


def validacao_valor(texto):
    from decimal import Decimal
    return Decimal(texto)


class TestSalvarTransacaoValidacao:
    def _salvar(self, **kwargs):
        from database import salvar_transacao
        argumentos = dict(categoria="food", descricao="Almoço", valor=30.0, data="2026-06-17",
                          telegram_id=123456, transaction_type="expense", payment_type="pix")
        argumentos.update(kwargs)
        conn, cur = _make_db_mock()
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                salvar_transacao(**argumentos)
        return cur

    @pytest.mark.parametrize("campo,valor", [
        ("categoria", "categoria-inventada-xyz"),
        ("categoria", "salaryExtra"),
        ("valor", -999999.99),
        ("valor", 0),
        ("valor", 1e30),
        ("valor", float("nan")),
        ("valor", True),
        ("data", "2026-02-30"),
        ("data", "1900-01-01"),
        ("data", "ontem"),
        ("descricao", ""),
        ("descricao", "x" * 300),
        ("payment_type", "bitcoin"),
        ("transaction_type", "transfer"),
    ])
    def test_entrada_invalida_nao_grava(self, campo, valor):
        from database import salvar_transacao
        conn, cur = _make_db_mock()
        argumentos = dict(categoria="food", descricao="Almoço", valor=30.0, data="2026-06-17",
                          telegram_id=123456, transaction_type="expense", payment_type="pix")
        argumentos[campo] = valor
        with patch("database.buscar_vinculo", return_value={"user_id": 1}):
            with patch("database.get_conn", return_value=conn):
                with pytest.raises(ValueError):
                    salvar_transacao(**argumentos)
        cur.execute.assert_not_called()

    def test_receita_com_categoria_de_receita_grava(self):
        cur = self._salvar(categoria="salaryExtra", transaction_type="income", payment_type=None)
        assert cur.execute.call_count == 1

    def test_receita_ignora_payment_type(self):
        cur = self._salvar(categoria="salaryExtra", transaction_type="income", payment_type="pix")
        params = cur.execute.call_args[0][1]
        assert "pix" not in params

    def test_valor_em_texto_com_virgula(self):
        from decimal import Decimal
        cur = self._salvar(valor="32,50")
        assert Decimal("32.50") in cur.execute.call_args[0][1]


class TestValidarCodigoAtomico:
    def test_sql_exige_nao_usado_e_nao_expirado(self):
        from database import validar_e_usar_codigo
        conn, cur = _make_db_mock(fetchone={"user_id": 99})
        with patch("database.get_conn", return_value=conn):
            validar_e_usar_codigo("123456", 111111)
        sql = cur.execute.call_args_list[0][0][0]
        assert "used IS NOT TRUE" in sql
        assert "expires_at >" in sql
        assert "RETURNING user_id" in sql

    def test_codigo_usado_ou_expirado_nao_vincula(self):
        from database import validar_e_usar_codigo
        conn, cur = _make_db_mock(fetchone=None)
        with patch("database.get_conn", return_value=conn):
            assert validar_e_usar_codigo("123456", 111111) is None
        assert cur.execute.call_count == 1
