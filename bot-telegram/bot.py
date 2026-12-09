from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ApplicationBuilder, MessageHandler, CommandHandler, CallbackQueryHandler, filters, ContextTypes
from dotenv import load_dotenv
from datetime import date, datetime, timezone, timedelta
import os
import logging
import base64
import calendar
import json
import time

from groqIA import interpretar_mensagem, interpretar_comprovante, transcrever_audio, gerar_resumo, responder_consulta, interpretar_edicao, formatar_valor, client, MODEL
from database import (salvar_transacao, buscar_transacoes_mes, buscar_por_filtro,
                      buscar_para_deletar_editar, deletar_transacao, atualizar_transacao,
                      validar_e_usar_codigo, buscar_vinculo)
import validacao

load_dotenv()

TOKEN = os.getenv("TELEGRAM_TOKEN")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)
logging.getLogger("httpx").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)

estados = {}

LIMITE_NAO_VINCULADO = (5, 600)
LIMITE_TENTATIVAS_VINCULO = (5, 900)
_registro_nao_vinculado = {}
_registro_vinculo = {}


def _dentro_do_limite(registro, chat_id, limite):
    maximo, janela = limite
    agora = time.monotonic()
    if len(registro) > 5000:
        for chave in [c for c, ts in registro.items() if not ts or agora - ts[-1] >= janela]:
            del registro[chave]
    recentes = [t for t in registro.get(chat_id, []) if agora - t < janela]
    if len(recentes) >= maximo:
        registro[chat_id] = recentes
        return False
    recentes.append(agora)
    registro[chat_id] = recentes
    return True


async def exige_vinculo(update, chat_id):
    try:
        vinculo = buscar_vinculo(chat_id)
    except Exception as e:
        logger.error(f"Erro ao checar vínculo de {chat_id}: {str(e)}")
        await update.message.reply_text("❌ Não consegui verificar sua conta agora. Tente de novo em instantes.")
        return False
    if vinculo:
        return True
    if _dentro_do_limite(_registro_nao_vinculado, chat_id, LIMITE_NAO_VINCULADO):
        await update.message.reply_text(
            "🔗 Sua conta ainda não está vinculada.\n\n"
            "Gere um código no Me Controle e envie aqui: /vincular 123456"
        )
    return False


def is_rate_limit_error(erro: str) -> bool:
    erro_lower = erro.lower()
    return "429" in erro or "quota" in erro_lower or "resourceexhausted" in erro_lower or "rate_limit" in erro_lower


def formatar_lista_transacoes(transacoes):
    linhas = []
    for i, t in enumerate(transacoes, 1):
        linhas.append(f"{i}. {t['descricao']} — {formatar_valor(t['valor'])} — {t['data']}")
    return "\n".join(linhas)


def teclado_pagamento(prefixo):
    return InlineKeyboardMarkup([
        [
            InlineKeyboardButton("💳 Crédito", callback_data=f"{prefixo}|credit"),
            InlineKeyboardButton("🏦 Débito", callback_data=f"{prefixo}|debit"),
        ],
        [
            InlineKeyboardButton("📱 Pix", callback_data=f"{prefixo}|pix"),
            InlineKeyboardButton("💵 Dinheiro", callback_data=f"{prefixo}|cash"),
        ]
    ])


