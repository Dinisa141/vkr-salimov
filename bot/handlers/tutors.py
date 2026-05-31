from datetime import datetime
from urllib.parse import quote

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from api_client import ApiError, SiteApi
from handlers.common import auth_required, main_keyboard
from messages import card
from storage import get_token

router = Router()
KB = main_keyboard()


async def run_search(message: Message, api: SiteApi, q: str) -> None:
    token = await auth_required(message)
    if not token:
        return

    try:
        tutors = await api.search_tutors(token, q)
        if not tutors:
            await message.answer(
                card("Поиск", f"По запросу «<i>{q}</i>» никого не найдено.\n\nПопробуйте другое слово."),
                parse_mode="HTML",
                reply_markup=KB,
            )
            return

        lines = []
        buttons = []
        for t in tutors[:8]:
            tid = t["id"]
            name = t["name"]
            subj = t.get("subject") or "Репетитор"
            price = int(t.get("price") or 0)
            rating = t.get("rating") or 0
            lines.append(f"• <b>{name}</b>\n  {subj} · {price} ₽ · ⭐ {rating}")
            buttons.append(
                [InlineKeyboardButton(text=f"📋 {name[:26]}", callback_data=f"tutor:{tid}")]
            )

        await message.answer(
            card("Репетиторы", "\n\n".join(lines)),
            parse_mode="HTML",
            reply_markup=InlineKeyboardMarkup(inline_keyboard=buttons),
        )
    except ApiError as e:
        await message.answer(f"❌ {e}", reply_markup=KB)


@router.message(Command("search"))
async def cmd_search(message: Message, api: SiteApi):
    parts = (message.text or "").split(maxsplit=1)
    q = parts[1].strip() if len(parts) > 1 else ""
    await run_search(message, api, q)


@router.callback_query(F.data.startswith("tutor:"))
async def on_tutor(query: CallbackQuery, api: SiteApi):
    token = get_token(query.message.chat.id)
    if not token:
        await query.answer("Сначала привяжите аккаунт", show_alert=True)
        return

    tutor_id = int(query.data.split(":")[1])
    try:
        tutor = await api.get_tutor(token, tutor_id)
        photo = (
            "https://ui-avatars.com/api/?name="
            + quote(tutor["name"][:20])
            + "&size=256&background=2563eb&color=fff&bold=true&format=png"
        )
        avail = tutor.get("availability") or {}
        slots = []
        for day in sorted(avail.keys())[:14]:
            for h in sorted(avail[day])[:3]:
                slots.append((day, h))

        caption = card(
            tutor["name"],
            f"{tutor.get('subject', '')} · {int(tutor.get('price', 0))} ₽ · ⭐ {tutor.get('rating', 0)}\n\n"
            + (tutor.get("about", "")[:200] or "Выберите время для записи:"),
        )

        if not slots:
            try:
                await query.message.answer_photo(photo, caption=caption + "\n\nСвободных слотов пока нет.", parse_mode="HTML")
            except Exception:
                await query.message.answer(caption + "\n\nСвободных слотов пока нет.", parse_mode="HTML")
            await query.answer()
            return

        buttons = []
        for day, hour in slots[:12]:
            d = datetime.strptime(day + "T12:00:00", "%Y-%m-%dT%H:%M:%S")
            label = d.strftime("%d.%m") + f" {hour:02d}:00"
            start = datetime.strptime(f"{day}T{hour:02d}:00:00", "%Y-%m-%dT%H:%M:%S")
            buttons.append(
                [
                    InlineKeyboardButton(
                        text=label,
                        callback_data=f"book_ask:{tutor_id}:{start.isoformat()}",
                    )
                ]
            )

        try:
            await query.message.answer_photo(
                photo,
                caption=caption,
                parse_mode="HTML",
                reply_markup=InlineKeyboardMarkup(inline_keyboard=buttons),
            )
        except Exception:
            await query.message.answer(
                caption,
                parse_mode="HTML",
                reply_markup=InlineKeyboardMarkup(inline_keyboard=buttons),
            )
        await query.answer()
    except ApiError as e:
        await query.answer(str(e), show_alert=True)


@router.callback_query(F.data.startswith("book_ask:"))
async def on_book_ask(query: CallbackQuery):
    _, tutor_id, start_ts = query.data.split(":", 2)
    try:
        start = datetime.fromisoformat(start_ts)
        when = start.strftime("%d.%m.%Y %H:%M")
    except ValueError:
        when = start_ts

    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="✅ Подтвердить",
                    callback_data=f"book_confirm:{tutor_id}:{start_ts}",
                ),
                InlineKeyboardButton(text="❌ Отмена", callback_data="book_cancel"),
            ]
        ]
    )
    await query.message.answer(
        card("Подтверждение", f"Записаться на занятие?\n\n📅 <b>{when}</b>"),
        parse_mode="HTML",
        reply_markup=kb,
    )
    await query.answer()
