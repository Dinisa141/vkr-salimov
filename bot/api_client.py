"""HTTP-клиент к API сайта ПроРепетиторов."""

from __future__ import annotations

import aiohttp

from config import API_BASE_URL, BOT_API_KEY


class ApiError(Exception):
    def __init__(self, message: str, status: int = 0):
        super().__init__(message)
        self.status = status


class SiteUnavailableError(Exception):
    pass


class SiteApi:
    def __init__(self, session: aiohttp.ClientSession):
        self.session = session
        self.base = API_BASE_URL

    def _headers(self, token: str | None, *, bot_key: bool = False) -> dict:
        h = {"Accept": "application/json"}
        if token:
            h["Authorization"] = f"Bearer {token}"
        if bot_key and BOT_API_KEY:
            h["X-Bot-Key"] = BOT_API_KEY
        return h

    async def _request(
        self,
        method: str,
        path: str,
        token: str | None = None,
        *,
        bot_key: bool = False,
        **kwargs,
    ):
        url = f"{self.base}{path}"
        headers = self._headers(token, bot_key=bot_key)
        headers.update(kwargs.pop("headers", {}) or {})
        try:
            async with self.session.request(
                method,
                url,
                headers=headers,
                timeout=aiohttp.ClientTimeout(total=15),
                **kwargs,
            ) as resp:
                raw = await resp.text()
                try:
                    import json

                    data = json.loads(raw) if raw else {}
                except json.JSONDecodeError:
                    if resp.status == 404:
                        raise SiteUnavailableError(
                            f"На {self.base} нет API бота (404). "
                            f"Сайт, скорее всего, на другом порту — смотрите в консоли npm start "
                            f"(например 3002) и укажите API_BASE_URL в bot/.env"
                        )
                    raise SiteUnavailableError(
                        f"Сервер ответил не JSON (код {resp.status}). Проверьте API_BASE_URL={self.base}"
                    )

                if resp.status >= 400:
                    msg = (data or {}).get("error") if isinstance(data, dict) else None
                    raise ApiError(msg or f"HTTP {resp.status}", resp.status)
                return data
        except aiohttp.ClientConnectorError:
            raise SiteUnavailableError(
                f"Не удалось подключиться к {self.base}. Запустите сайт: cd site && npm start "
                f"и пропишите в bot/.env тот же порт, что в консоли."
            )
        except aiohttp.ClientError as e:
            raise SiteUnavailableError(f"Ошибка сети ({self.base}): {e}")

    async def health(self) -> bool:
        try:
            await self._request("GET", "/api/health")
            return True
        except SiteUnavailableError:
            return False

    async def unlink_account(self, token: str) -> None:
        await self._request("POST", "/api/bot/unlink", token)

    async def unlink_chat(self, chat_id: int) -> dict:
        if not BOT_API_KEY:
            return {"cleared": 0}
        return await self._request(
            "POST",
            "/api/bot/unlink-chat",
            bot_key=True,
            json={"chatId": chat_id},
        )

    async def link_telegram(self, token: str, telegram_id: int) -> None:
        await self._request(
            "POST",
            "/api/bot/link-telegram",
            token,
            json={"telegramId": telegram_id},
        )

    async def me(self, token: str) -> dict:
        return await self._request("GET", "/api/bot/me", token)

    async def lessons(self, token: str) -> list:
        data = await self._request("GET", "/api/bot/lessons", token)
        return data.get("lessons", [])

    async def search_tutors(self, token: str, q: str = "") -> list:
        qs = f"?q={q}" if q else ""
        data = await self._request("GET", f"/api/bot/tutors{qs}", token)
        return data.get("tutors", [])

    async def get_tutor(self, token: str, tutor_id: int) -> dict:
        data = await self._request("GET", f"/api/bot/tutors/{tutor_id}", token)
        return data.get("tutor", data)

    async def book(self, token: str, tutor_id: int, start_ts: str) -> dict:
        return await self._request(
            "POST",
            "/api/bot/lessons/book",
            token,
            json={"tutorId": tutor_id, "startTs": start_ts},
        )

    async def cancel_lesson(self, token: str, lesson_id: int) -> dict:
        return await self._request("POST", f"/api/bot/lessons/{lesson_id}/cancel", token)

    async def pending_reminders(self) -> list:
        data = await self._request("GET", "/api/bot/reminders/due", bot_key=True)
        return data.get("reminders", [])

    async def mark_reminder(self, lesson_id: int) -> None:
        await self._request(
            "POST",
            f"/api/bot/reminders/{lesson_id}/mark",
            bot_key=True,
        )