async def handle_pagamento_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()

    chat_id = query.message.chat_id
    data = query.data

    if not data.startswith("pgto|"):
        return

    _, idx_str, payment_type = data.split("|")
    idx = int(idx_str)

    if chat_id not in estados or estados[chat_id].get("acao") != "aguardando_pagamento":
        await query.edit_message_text("❌ Sessão expirada. Tente novamente.")
        return

    transacoes_pendentes = estados[chat_id]["transacoes_pendentes"]
    transacoes_salvas = estados[chat_id].get("transacoes_salvas", [])

    t = transacoes_pendentes[idx]
    t["payment_type"] = payment_type

    try:
        salvar_transacao(
            categoria=t["categoria"],
            descricao=t["descricao"],
            valor=t["valor"],
            data=t["data"],
            telegram_id=chat_id,
            transaction_type="expense",
            payment_type=payment_type
        )
        emoji = "💸" if t["tipo"] == "gasto" else "💰"
        transacoes_salvas.append(
            f"{emoji} *{t['descricao']}* — {formatar_valor(t['valor'])} ({payment_type.capitalize()})")
        logger.info(f"Salvo: {t['descricao']} | {formatar_valor(t['valor'])} | {payment_type}")
    except Exception as e:
        transacoes_salvas.append(f"❌ Erro ao salvar '{t['descricao']}': {str(e)}")

    # Verifica se tem mais pendentes sem payment_type
    proximos_pendentes = [
        (i, p) for i, p in enumerate(transacoes_pendentes)
        if i > idx and p.get("payment_type") is None
    ]

    if proximos_pendentes:
        prox_idx, prox = proximos_pendentes[0]
        estados[chat_id]["transacoes_salvas"] = transacoes_salvas
        await query.edit_message_text(
            f"💳 Qual o meio de pagamento para *{prox['descricao']}* — {formatar_valor(prox['valor'])}?",
            parse_mode="Markdown",
            reply_markup=teclado_pagamento(f"pgto|{prox_idx}")
        )
    else:
        del estados[chat_id]
        cabecalho = f"✅ *{len(transacoes_salvas)} registro(s) salvos:*\n\n"
        await query.edit_message_text(
            cabecalho + "\n".join(transacoes_salvas),
            parse_mode="Markdown"
        )


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    username = update.message.from_user.first_name
    logger.info(f"Novo usuário: @{username} (id: {update.message.chat_id})")
    await update.message.reply_text(
        f"Olá, {username}! Eu sou o Sexta-Feira, seu assistente financeiro! 💰\n\n"
        "Veja o que consigo fazer:\n\n"
        "📝 REGISTRAR\n"
        "• uber 15 reais\n"
        "• uber 15 no crédito\n"
        "• almoço 32, uber 18, mercado 150\n"
        "• recebi salário 3000\n\n"
        "🧾 COMPROVANTE\n"
        "• manda uma foto do comprovante\n"
        "• registro automático pelo valor e loja\n\n"
        "🎤 ÁUDIO\n"
        "• manda um áudio falando o gasto\n"
        "• transcrevo e registro automaticamente\n\n"
        "🔍 CONSULTAR\n"
        "• quanto gastei de uber\n"
        "• transações de hoje\n"
        "• gastos de alimentação\n\n"
        "📊 RESUMO\n"
        "• resumo do mês\n"
        "• resumo de fevereiro\n\n"
        "✏️ EDITAR\n"
        "• editar uber de hoje\n"
        "• deletar mercado de ontem\n\n"
        "🔗 VINCULAR\n"
        "• /vincular — conecta com o Me Controle\n\n"
        "É só mandar uma mensagem!"
    )


