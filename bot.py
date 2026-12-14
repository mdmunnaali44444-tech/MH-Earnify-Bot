
import os
import logging

from telegram import (
    Update,
    InlineKeyboardButton,
    InlineKeyboardMarkup
)
from telegram.ext import (
    Application,
    CommandHandler,
    CallbackQueryHandler,
    ContextTypes
)

logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO
)

TOKEN = os.getenv("BOT_TOKEN")

WELCOME = """
👑 𝐌𝐇 𝐄𝐚𝐫𝐧𝐢𝐟𝐲

💜 Welcome to MH Earnify!

Your smart earning companion.

✨ Earn • Grow • Win

Choose an option below:
"""

def main_menu():
    keyboard = [
        [
            InlineKeyboardButton("🏠 Dashboard", callback_data="dashboard"),
            InlineKeyboardButton("💰 My Balance", callback_data="balance")
        ],
        [
            InlineKeyboardButton("📋 Daily Tasks", callback_data="tasks"),
            InlineKeyboardButton("🎁 Refer & Earn", callback_data="refer")
        ],
        [
            InlineKeyboardButton("💳 Withdraw", callback_data="withdraw"),
            InlineKeyboardButton("📊 History", callback_data="history")
        ],
        [
            InlineKeyboardButton("👤 My Account", callback_data="profile"),
            InlineKeyboardButton("📞 Support", callback_data="support")
        ]
    ]
    return InlineKeyboardMarkup(keyboard)


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        WELCOME,
        reply_markup=main_menu()
    )


async def menu_handler(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE
):
    query = update.callback_query
    await query.answer()

    pages = {
        "dashboard": "🏠 MH Earnify Dashboard",
        "balance": "💰 Demo Balance: ৳0.00\n\nReal balance is not enabled yet.",
        "tasks": "📋 Daily Tasks\n\nNo verified tasks are available yet.",
        "refer": "🎁 Refer & Earn\n\nReferral system is coming soon.",
        "withdraw": "💳 Withdraw\n\nWithdrawal system is not enabled yet.",
        "history": "📊 Transaction History\n\nNo transactions yet.",
        "profile": "👤 My Account\n\nTelegram ID: " + str(query.from_user.id),
        "support": "📞 MH Earnify Support\n\nSupport information coming soon."
    }

    message = pages.get(query.data, "Welcome to MH Earnify!")

    await query.edit_message_text(
        message,
        reply_markup=InlineKeyboardMarkup([
            [InlineKeyboardButton("⬅️ Main Menu", callback_data="dashboard")]
        ])
    )


def main():
    if not TOKEN:
        raise RuntimeError("BOT_TOKEN environment variable is missing!")

    app = Application.builder().token(TOKEN).build()

    app.add_handler(CommandHandler("start", start))
    app.add_handler(CallbackQueryHandler(menu_handler))

    print("MH Earnify Bot is starting...")
    app.run_polling()


if __name__ == "__main__":
    main()
