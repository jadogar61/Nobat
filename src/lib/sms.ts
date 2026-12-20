const mode = () => process.env.SMS_MODE ?? "console";

export async function sendSms(phone: string, text: string): Promise<void> {
  if (mode() !== "kavenegar") {
    console.log(`[SMS → ${phone}] ${text}`);
    return;
  }
  try {
    const url = new URL(`https://api.kavenegar.com/v1/${process.env.KAVENEGAR_API_KEY}/sms/send.json`);
    url.searchParams.set("receptor", phone);
    url.searchParams.set("message", text);
    if (process.env.KAVENEGAR_SENDER) url.searchParams.set("sender", process.env.KAVENEGAR_SENDER);
    const r = await fetch(url);
    if (!r.ok) console.error("[sms] ارسال ناموفق:", await r.text());
  } catch (e) {
    console.error("[sms]", e);
  }
}

export async function sendOtpSms(phone: string, code: string): Promise<void> {
  const template = process.env.KAVENEGAR_OTP_TEMPLATE;
  if (mode() === "kavenegar" && template) {
    try {
      const url = new URL(`https://api.kavenegar.com/v1/${process.env.KAVENEGAR_API_KEY}/verify/lookup.json`);
      url.searchParams.set("receptor", phone);
      url.searchParams.set("token", code);
      url.searchParams.set("template", template);
      const r = await fetch(url);
      if (!r.ok) console.error("[sms] OTP ناموفق:", await r.text());
    } catch (e) {
      console.error("[sms]", e);
    }
    return;
  }
  await sendSms(phone, `کد ورود شما: ${code}`);
}