async def vincular(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = update.message.chat_id
    username = update.message.from_user.first_name
    args = context.args

    if not args:
        await update.message.reply_text(
            "🔗 Para vincular sua conta:\n\n"
            "1. Acesse o Me Controle na web\n"
            "2. Vá em Configurações → Telegram\n"
            "3. Clique em 'Gerar código'\n"
            "4. Envie aqui: /vincular 483920"
        )
        return

    code = args[0].strip()

    if not _dentro_do_limite(_registro_vinculo, chat_id, LIMITE_TENTATIVAS_VINCULO):
        await update.message.reply_text("⚠️ Muitas tentativas. Aguarde alguns minutos e tente de novo.")
        return

    if len(code) != 6 or not code.isdigit():
        await update.message.reply_text("❌ Código inválido. O código deve ter 6 dígitos.")
        return

    user_id = validar_e_usar_codigo(code, chat_id)

    if not user_id:
        await update.message.reply_text(
            "❌ Código inválido ou expirado.\n\n"
            "Gere um novo código no Me Controle e tente novamente."
        )
        return

    _registro_vinculo.pop(chat_id, None)
    logger.info(f"Conta vinculada via código: @{username} (id: {chat_id}) → user_id: {user_id}")
    await update.message.reply_text(
        f"✅ Conta vinculada com sucesso!\n\n"
        f"Bem-vindo, {username}! Agora seus gastos registrados aqui aparecem no Me Controle também.\n\n"
        f"Digite /start para ver o que consigo fazer."
    )


async def handle_periodo_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()

    chat_id = query.message.chat_id
    data = query.data

    if not data.startswith("periodo|"):
        return

    if chat_id not in estados or estados[chat_id].get("acao") != "aguardando_periodo_consulta":
        await query.edit_message_text("❌ Sessão expirada. Tente novamente.")
        return

    filtro = estados[chat_id]["filtro"]
    valor_filtro = estados[chat_id]["valor_filtro"]
    periodo = data.split("|")[1]

    hoje = datetime.now(timezone(timedelta(hours=-3))).date()

    if periodo == "mes_atual":
        data_inicio = hoje.replace(day=1).isoformat()
        ultimo_dia = calendar.monthrange(hoje.year, hoje.month)[1]
        data_fim = f"{hoje.year}-{hoje.month:02d}-{ultimo_dia}"
        del estados[chat_id]

        try:
            transacoes = buscar_por_filtro(chat_id, filtro, valor_filtro, data_inicio, data_fim)
            resposta = responder_consulta(transacoes, f"{valor_filtro} no mês atual")
            await query.edit_message_text(resposta)
        except Exception as e:
            await query.edit_message_text(f"❌ Erro na consulta: {str(e)}")

    elif periodo == "tudo":
        del estados[chat_id]
        try:
            transacoes = buscar_por_filtro(chat_id, filtro, valor_filtro)
            resposta = responder_consulta(transacoes, f"todo o histórico de {valor_filtro}")
            await query.edit_message_text(resposta)
        except Exception as e:
            await query.edit_message_text(f"❌ Erro na consulta: {str(e)}")

    elif periodo == "mes_especifico":
        estados[chat_id]["acao"] = "aguardando_mes_especifico"
        await query.edit_message_text(
            "📆 Qual mês? Me diz assim:\n\n"
            "• _março_\n"
            "• _fevereiro 2026_\n"
            "• _01/2026_",
            parse_mode="Markdown"
        )


def _salvar_resultado(resultado, chat_id, username, respostas, transacoes_pendentes, sufixo_log=""):
    payment_type = resultado.get("payment_type")

    tipo_db = "income" if resultado.get("tipo") == "receita" else "expense"
    try:
        validacao.validar_transacao(
            resultado.get("categoria"), resultado.get("descricao"), resultado.get("valor"),
            resultado.get("data"), tipo_db, payment_type if tipo_db == "expense" else None,
        )
    except ValueError as e:
        logger.warning(f"Registro recusado na validação de @{username}: {str(e)}")
        respostas.append(f"❌ Não registrei '{str(resultado.get('descricao', ''))[:40]}': {e}")
        return

    if resultado.get("tipo") == "receita":
        try:
            salvar_transacao(
                categoria=resultado["categoria"],
                descricao=resultado["descricao"],
                valor=resultado["valor"],
                data=resultado["data"],
                telegram_id=chat_id,
                transaction_type="income",
                payment_type=None
            )
            respostas.append(f"💰 *{resultado['descricao']}* — {formatar_valor(resultado['valor'])}")
            logger.info(f"Receita salva{sufixo_log}: {resultado['descricao']} | {formatar_valor(resultado['valor'])} | @{username}")
        except Exception as e:
            logger.error(f"Erro ao salvar receita de @{username}: {str(e)}")
            respostas.append(f"❌ Erro ao salvar '{resultado.get('descricao', '')}': {str(e)}")

    elif payment_type:
        try:
            salvar_transacao(
                categoria=resultado["categoria"],
                descricao=resultado["descricao"],
                valor=resultado["valor"],
                data=resultado["data"],
                telegram_id=chat_id,
                transaction_type="expense",
                payment_type=payment_type
            )
            respostas.append(f"💸 *{resultado['descricao']}* — {formatar_valor(resultado['valor'])} ({payment_type.capitalize()})")
            logger.info(f"Salvo{sufixo_log}: {resultado['descricao']} | {formatar_valor(resultado['valor'])} | {payment_type} | @{username}")
        except Exception as e:
            logger.error(f"Erro ao salvar transação de @{username}: {str(e)}")
            respostas.append(f"❌ Erro ao salvar '{resultado.get('descricao', '')}': {str(e)}")

    else:
        transacoes_pendentes.append(resultado)


async def _finalizar_registros(update, chat_id, respostas, transacoes_pendentes, is_comprovante=False):
    if respostas and not transacoes_pendentes:
        salvos = [r for r in respostas if not r.startswith("🤔")]
        nao_entendidos = [r for r in respostas if r.startswith("🤔")]

        if salvos:
            cabecalho = "✅ *Comprovante registrado:*\n\n" if is_comprovante else f"✅ *{len(salvos)} registro(s) salvos:*\n\n"
            await update.message.reply_text(cabecalho + "\n".join(salvos), parse_mode="Markdown")

        if nao_entendidos:
            await update.message.reply_text(nao_entendidos[0], parse_mode="Markdown")

    if transacoes_pendentes:
        estados[chat_id] = {
            "acao": "aguardando_pagamento",
            "transacoes_pendentes": transacoes_pendentes,
            "transacoes_salvas": respostas
        }
        primeira = transacoes_pendentes[0]
        await update.message.reply_text(
            f"💳 Qual o meio de pagamento para *{primeira['descricao']}* — {formatar_valor(primeira['valor'])}?",
            parse_mode="Markdown",
            reply_markup=teclado_pagamento(f"pgto|0")
        )


async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    texto = update.message.text
    chat_id = update.message.chat_id
    username = update.message.from_user.username or update.message.from_user.first_name
    logger.info(f"Request de @{username} (id: {chat_id}) | Mensagem: {texto}")

    # Aguardando escolha para deletar
    if chat_id in estados and estados[chat_id].get("acao") == "aguardando_deletar":
        if texto.strip().isdigit():
            idx = int(texto.strip()) - 1
            transacoes = estados[chat_id]["transacoes"]
            if 0 <= idx < len(transacoes):
                t = transacoes[idx]
                deletar_transacao(t["id"], chat_id)
                del estados[chat_id]
                logger.info(f"Deletado: {t['descricao']} | {formatar_valor(t['valor'])} | @{username}")
                await update.message.reply_text(
                    f"🗑️ Deletado!\n\n"
                    f"📝 {t['descricao']} — {formatar_valor(t['valor'])} — {t['data']}"
                )
            else:
                await update.message.reply_text("❌ Número inválido. Tente novamente.")
        else:
            del estados[chat_id]
            await update.message.reply_text("❌ Cancelado.")
        return

    # Aguardando escolha para editar
    if chat_id in estados and estados[chat_id].get("acao") == "aguardando_editar_escolha":
        if texto.strip().isdigit():
            idx = int(texto.strip()) - 1
            transacoes = estados[chat_id]["transacoes"]
            if 0 <= idx < len(transacoes):
                estados[chat_id] = {
                    "acao": "aguardando_editar_campos",
                    "transacao": transacoes[idx]
                }
                await update.message.reply_text(
                    "✏️ O que quer alterar? Me diz o novo valor, categoria ou descrição.\n\n"
                    "Exemplos:\n"
                    "• _valor 18 reais_\n"
                    "• _categoria alimentação_\n"
                    "• _valor 25 e categoria lazer_",
                    parse_mode="Markdown"
                )
            else:
                await update.message.reply_text("❌ Número inválido. Tente novamente.")
        else:
            del estados[chat_id]
            await update.message.reply_text("❌ Cancelado.")
        return

    # Aguardando campos para editar
    if chat_id in estados and estados[chat_id].get("acao") == "aguardando_editar_campos":
        t = estados[chat_id]["transacao"]
        campos = interpretar_edicao(texto)
        if campos:
            try:
                aplicados = atualizar_transacao(t["id"], chat_id, campos)
            except ValueError as e:
                del estados[chat_id]
                logger.warning(f"Edição recusada de @{username}: {str(e)}")
                await update.message.reply_text(f"❌ Não consegui alterar: {e}")
                return
            del estados[chat_id]
            campos_txt = ", ".join([f"{k}: {v}" for k, v in aplicados.items()])
            logger.info(f"Editado id {t['id']} | campos: {campos_txt} | @{username}")
            await update.message.reply_text(
                f"✅ Atualizado!\n\n"
                f"📝 {t['descricao']} — {t['data']}\n"
                f"🔄 Alterado: {campos_txt}"
            )
        else:
            del estados[chat_id]
            await update.message.reply_text("❌ Não entendi o que alterar. Operação cancelada.")
        return

        # Aguardando mês específico para consulta
    if chat_id in estados and estados[chat_id].get("acao") == "aguardando_mes_especifico":
        filtro = estados[chat_id]["filtro"]
        valor_filtro = estados[chat_id]["valor_filtro"]

        try:
            hoje = datetime.now(timezone(timedelta(hours=-3))).date()
            prompt = f"""O usuário quer filtrar por um mês específico e disse: "{texto}"
            A data de hoje é {hoje.isoformat()}. O ano atual é {hoje.year}.

            Se o usuário não informar o ano, use {hoje.year}.
            Retorne APENAS o JSON abaixo, sem explicações, sem markdown, sem texto extra:
            {{"mes": MM, "ano": YYYY}}

            Exemplos:
            - "fevereiro" → {{"mes": 2, "ano": {hoje.year}}}
            - "março 2025" → {{"mes": 3, "ano": 2025}}
            - "01/2026" → {{"mes": 1, "ano": 2026}}"""

            resp = client.chat.completions.create(
                model=MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1
            )
            texto_resp = resp.choices[0].message.content.strip()
            texto_resp = texto_resp.replace("```json", "").replace("```", "").strip()
            periodo = json.loads(texto_resp)
            mes = int(periodo["mes"])
            ano = int(periodo["ano"])
            data_inicio = f"{ano}-{mes:02d}-01"
            ultimo_dia = calendar.monthrange(ano, mes)[1]
            data_fim = f"{ano}-{mes:02d}-{ultimo_dia}"

            del estados[chat_id]
            transacoes = buscar_por_filtro(chat_id, filtro, valor_filtro, data_inicio, data_fim)
            resposta_txt = responder_consulta(transacoes, f"{valor_filtro} em {mes:02d}/{ano}")
            await update.message.reply_text(resposta_txt)
        except Exception as e:
            del estados[chat_id]
            await update.message.reply_text(f"❌ Erro ao interpretar o mês: {str(e)}")
        return

    await processar_texto(update, chat_id, username, texto)


async def processar_texto(update: Update, chat_id, username, texto):
    if not await exige_vinculo(update, chat_id):
        return
    msg_status = await update.message.reply_text("⏳ Processando...")
    try:
        await _processar_texto(update, chat_id, username, texto)
    finally:
        try:
            await msg_status.delete()
        except Exception:
            pass


async def _processar_texto(update: Update, chat_id, username, texto):
    try:
        resultados = interpretar_mensagem(texto)
    except Exception as e:
        erro = str(e)
        logger.error(f"Erro ao interpretar mensagem de @{username}: {erro}")
        if is_rate_limit_error(erro):
            await update.message.reply_text(
                "⚠️ Limite diário da IA atingido.\n"
                "O limite reseta à meia-noite (horário de Los Angeles).\n"
                "Tente novamente mais tarde!"
            )
        else:
            await update.message.reply_text(f"❌ Erro ao processar mensagem: {erro}")
        return

    respostas = []
    transacoes_pendentes = []

    for resultado in resultados:
        acao = resultado.get("acao")

        if acao == "registrar":
            _salvar_resultado(resultado, chat_id, username, respostas, transacoes_pendentes)

        elif acao == "resumo":
            try:
                mes = resultado.get("mes", date.today().month)
                ano = resultado.get("ano", date.today().year)
                logger.info(f"Resumo solicitado por @{username} | {mes:02d}/{ano}")
                transacoes = buscar_transacoes_mes(ano, mes, chat_id)
                resumo = gerar_resumo(transacoes, mes, ano)
                await update.message.reply_text(resumo)
            except Exception as e:
                erro = str(e)
                logger.error(f"Erro ao gerar resumo para @{username}: {erro}")
                if is_rate_limit_error(erro):
                    await update.message.reply_text("⚠️ Limite diário da IA atingido. Tente mais tarde!")
                else:
                    await update.message.reply_text(f"❌ Erro ao gerar resumo: {erro}")
            return


        elif acao == "consulta":

            try:

                filtro = resultado.get("filtro")
                valor_filtro = resultado.get("valor_filtro")
                data_inicio = resultado.get("data_inicio")
                data_fim = resultado.get("data_fim")

                # Se não veio data, pergunta pro usuário
                if not data_inicio or not data_fim:
                    estados[chat_id] = {
                        "acao": "aguardando_periodo_consulta",
                        "filtro": filtro,
                        "valor_filtro": valor_filtro
                    }

                    teclado = InlineKeyboardMarkup([
                        [
                            InlineKeyboardButton("📅 Mês atual", callback_data="periodo|mes_atual"),
                            InlineKeyboardButton("📆 Mês específico", callback_data="periodo|mes_especifico"),
                        ]
                    ])

                    await update.message.reply_text(
                        f"📊 Qual período para a consulta de *{valor_filtro}*?",
                        parse_mode="Markdown",
                        reply_markup=teclado
                    )
                    return

                logger.info(f"Consulta de @{username} | filtro: {filtro} | valor: {valor_filtro}")

                transacoes = buscar_por_filtro(chat_id, filtro, valor_filtro, data_inicio, data_fim)
                resposta_consulta = responder_consulta(transacoes, texto)
                await update.message.reply_text(resposta_consulta)

            except Exception as e:

                erro = str(e)
                logger.error(f"Erro na consulta de @{username}: {erro}")

                if is_rate_limit_error(erro):
                    await update.message.reply_text("⚠️ Limite diário da IA atingido. Tente mais tarde!")

                else:
                    await update.message.reply_text(f"❌ Erro na consulta: {erro}")

            return

        elif acao == "deletar":
            try:
                descricao = resultado.get("descricao", "")
                data_inicio = resultado.get("data_inicio")
                data_fim = resultado.get("data_fim")
                logger.info(f"Deletar solicitado por @{username} | descricao: {descricao}")
                transacoes = buscar_para_deletar_editar(chat_id, descricao, data_inicio, data_fim)
                if not transacoes:
                    await update.message.reply_text("❌ Nenhuma transação encontrada.")
                elif len(transacoes) == 1:
                    t = transacoes[0]
                    deletar_transacao(t["id"], chat_id)
                    logger.info(f"Deletado: {t['descricao']} | {formatar_valor(t['valor'])} | @{username}")
                    await update.message.reply_text(
                        f"🗑️ Deletado!\n\n"
                        f"📝 {t['descricao']} — {formatar_valor(t['valor'])} — {t['data']}"
                    )
                else:
                    estados[chat_id] = {"acao": "aguardando_deletar", "transacoes": transacoes}
                    lista = formatar_lista_transacoes(transacoes)
                    await update.message.reply_text(
                        f"Encontrei {len(transacoes)} transações:\n\n{lista}\n\nQual quer deletar? Responde com o número."
                    )
            except Exception as e:
                logger.error(f"Erro ao deletar para @{username}: {str(e)}")
                await update.message.reply_text(f"❌ Erro ao deletar: {str(e)}")
            return

        elif acao == "editar":
            try:
                descricao = resultado.get("descricao", "")
                data_inicio = resultado.get("data_inicio")
                data_fim = resultado.get("data_fim")
                logger.info(f"Editar solicitado por @{username} | descricao: {descricao}")
                transacoes = buscar_para_deletar_editar(chat_id, descricao, data_inicio, data_fim)
                if not transacoes:
                    await update.message.reply_text("❌ Nenhuma transação encontrada.")
                elif len(transacoes) == 1:
                    estados[chat_id] = {"acao": "aguardando_editar_campos", "transacao": transacoes[0]}
                    await update.message.reply_text(
                        f"✏️ Encontrei: {transacoes[0]['descricao']} — {formatar_valor(transacoes[0]['valor'])} — {transacoes[0]['data']}\n\n"
                        "O que quer alterar?\n\n"
                        "Exemplos:\n"
                        "• _valor 18 reais_\n"
                        "• _categoria alimentação_\n"
                        "• _valor 25 e categoria lazer_",
                        parse_mode="Markdown"
                    )
                else:
                    estados[chat_id] = {"acao": "aguardando_editar_escolha", "transacoes": transacoes}
                    lista = formatar_lista_transacoes(transacoes)
                    await update.message.reply_text(
                        f"Encontrei {len(transacoes)} transações:\n\n{lista}\n\nQual quer editar? Responde com o número."
                    )
            except Exception as e:
                logger.error(f"Erro ao editar para @{username}: {str(e)}")
                await update.message.reply_text(f"❌ Erro ao editar: {str(e)}")
            return

        else:
            logger.warning(f"Mensagem não entendida de @{username}: {texto}")
            respostas.append(
                "🤔 Não entendi sua mensagem.\n\n"
                "Tente algo como:\n"
                "• _uber 15 reais_\n"
                "• _uber 15 no crédito_\n"
                "• _almoco 32, uber 18, mercado 150_\n"
                "• _resumo do mês_\n"
                "• _deletar uber de hoje_\n"
                "• _editar mercado de ontem_"
            )

    await _finalizar_registros(update, chat_id, respostas, transacoes_pendentes)


async def handle_photo(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not await exige_vinculo(update, update.message.chat_id):
        return
    msg_status = await update.message.reply_text("⏳ Analisando comprovante...")
    try:
        await _handle_photo(update, context)
    finally:
        try:
            await msg_status.delete()
        except Exception:
            pass


async def _handle_photo(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = update.message.chat_id
    username = update.message.from_user.username or update.message.from_user.first_name
    logger.info(f"Comprovante recebido de @{username} (id: {chat_id})")

    try:
        foto = update.message.photo[-1]
        arquivo = await context.bot.get_file(foto.file_id)
        dados = await arquivo.download_as_bytearray()
        imagem_b64 = base64.b64encode(dados).decode("utf-8")
        resultados = interpretar_comprovante(imagem_b64)
    except Exception as e:
        logger.error(f"Erro ao processar comprovante de @{username}: {str(e)}")
        await update.message.reply_text(f"❌ Erro ao analisar comprovante: {str(e)}")
        return

    respostas = []
    transacoes_pendentes = []

    for resultado in resultados:
        if resultado.get("acao") == "registrar":
            _salvar_resultado(resultado, chat_id, username, respostas, transacoes_pendentes, sufixo_log=" via comprovante")
        else:
            logger.warning(f"Comprovante não reconhecido de @{username}")
            respostas.append(
                "🤔 Não consegui identificar as informações do comprovante.\n\n"
                "Tente uma foto mais nítida ou registre manualmente."
            )

    await _finalizar_registros(update, chat_id, respostas, transacoes_pendentes, is_comprovante=True)


async def handle_audio(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not await exige_vinculo(update, update.message.chat_id):
        return
    msg_status = await update.message.reply_text("🎤 Transcrevendo áudio...")
    try:
        await _handle_audio(update, context)
    finally:
        try:
            await msg_status.delete()
        except Exception:
            pass


async def _handle_audio(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = update.message.chat_id
    username = update.message.from_user.username or update.message.from_user.first_name
    logger.info(f"Áudio recebido de @{username} (id: {chat_id})")

    try:
        audio = update.message.voice or update.message.audio
        arquivo = await context.bot.get_file(audio.file_id)
        dados = await arquivo.download_as_bytearray()
        texto = transcrever_audio(bytes(dados))
    except Exception as e:
        erro = str(e)
        logger.error(f"Erro ao transcrever áudio de @{username}: {erro}")
        if is_rate_limit_error(erro):
            await update.message.reply_text("⚠️ Limite diário da IA atingido. Tente mais tarde!")
        else:
            await update.message.reply_text(f"❌ Erro ao transcrever áudio: {erro}")
        return

    if not texto:
        await update.message.reply_text(
            "🤔 Não consegui entender o áudio. Tente falar mais claro ou digite a mensagem."
        )
        return

    logger.info(f"Áudio transcrito de @{username}: {texto}")
    await update.message.reply_text(f"🎤 _\"{texto}\"_", parse_mode="Markdown")

    await processar_texto(update, chat_id, username, texto)


if __name__ == "__main__":
    app = ApplicationBuilder().token(TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("vincular", vincular))
    app.add_handler(CallbackQueryHandler(handle_pagamento_callback, pattern="^pgto\\|"))
    app.add_handler(CallbackQueryHandler(handle_periodo_callback, pattern="^periodo\\|"))
    app.add_handler(MessageHandler(filters.PHOTO, handle_photo))
    app.add_handler(MessageHandler(filters.VOICE | filters.AUDIO, handle_audio))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message))
    logger.info("[INFO] Bot iniciado...")
    logger.info("[INFO] Bot rodando com sucesso!")
    app.run_polling()
