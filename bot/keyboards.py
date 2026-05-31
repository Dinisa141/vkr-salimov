from aiogram.types import KeyboardButton, ReplyKeyboardMarkup

# Подписи кнопок (должны совпадать с обработчиками)
BTN_LESSONS = "📅 Мои занятия"
BTN_SEARCH = "🔍 Поиск"
BTN_HELP = "❓ Помощь"
BTN_LINK = "🔗 Привязать"
BTN_UNLINK = "🚪 Отвязать"

MENU_BUTTONS = {BTN_LESSONS, BTN_SEARCH, BTN_HELP, BTN_LINK, BTN_UNLINK}


def main_keyboard() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text=BTN_LESSONS), KeyboardButton(text=BTN_SEARCH)],
            [KeyboardButton(text=BTN_HELP), KeyboardButton(text=BTN_LINK)],
            [KeyboardButton(text=BTN_UNLINK)],
        ],
        resize_keyboard=True,
        is_persistent=True,
        input_field_placeholder="Команда или сообщение…",
    )
