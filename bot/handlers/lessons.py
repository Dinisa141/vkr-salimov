from datetime import datetime

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from api_client import ApiError, SiteApi
from handlers.common import auth_required, main_keyboard
from messages import card
from storage import get_token

router = Router()
KB = main_keyboard()


def fmt_lesson(l: dict) -> str:
    start = datetime.fromisoformat(l["start_ts"].replace("Z", "+00:00"))
    when = start.strftime("%d.%m.%Y %H:%M")
    if l.get("tutor_name"):
        name = l["tutor_name"]
        label = "Репетитор"
    else:
        name = l.get("student_name") or "Ученик"
        label = "Ученик"
    if l.get("child_name"):
        name += f" ({l['child_name']})"
    return f"  📌 <b>{when}</b>\n     {label}: <i>{name}</i>"


def lessons_keyboard(lessons: list) -> InlineKeyboardMarkup | None:
    rows = []
    for l in lessons[:12]:
        lid = l.get("id")
        if not lid:
            continue
        start = datetime.fromisoformat(l["start_ts"].replace("Z", "+00:00"))
        short = start.strftime("%d.%m %H:%M")
        rows.append(
            [
                InlineKeyboardButton(
                    text=f"❌ Отменить · {short}",
                    callback_data=f"cancel_lesson:{lid}",
                )
            ]
        )
    return InlineKeyboardMarkup(inline_keyboard=rows) if rows else None


async def show_lessons(message: Message, api: SiteApi) -> None:
    token = await auth_required(message)
    if not token:
        return
    try:
        lessons = await api.lessons(token)
        if not lessons:
            await message.answer(
                card(
                    "Мои занятия",
                    "Пока нет предстоящих занятий.\n\nНайдите репетитора — кнопка <b>🔍 Поиск</b>.",
                ),
                parse_mode="HTML",
                reply_markup=KB,
            )
            return
        lines = [fmt_lesson(l) for l in lessons[:15]]
        body = "\n\n".join(lines)
        body += "\n\n<i>Напоминание придёт за 30 минут до начала, если аккаунт привязан.</i>"
        ik = lessons_keyboard(lessons)
        await message.answer(
            card("Мои занятия", body),
            parse_mode="HTML",
            reply_markup=ik or KB,
        )
    except ApiError as e:
        await message.answer(f"❌ {e}", reply_markup=KB)


@router.message(Command("lessons"))
async def cmd_lessons(message: Message, api: SiteApi):
    await show_lessons(message, api)


@router.callback_query(F.data.startswith("cancel_lesson:"))
async def on_cancel_lesson(query: CallbackQuery, api: SiteApi):
    token = get_token(query.message.chat.id)
    if not token:
        await query.answer("Сначала привяжите аккаунт", show_alert=True)
        return
    lesson_id = int(query.data.split(":")[1])
    try:
        await api.cancel_lesson(token, lesson_id)
        await query.message.edit_text(
            card("Отменено", "✅ Занятие отменено.\n\nСлот снова доступен для записи."),
            parse_mode="HTML",
        )
        await query.answer("Занятие отменено")
    except ApiError as e:
        await query.answer(str(e), show_alert=True)


@router.callback_query(F.data.startswith("book_confirm:"))
async def on_book_confirm(query: CallbackQuery, api: SiteApi):
    token = get_token(query.message.chat.id)
    if not token:
        await query.answer("Сначала привяжите аккаунт", show_alert=True)
        return

    _, tutor_id, start_ts = query.data.split(":", 2)
    try:
        await api.book(token, int(tutor_id), start_ts)
        await query.message.edit_text(
            card("Готово", "✅ Занятие записано!\n\nСмотрите расписание: кнопка <b>📅 Мои занятия</b>."),
            parse_mode="HTML",
        )
        await query.answer("Записано!")
    except ApiError as e:
        await query.message.edit_text(f"❌ {e}")
        await query.answer()


@router.callback_query(F.data == "book_cancel")
async def on_book_cancel(query: CallbackQuery):
    await query.message.edit_text("Запись отменена.")
    await query.answer()
