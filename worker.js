
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return new Response("👑 MH Earnify Bot is Running!");
    }

    if (request.method === "POST" && url.pathname === "/setup-webhook") {
      if (request.headers.get("X-Setup-Secret") !== env.SETUP_SECRET) {
        return new Response("Unauthorized", { status: 401 });
      }

      const result = await fetch(
        `https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            url: `${url.origin}/telegram-webhook`,
            secret_token: env.SETUP_SECRET
          })
        }
      );

      return new Response(await result.text());
    }

    if (request.method === "POST" && url.pathname === "/telegram-webhook") {
      if (
        request.headers.get("X-Telegram-Bot-Api-Secret-Token") !==
        env.SETUP_SECRET
      ) {
        return new Response("Unauthorized", { status: 401 });
      }

      if (!env.DB) {
        return new Response("Database binding DB missing", { status: 500 });
      }

      try {
        const update = await request.json();

        if (update.message) {
          const msg = update.message;
          const chatId = msg.chat.id;
          const userId = msg.from.id;
          const text = msg.text || "";

          if (text.startsWith("/start")) {
            const joined = await checkJoined(env, userId);

            if (!joined) {
              await sendMessage(env, chatId,
                "👑 MH Earnify তে স্বাগতম!\n\nপ্রথমে আমাদের চ্যানেলে Join করো।",
                joinMenu()
              );
              return new Response("OK");
            }

            await registerUser(env, msg.from);

            const user = await getUser(env, userId);

            await sendMessage(
              env,
              chatId,
              `👑 Welcome to MH Earnify!\n\nনাম: ${msg.from.first_name || "Member"}\nMember ID: ${user.telegram_id}\nAccount Status: ${user.status}\n\n💜 Earn • Grow • Win`,
              mainMenu()
            );

          } else if (text === "/balance") {
            const joined = await checkJoined(env, userId);
            if (!joined) {
              await sendMessage(env, chatId, "আগে আমাদের চ্যানেলে Join করো।", joinMenu());
              return new Response("OK");
            }

            const user = await getUser(env, userId);

            if (!user) {
              await sendMessage(env, chatId, "প্রথমে /start লিখে Registration করো।");
            } else {
              await sendMessage(
                env,
                chatId,
                `💰 Your Balance\n\n${(user.balance_paisa / 100).toFixed(2)} টাকা\n\nTotal Earning: ${(user.total_earned_paisa / 100).toFixed(2)} টাকা`
              );
            }

          } else {
            await sendMessage(env, chatId, "মেনু দেখতে /start লিখো।", mainMenu());
          }
        }

        if (update.callback_query) {
          const q = update.callback_query;
          const userId = q.from.id;
          const chatId = q.message.chat.id;
          const data = q.data;

          await fetch(
            `https://api.telegram.org/bot${env.BOT_TOKEN}/answerCallbackQuery`,
            {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ callback_query_id: q.id })
            }
          );

          if (data === "check_join") {
            const joined = await checkJoined(env, userId);

            if (joined) {
              await registerUser(env, q.from);
              await sendMessage(env, chatId,
                "✅ Channel Join Confirmed!\n\n👑 Welcome to MH Earnify!",
                mainMenu()
              );
            } else {
              await sendMessage(env, chatId,
                "❌ আগে Channel Join করো।",
                joinMenu()
              );
            }

            return new Response("OK");
          }

          const joined = await checkJoined(env, userId);

          if (!joined) {
            await sendMessage(env, chatId, "আগে Channel Join করো।", joinMenu());
            return new Response("OK");
          }

          const user = await getUser(env, userId);

          if (!user) {
            await registerUser(env, q.from);
          }

          if (data === "home") {
            await sendMessage(env, chatId, "👑 MH Earnify Main Menu", mainMenu());

          } else if (data === "balance") {
            const u = await getUser(env, userId);
            await sendMessage(
              env,
              chatId,
              `💰 My Balance\n\nBalance: ${(u.balance_paisa / 100).toFixed(2)} টাকা\nTotal Earning: ${(u.total_earned_paisa / 100).toFixed(2)} টাকা`
            );

          } else if (data === "profile") {
            const u = await getUser(env, userId);
            await sendMessage(
              env,
              chatId,
              `👤 My Account\n\nMember ID: ${u.telegram_id}\nName: ${u.first_name || "Member"}\nUsername: @${u.username || "Not set"}\nStatus: ${u.status}\nReferral Code: ${u.referral_code}`
            );

          } else if (data === "tasks") {
            await sendMessage(env, chatId,
              "📋 Daily Tasks\n\nএখনো Admin কোনো যাচাইকৃত Task চালু করেনি।"
            );

          } else if (data === "refer") {
            const u = await getUser(env, userId);
            await sendMessage(
              env,
              chatId,
              `🎁 Refer & Earn\n\nYour Referral Code:\n${u.referral_code}\n\nReferral bonus এখনো চালু করা হয়নি।`
            );

          } else if (data === "withdraw") {
            await sendMessage(env, chatId,
              "💳 Withdraw\n\nনিরাপদ পেমেন্ট যাচাই সম্পন্ন না হওয়া পর্যন্ত Withdraw বন্ধ আছে।"
            );

          } else if (data === "history") {
            const rows = await env.DB.prepare(
              "SELECT type, amount_paisa, status, created_at FROM transactions WHERE telegram_id = ? ORDER BY id DESC LIMIT 10"
            ).bind(userId).all();

            const history = rows.results || [];

            const output = history.length
              ? history.map(x =>
                  `${x.type}: ${(x.amount_paisa / 100).toFixed(2)} টাকা (${x.status})`
                ).join("\n")
              : "এখনো কোনো Transaction নেই।";

            await sendMessage(env, chatId, `📊 Transaction History\n\n${output}`);
          } else if (data === "support") {
            await sendMessage(env, chatId,
              "📞 MH Earnify Support\n\nসাহায্যের জন্য Admin-এর সঙ্গে যোগাযোগ করো।"
            );
          }
        }

        return new Response("OK");

      } catch (error) {
        return new Response("Internal error", { status: 500 });
      }
    }

    return new Response("Not Found", { status: 404 });
  }
};

async function registerUser(env, from) {
  const id = from.id;
  const code = `MH${id}`;

  await env.DB.prepare(`
    INSERT OR IGNORE INTO users
    (telegram_id, username, first_name, referral_code, status)
    VALUES (?, ?, ?, ?, 'pending')
  `).bind(
    id,
    from.username || null,
    from.first_name || null,
    code
  ).run();
}

async function getUser(env, id) {
  return await env.DB.prepare(
    "SELECT * FROM users WHERE telegram_id = ?"
  ).bind(id).first();
}

async function checkJoined(env, userId) {
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${env.BOT_TOKEN}/getChatMember?chat_id=@MHearnig8090&user_id=${userId}`
    );

    const data = await response.json();

    if (!data.ok) return false;

    return ["member", "administrator", "creator"].includes(
      data.result.status
    );
  } catch {
    return false;
  }
}

function joinMenu() {
  return {
    inline_keyboard: [
      [{ text: "📢 Join Channel", url: "https://t.me/MHearnig8090" }],
      [{ text: "✅ Check Join", callback_data: "check_join" }]
    ]
  };
}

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
      [{ text: "📞 Support", callback_data: "support" }]
    ]
  };
}

async function sendMessage(env, chatId, text, keyboard) {
  const body = { chat_id: chatId, text };

  if (keyboard) body.reply_markup = keyboard;

  return await fetch(
    `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }
  );
}
