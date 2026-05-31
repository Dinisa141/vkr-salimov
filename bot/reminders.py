"""Фоновые напоминания за 30 минут до занятия."""

import asyncio
import logging

from aiogram import Bot

from api_client import SiteApi

logger = logging.getLogger(__name__)


async def reminder_loop(bot: Bot, api: SiteApi) -> None:
    while True:
        try:
            reminders = await api.pending_reminders()
            marked = set()
            for item in reminders:
                tg_id = item.get("telegramId")
                text = item.get("text")
                lesson_id = item.get("lessonId")
                if not tg_id or not text:
                    continue
                try:
                    await bot.send_message(tg_id, text, parse_mode="HTML")
                except Exception as e:
                    logger.warning("Не удалось отправить напоминание %s: %s", tg_id, e)
                if lesson_id and lesson_id not in marked:
                    try:
                        await api.mark_reminder(lesson_id)
                        marked.add(lesson_id)
                    except Exception as e:
                        logger.warning("mark reminder %s: %s", lesson_id, e)
        except Exception as e:
            logger.warning("reminder_loop: %s", e)
        await asyncio.sleep(60)
