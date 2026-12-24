// وقتی سرور روشن است، هر دقیقه یک بار نوبت‌های نزدیک را بررسی و پیامک یادآوری می‌فرستد
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.DISABLE_REMINDER_TIMER === "1") return;
  const g = globalThis as { __nyReminderTimer?: boolean };
  if (g.__nyReminderTimer) return;
  g.__nyReminderTimer = true;
  const { sendDueReminders } = await import("./lib/reminders");
  setInterval(() => {
    sendDueReminders().catch((e) => console.error("[reminders]", e));
  }, 60_000);
}
