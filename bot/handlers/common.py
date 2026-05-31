import re

from aiogram import F, Router
from aiogram.filters import Command, CommandStart
from aiogram.types import Message

from api_client import ApiError, SiteApi, SiteUnavailableError
from keyboards import (
    BTN_HELP,
    BTN_LESSONS,
    BTN_LINK,
    BTN_SEARCH,
    BTN_UNLINK,
    MENU_BUTTONS,
    main_keyboard,
)
from messages import BRAND_PHOTO_URL, link_help_text, unlinked_text, welcome_text
from services.account import unlink_user
from state import awaiting_link_token, awaiting_search
from storage import get_token, set_token

router = Router()
KB = main_keyboard()


async def send_branded(message: Message, text: str, **kwargs) -> None:
    kwargs.setdefault("parse_mode", "HTML")
    kwargs.setdefault("reply_markup", KB)
    try:
        await message.answer_photo(BRAND_PHOTO_URL, caption=text, **kwargs)
    except Exception:
        await message.answer(text, **kwargs)


@router.message(CommandStart())
async def cmd_start(message: Message):
    awaiting_search.discard(message.chat.id)
    awaiting_link_token.discard(message.chat.id)
    await send_branded(message, welcome_text())


@router.message(Command("help"))
async def cmd_help(message: Message):
    await cmd_start(message)


@router.message(Command("link"))
async def cmd_link(message: Message, api: SiteApi):
    parts = (message.text or "").split(maxsplit=1)
    if len(parts) < 2:
        awaiting_link_token.add(message.chat.id)
        await message.answer(link_help_text(), parse_mode="HTML", reply_markup=KB)
        return
    await _do_link(message, api, parts[1].strip())


async def _do_link(message: Message, api: SiteApi, raw_token: str) -> None:
    token = raw_token.strip().strip('"').strip("'")
    chat_id = message.chat.id
    awaiting_link_token.discard(chat_id)

    try:
        user = await api.me(token)
        try:
            await api.unlink_chat(chat_id)
        except Exception:
            pass
        await api.link_telegram(token, chat_id)
        set_token(chat_id, token)
        name = user.get("user", {}).get("name") or user.get("user", {}).get("email", "пользователь")
        from messages import linked_text

        await send_branded(message, linked_text(name))
    except SiteUnavailableError as e:
        await message.answer(f"❌ {e}", reply_markup=KB)
    except ApiError as e:
        await message.answer(f"❌ Не удалось привязать: {e}", reply_markup=KB)
    except Exception as e:
        await message.answer(f"❌ Ошибка: {e}", reply_markup=KB)


@router.message(Command("unlink"))
async def cmd_unlink(message: Message, api: SiteApi):
    awaiting_search.discard(message.chat.id)
    awaiting_link_token.discard(message.chat.id)
    result = await unlink_user(message.chat.id, api)
    if result == "not_linked":
        await message.answer(
            "ℹ️ Аккаунт не был привязан.",
            parse_mode="HTML",
            reply_markup=KB,
        )
        return
    await message.answer(unlinked_text(), parse_mode="HTML", reply_markup=KB)


@router.message(F.text == BTN_UNLINK)
async def btn_unlink(message: Message, api: SiteApi):
    await cmd_unlink(message, api)


@router.message(F.text == BTN_HELP)
async def btn_help(message: Message):
    await cmd_start(message)


@router.message(F.text == BTN_LINK)
async def btn_link(message: Message):
    awaiting_link_token.add(message.chat.id)
    await message.answer(link_help_text(), parse_mode="HTML", reply_markup=KB)


@router.message(F.text == BTN_LESSONS)
async def btn_lessons(message: Message, api: SiteApi):
    from handlers.lessons import show_lessons

    await show_lessons(message, api)


@router.message(F.text == BTN_SEARCH)
async def btn_search(message: Message):
    from messages import search_prompt_text

    awaiting_search.add(message.chat.id)
    await message.answer(search_prompt_text(), parse_mode="HTML", reply_markup=KB)


async def auth_required(message: Message) -> str | None:
    token = get_token(message.chat.id)
    if not token:
        await message.answer(
            "🔐 Сначала привяжите аккаунт: кнопка <b>🔗 Привязать</b> или <code>/link токен</code>",
            parse_mode="HTML",
            reply_markup=KB,
        )
    return token


@router.message(F.text)
async def on_text(message: Message, api: SiteApi):
    text = (message.text or "").strip()
    if not text or text in MENU_BUTTONS:
        return

    chat_id = message.chat.id

    if chat_id in awaiting_link_token:
        if text.startswith("/"):
            return
        await _do_link(message, api, text)
        return

    if chat_id in awaiting_search:
        awaiting_search.discard(chat_id)
        from handlers.tutors import run_search

        await run_search(message, api, text)
        return

    if text.startswith("/link "):
        await _do_link(message, api, text[6:].strip())
        return

    if re.fullmatch(r"\d+:[A-Za-z0-9_-]{30,}", text):
        await _do_link(message, api, text)
