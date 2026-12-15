
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health check
    if (request.method === "GET" && url.pathname === "/") {
      return new Response("👑 MH Earnify Bot is Running!", {
        headers: { "content-type": "text/plain; charset=UTF-8" }
      });
    }

    // Secure one-time webhook setup
    if (request.method === "POST" && url.pathname === "/setup-webhook") {
      if (request.headers.get("X-Setup-Secret") !== env.SETUP_SECRET) {
        return new Response("Unauthorized", { status: 401 });
      }

      const webhookUrl = `${url.origin}/telegram-webhook`;

      const result = await fetch(
        `https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            url: webhookUrl,
            secret_token: env.SETUP_SECRET
          })
        }
      );

      return new Response(await result.text(), {
        headers: { "content-type": "application/json" }
      });
    }

    // Telegram updates
    if (request.method === "POST" && url.pathname === "/telegram-webhook") {
      if (
        request.headers.get("X-Telegram-Bot-Api-Secret-Token") !==
        env.SETUP_SECRET
      ) {
        return new Response("Unauthorized", { status: 401 });
      }

      const update = await request.json();

      if (update.message) {
        const chatId = update.message.chat.id;
        const text = update.message.text || "";

        if (text === "/start" || text === "/start@MHEarnifyBot") {
          await sendMessage(env, chatId,
            "👑 Welcome to MH Earnify!\n\n💜 Earn • Grow • Win\n\nনিচের মেনু থেকে একটি অপশন বেছে নাও।",
            mainMenu()
          );
        } else if (text === "/balance") {
          await sendMessage(env, chatId,
            "💰 তোমার ব্যালেন্স\n\nএটি ডেমো সংস্করণ। এখানে বাস্তব ব্যালেন্স সংরক্ষিত হয় না।",
            mainMenu()
          );
        } else if (text === "/tasks") {
          await sendMessage(env, chatId,
            "📋 Daily Tasks\n\nবর্তমানে কোনো যাচাইকৃত অর্থপ্রদত্ত কাজ চালু নেই।",
            mainMenu()
          );
        } else {
          await sendMessage(env, chatId,
            "মেনু ব্যবহার করতে /start লিখো।",
            mainMenu()
          );
        }
      }

      if (update.callback_query) {
        const query = update.callback_query;
        const chatId = query.message.chat.id;
        const data = query.data;

        await fetch(
          `https://api.telegram.org/bot${env.BOT_TOKEN}/answerCallbackQuery`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ callback_query_id: query.id })
          }
        );

        const pages = {
          balance: "💰 My Balance\n\nএটি ডেমো ব্যালেন্স। বাস্তব অর্থ নয়।",
          tasks: "📋 Daily Tasks\n\nযাচাইকৃত কাজ এখনো চালু হয়নি।",
          refer: "🎁 Refer & Earn\n\nরেফারেল গণনা ও বোনাস এখনো চালু হয়নি।",
          withdraw: "💳 Withdraw\n\nবাস্তব উত্তোলন এখনো চালু হয়নি।",
          history: "📊 Transaction History\n\nএখনো কোনো লেনদেন সংরক্ষিত নেই।",
          profile: "👤 My Account\n\nতোমার অ্যাকাউন্ট তথ্যের জন্য ডেটাবেস সংযোগ প্রয়োজন।",
          support: "📞 Support\n\nসাহায্যের জন্য অ্যাডমিনের সঙ্গে যোগাযোগ করো।"
        };

        if (data === "home") {
          await sendMessage(env, chatId,
            "👑 MH Earnify\n\n💜 Earn • Grow • Win\n\nMain Menu",
            mainMenu()
          );
        } else if (pages[data]) {
          await sendMessage(env, chatId, pages[data], {
            inline_keyboard: [[
              { text: "🏠 Main Menu", callback_data: "home" }
            ]]
          });
        }
      }

      return new Response("OK");
    }

    return new Response("Not Found", { status: 404 });
  }
};

function mainMenu() {
  return {
    inline_keyboard: [
      [
        { text: "💰 My Balance", callback_data: "balance" },
        { text: "📋 Daily Tasks", callback_data: "tasks" }
      ],
      [
        { text: "🎁 Refer & Earn", callback_data: "refer" },
        { text: "💳 Withdraw", callback_data: "withdraw" }
      ],
      [
        { text: "📊 History", callback_data: "history" },
        { text: "👤 My Account", callback_data: "profile" }
      ],
      [
        { text: "📞 Support", callback_data: "support" }
      ]
    ]
  };
}

async function sendMessage(env, chatId, text, keyboard) {
  return fetch(
    `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        reply_markup: keyboard
      })
    }
  );
}
