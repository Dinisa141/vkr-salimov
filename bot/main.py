"""Чат-бот ПроРепетиторов (aiogram 3)."""

import asyncio
import logging
from typing import Any, Awaitable, Callable

import aiohttp
from aiogram import BaseMiddleware, Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.types import BotCommand

from api_client import SiteApi
from config import BOT_TOKEN
from handlers import router
from reminders import reminder_loop

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ApiMiddleware(BaseMiddleware):
    def __init__(self, api: SiteApi):
        self.api = api

    async def __call__(
        self,
        handler: Callable[[Any, dict[str, Any]], Awaitable[Any]],
        event: Any,
        data: dict[str, Any],
    ) -> Any:
        data["api"] = self.api
        return await handler(event, data)


async def main() -> None:
    bot = Bot(token=BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    dp = Dispatcher()

    async with aiohttp.ClientSession() as session:
        api = SiteApi(session)
        dp.update.middleware(ApiMiddleware(api))
        dp.include_router(router)
        logger.info("API: %s", api.base)
        try:
            await api._request("GET", "/api/health")
            logger.info("Сайт доступен ✓")
        except Exception as e:
            logger.warning("Сайт не отвечает на %s: %s", api.base, e)
        await bot.set_my_commands(
            [
                BotCommand(command="start", description="Начало"),
                BotCommand(command="lessons", description="Мои занятия"),
                BotCommand(command="search", description="Поиск репетитора"),
                BotCommand(command="link", description="Привязать аккаунт"),
                BotCommand(command="unlink", description="Отвязать аккаунт"),
                BotCommand(command="help", description="Справка"),
            ]
        )
        logger.info("Бот запущен. Ожидаю сообщения…")
        asyncio.create_task(reminder_loop(bot, api))
        await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
