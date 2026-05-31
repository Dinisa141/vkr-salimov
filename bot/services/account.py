from api_client import ApiError, SiteApi
from config import BOT_API_KEY
from storage import clear_token, get_token


async def unlink_user(chat_id: int, api: SiteApi) -> str:
    """Полная отвязка: сервер + локальный токен."""
    token = get_token(chat_id)
    server_cleared = False

    if token:
        try:
            await api.unlink_account(token)
            server_cleared = True
        except ApiError:
            pass

    try:
        data = await api.unlink_chat(chat_id)
        if data.get("cleared"):
            server_cleared = True
    except Exception:
        pass

    had_local = bool(token)
    clear_token(chat_id)

    if not had_local and not server_cleared:
        return "not_linked"

    return "ok"
