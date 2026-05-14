import asyncio
import random
import httpx
import base64
import os
import json
import subprocess
import shutil
import imaplib
import smtplib
import email as email_lib
import re
import time
from email.header import decode_header
from email.utils import parsedate_to_datetime
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv
from playwright.async_api import async_playwright
from openai import OpenAI

load_dotenv()

# === SOZLAMALAR ===
LOGIN_URL = "http://localhost:3000"
EMAIL = "yusufjonovbitcoin@gmail.com"
PASSWORD = "Amin_12345"
TWOCAPTCHA_API_KEY = os.getenv("TWOCAPTCHA_API_KEY", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
FAKE_VIDEO_PATH = os.getenv("FAKE_VIDEO_PATH", "")
IMAP_EMAIL = os.getenv("IMAP_EMAIL", "")
IMAP_APP_PASSWORD = os.getenv("IMAP_APP_PASSWORD", "")
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "")
TELEGRAM_API_BASE = os.getenv("TELEGRAM_API_BASE", "https://api.telegram.org").rstrip("/")
TELEGRAM_PROXY_URL = os.getenv("TELEGRAM_PROXY_URL", "")

MAX_RETRIES = 3

ai_client = OpenAI(api_key=OPENAI_API_KEY)

USER_DATA = {
    "full_name": "yusufjonov mukhammadamin",
    "dob": "31.05.2002",
    "gender": "Male",
    "nationality": "tajik",
    "household": "6",
    "passport_number": "AS97609",
    "issue_date": "21.12.2018",
    "expiry_date": "21.12.2028",
    "passport_photo": r"C:\Users\Muhammadamin\Pictures\Screenshots\1.png",
    "username": "amin",
    "new_password": "amin123455678987654345678",
}

# Maydon nomi -> haqiqiy qiymat mapping (AI xato qiymat bersa, bu yerdan to'g'risini oladi)
FIELD_CORRECT_VALUES = {
    "full_name": USER_DATA["full_name"],
    "fullName": USER_DATA["full_name"],
    "name": USER_DATA["full_name"],
    "nationality": USER_DATA["nationality"],
    "passport_number": USER_DATA["passport_number"],
    "passportNumber": USER_DATA["passport_number"],
    "username": USER_DATA["username"],
    "password": USER_DATA["new_password"],
    "profilePassword": USER_DATA["new_password"],
    "create_password": USER_DATA["new_password"],
    "confirm_password": USER_DATA["new_password"],
    "confirmPassword": USER_DATA["new_password"],
    "email": EMAIL,
}

# ============================================================
#  FAKE KAMERA - VIDEO KONVERTATSIYA
# ============================================================

def prepare_fake_video() -> str | None:
    """
    FAKE_VIDEO_PATH dagi videoni Chromium tushunadigan Y4M formatga o'giradi.
    Agar allaqachon .y4m bo'lsa, o'zini qaytaradi.
    Qaytaradi: y4m fayl yo'li yoki None.
    """
    if not FAKE_VIDEO_PATH:
        return None

    if not os.path.exists(FAKE_VIDEO_PATH):
        print(f"❌ Fake video topilmadi: {FAKE_VIDEO_PATH}")
        return None

    if FAKE_VIDEO_PATH.lower().endswith(".y4m"):
        print(f"✅ Video allaqachon Y4M formatda: {FAKE_VIDEO_PATH}")
        return FAKE_VIDEO_PATH

    if not shutil.which("ffmpeg"):
        print("❌ ffmpeg topilmadi! O'rnating: winget install ffmpeg yoki scoop install ffmpeg")
        return None

    y4m_path = os.path.abspath("fake_cam.y4m")

    if os.path.exists(y4m_path):
        src_time = os.path.getmtime(FAKE_VIDEO_PATH)
        y4m_time = os.path.getmtime(y4m_path)
        if y4m_time > src_time:
            print(f"✅ Y4M fayl mavjud (cache): {y4m_path}")
            return y4m_path

    print(f"🔄 Video konvert qilinmoqda: {FAKE_VIDEO_PATH} -> Y4M ...")
    try:
        subprocess.run(
            [
                "ffmpeg", "-y",
                "-i", FAKE_VIDEO_PATH,
                "-vf", "scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2",
                "-r", "24",
                "-t", "35",
                "-pix_fmt", "yuv420p",
                y4m_path,
            ],
            check=True,
            capture_output=True,
            text=True,
        )
        print(f"✅ Konvert tugadi: {y4m_path}")
        return y4m_path
    except subprocess.CalledProcessError as e:
        print(f"❌ ffmpeg xatosi: {e.stderr[:300]}")
        return None


# ============================================================
#  YORDAMCHI FUNKSIYALAR
# ============================================================

async def human_delay(min_sec=0.8, max_sec=2.0):
    await asyncio.sleep(random.uniform(min_sec, max_sec))

async def human_move_and_click(page, locator):
    """Sichqonchani elementga olib boradi va bosadi - xuddi odam kabi."""
    await locator.hover()
    await human_delay(0.15, 0.4)
    await locator.click()
    await human_delay(0.2, 0.5)

async def human_key_type(page, text):
    """Klaviatura orqali matnni odam tezligida yozadi (element allaqachon fokusda)."""
    for char in text:
        await page.keyboard.type(char)
        await asyncio.sleep(random.uniform(0.05, 0.18))

async def human_type(page, selector, text):
    el = page.locator(selector).first
    await el.hover()
    await human_delay(0.2, 0.5)
    await el.click()
    await human_delay(0.3, 0.8)
    await human_key_type(page, text)

async def take_screenshot_b64(page, path="check_screenshot.png"):
    await page.screenshot(path=path, full_page=True)
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode("utf-8")


def build_registration_message() -> str:
    """Telegram uchun registratsiya yakuniy xabarini tayyorlaydi."""
    return (
        "Registration completed successfully\n\n"
        f"Full name: {USER_DATA['full_name']}\n"
        f"Email: {EMAIL}\n"
        f"Username: {USER_DATA['username']}\n"
        f"Nationality: {USER_DATA['nationality']}\n"
        f"Passport number: {USER_DATA['passport_number']}\n"
        f"Household members: {USER_DATA['household']}"
    )


def collect_registration_screenshots() -> list[tuple[str, str]]:
    """Har bir asosiy qadam uchun mavjud screenshot fayllarini yig'adi."""
    screenshots = [
        ("Login form", "check_login_form.png"),
        ("Captcha", "captcha_img.png"),
        ("Personal information", "check_personal_info.png"),
        ("Document upload", "check_document_upload.png"),
        ("Profile registration", "check_profile_registration.png"),
        ("Final identity check", "check_final_check.png"),
        ("OTP verification", "check_otp_verification.png"),
        ("Registration success", "registration_success.png"),
    ]
    return [(title, path) for title, path in screenshots if os.path.exists(path)]


async def send_telegram_message(text: str) -> bool:
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHAT_ID:
        print("Telegram sozlanmagan: .env ga TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID qo'shing")
        return False

    url = f"{TELEGRAM_API_BASE}/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=45, proxy=TELEGRAM_PROXY_URL or None, trust_env=True) as client:
            response = await client.post(
                url,
                data={
                    "chat_id": TELEGRAM_CHAT_ID,
                    "text": text,
                },
            )
            response.raise_for_status()
        return True
    except httpx.TimeoutException:
        print("Telegram xabar yuborishda xato: api.telegram.org timeout. VPN/proxy yoki TELEGRAM_PROXY_URL kerak bo'lishi mumkin.")
        return False
    except httpx.ConnectError as e:
        print(f"Telegram xabar yuborishda xato: ulanish ochilmadi ({e}). VPN/proxy yoki TELEGRAM_PROXY_URL ni tekshiring.")
        return False
    except httpx.HTTPStatusError as e:
        print(f"Telegram xabar yuborishda xato: HTTP {e.response.status_code} - {e.response.text[:300]}")
        return False
    except Exception as e:
        print(f"Telegram xabar yuborishda xato: {e}")
        return False


async def send_telegram_photo(path: str, caption: str) -> bool:
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHAT_ID:
        return False

    url = f"{TELEGRAM_API_BASE}/bot{TELEGRAM_BOT_TOKEN}/sendPhoto"
    try:
        async with httpx.AsyncClient(timeout=90, proxy=TELEGRAM_PROXY_URL or None, trust_env=True) as client:
            with open(path, "rb") as photo:
                response = await client.post(
                    url,
                    data={
                        "chat_id": TELEGRAM_CHAT_ID,
                        "caption": caption[:1024],
                    },
                    files={"photo": (os.path.basename(path), photo, "image/png")},
                )
                response.raise_for_status()
        return True
    except httpx.TimeoutException:
        print(f"Telegram screenshot yuborishda xato ({path}): api.telegram.org timeout. VPN/proxy kerak bo'lishi mumkin.")
        return False
    except httpx.ConnectError as e:
        print(f"Telegram screenshot yuborishda xato ({path}): ulanish ochilmadi ({e}). VPN/proxy yoki TELEGRAM_PROXY_URL ni tekshiring.")
        return False
    except httpx.HTTPStatusError as e:
        print(f"Telegram screenshot yuborishda xato ({path}): HTTP {e.response.status_code} - {e.response.text[:300]}")
        return False
    except Exception as e:
        print(f"Telegram screenshot yuborishda xato ({path}): {e}")
        return False


async def send_registration_to_telegram(page) -> bool:
    """To'liq ro'yxatdan o'tish tugagach Telegramga ma'lumot va screenshotlarni yuboradi."""
    await page.screenshot(path="registration_success.png", full_page=True)

    message_sent = await send_telegram_message(build_registration_message())
    if not message_sent:
        return False

    for title, path in collect_registration_screenshots():
        await send_telegram_photo(path, title)

    passport_photo = USER_DATA.get("passport_photo", "")
    if passport_photo and os.path.exists(passport_photo):
        await send_telegram_photo(passport_photo, "Passport photo")

    print("Telegramga registratsiya ma'lumotlari yuborildi")
    return True

# ============================================================
#  OPENAI VISION - SAHIFANI TEKSHIRISH
# ============================================================

def ai_check_page(screenshot_b64: str, step_name: str, expected_data: dict) -> dict:
    """
    Screenshot'ni OpenAI Vision ga yuborib, sahifa to'g'ri to'ldirilganmi tekshiradi.
    Qaytaradi: {"ok": True/False, "problems": [...], "actions": [...]}
    """
    expected_str = json.dumps(expected_data, ensure_ascii=False, indent=2)

    response = ai_client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {
                "role": "system",
                "content": (
                    "Sen web-sahifa formalarini tekshiruvchi AI yordamchisisiz. "
                    "Senga sahifaning screenshot'i va kutilgan qiymatlar beriladi. "
                    "Sening vazifang: screenshot'dagi formadargi inputlarni tekshirib, "
                    "bo'sh qolgan, xato to'ldirilgan yoki mos kelmaydigan joylarni topish.\n\n"
                    "MUHIM QOIDALAR:\n"
                    "- Password maydonlari yashirin bo'ladi (••••••), agar input bo'sh bo'lmasa - u to'ldirilgan deb hisobla\n"
                    "- 'Passwords do not match' xatosi ko'rinsa - password/confirm_password xato\n"
                    "- Checkbox belgilangan yoki belgilanmaganligini tekshir\n"
                    "- Agar error message (qizil matn) ko'rinsa - o'sha maydon xato\n\n"
                    "JAVOBNI FAQAT JSON FORMATDA BER:\n"
                    "{\n"
                    '  "ok": true yoki false,\n'
                    '  "problems": ["muammo tavsifi"],\n'
                    '  "actions": [\n'
                    '    {"type": "clear_and_type", "field": "field_name"},\n'
                    '    {"type": "click_checkbox"},\n'
                    '    {"type": "select", "field": "field_name", "value": "option_label"},\n'
                    '    {"type": "open_section", "section": "section_name"}\n'
                    "  ]\n"
                    "}\n\n"
                    "DIQQAT: clear_and_type da 'value' BERMA! Bot o'zi to'g'ri qiymatni biladi. "
                    "Faqat qaysi 'field' ni tuzatish kerakligini ayт.\n"
                    "field nomlari: full_name, nationality, passport_number, username, "
                    "password, confirm_password, email\n\n"
                    "Agar hamma narsa to'g'ri - ok=true, actions=[]"
                ),
            },
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": (
                            f"Qadam: {step_name}\n\n"
                            f"Kutilgan qiymatlar:\n{expected_str}\n\n"
                            "Screenshot'ni tekshir va JSON javob ber."
                        ),
                    },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/png;base64,{screenshot_b64}",
                            "detail": "high",
                        },
                    },
                ],
            },
        ],
        max_tokens=1000,
        temperature=0.1,
    )

    raw = response.choices[0].message.content.strip()
    if "```json" in raw:
        raw = raw.split("```json")[1].split("```")[0].strip()
    elif "```" in raw:
        raw = raw.split("```")[1].split("```")[0].strip()

    try:
        result = json.loads(raw)
        print(f"  🤖 AI javobi: ok={result.get('ok')}, muammolar={len(result.get('problems', []))}")
        return result
    except json.JSONDecodeError:
        print(f"⚠️ AI javobini parse qilib bo'lmadi: {raw[:200]}")
        return {"ok": False, "problems": ["AI javobini parse qilib bo'lmadi"], "actions": []}


async def clear_input(page, selector):
    """Input maydonini sichqoncha bilan tozalaydi - odam kabi."""
    loc = page.locator(selector).first
    if await loc.count() == 0:
        return False
    await loc.hover()
    await human_delay(0.15, 0.35)
    await loc.click()
    await human_delay(0.08, 0.15)
    await loc.click()
    await human_delay(0.06, 0.12)
    await loc.click()
    await human_delay(0.1, 0.25)
    await page.keyboard.press("Backspace")
    await human_delay(0.1, 0.2)
    await page.keyboard.press("Control+a")
    await human_delay(0.1, 0.2)
    await page.keyboard.press("Backspace")
    await human_delay(0.2, 0.4)
    return True


async def ai_execute_actions(page, actions: list):
    """AI bergan buyruqlarni bajaradi. Qiymatlarni FAQAT FIELD_CORRECT_VALUES dan oladi."""
    for action in actions:
        action_type = action.get("type", "")
        field = action.get("field", "")
        target = action.get("target", "")

        try:
            if action_type == "clear_and_type":
                correct_value = FIELD_CORRECT_VALUES.get(field)
                if not correct_value:
                    print(f"  ⚠️ '{field}' uchun to'g'ri qiymat topilmadi, o'tkazilmoqda")
                    continue
                print(f"  🔄 '{field}' tozalanib qayta yozilmoqda...")
                selector = get_selector_for_field(field)
                if selector:
                    cleared = await clear_input(page, selector)
                    if cleared:
                        await human_type(page, selector, correct_value)
                        await human_delay(0.3, 0.6)
                        print(f"  ✅ '{field}' qayta yozildi")
                    else:
                        print(f"  ❌ '{field}' topilmadi")

            elif action_type == "click_checkbox":
                print(f"  ☑️ Checkbox bosilmoqda...")
                cb_label = page.locator('label:has(input[type="checkbox"])').first
                if await cb_label.count() > 0:
                    await cb_label.hover()
                    await human_delay(0.2, 0.4)
                    await cb_label.click()
                else:
                    cb = page.locator('input[type="checkbox"]').first
                    if await cb.count() > 0:
                        await cb.hover()
                        await human_delay(0.2, 0.4)
                        await cb.click()
                await human_delay(0.3, 0.6)

            elif action_type == "click":
                print(f"  🖱️ Bosilmoqda: {target}")
                btn = page.locator(f'text={target}').first
                if await btn.count() > 0:
                    await btn.hover()
                    await human_delay(0.2, 0.4)
                    await btn.click()
                    await human_delay(0.5, 1.0)

            elif action_type == "open_section":
                section = action.get("section", "")
                print(f"  📂 Bo'lim ochilmoqda: {section}")
                sec_btn = page.locator(f'text={section}').first
                if await sec_btn.count() > 0:
                    await sec_btn.hover()
                    await human_delay(0.2, 0.4)
                    await sec_btn.click()
                    await human_delay(0.8, 1.5)

            elif action_type == "select":
                value = action.get("value", "")
                print(f"  📋 Tanlanmoqda: {field} = {value}")
                select_loc = page.locator('select').first
                if await select_loc.count() > 0:
                    await select_loc.hover()
                    await human_delay(0.3, 0.6)
                    await select_loc.click()
                    await human_delay(0.4, 0.8)
                    await select_loc.select_option(label=value)
                    await human_delay(0.3, 0.6)
                    await select_loc.hover()
                    await human_delay(0.1, 0.3)

        except Exception as e:
            print(f"  ❌ Action xatosi ({action_type}): {e}")


def get_selector_for_field(field_name: str) -> str | None:
    """Maydon nomiga qarab CSS selectorni qaytaradi."""
    mapping = {
        "full_name": 'input[placeholder*="John Doe"]',
        "fullName": 'input[placeholder*="John Doe"]',
        "name": 'input[placeholder*="John Doe"]',
        "nationality": 'input[placeholder*="United States"]',
        "passport_number": 'input[placeholder*="A12345678"]',
        "passportNumber": 'input[placeholder*="A12345678"]',
        "username": 'input[placeholder*="username"]',
        "password": 'input[placeholder*="Min 6"]',
        "profilePassword": 'input[placeholder*="Min 6"]',
        "create_password": 'input[placeholder*="Min 6"]',
        "confirm_password": 'input[placeholder*="Repeat"]',
        "confirmPassword": 'input[placeholder*="Repeat"]',
        "email": 'input[type="email"]',
        "captcha": 'input[placeholder*="code"]',
    }
    return mapping.get(field_name)


async def verify_step(page, step_name: str, expected_data: dict) -> bool:
    """
    Bir qadamni tekshiradi. Xato bo'lsa AI buyruqlarini bajarib qayta tekshiradi.
    MAX_RETRIES marta urinadi.
    """
    for attempt in range(1, MAX_RETRIES + 1):
        print(f"\n🔍 [{step_name}] Tekshiruv #{attempt}...")
        screenshot_b64 = await take_screenshot_b64(page, f"check_{step_name}.png")
        result = ai_check_page(screenshot_b64, step_name, expected_data)

        if result.get("ok"):
            print(f"✅ [{step_name}] Hammasi to'g'ri!")
            return True

        problems = result.get("problems", [])
        actions = result.get("actions", [])
        print(f"⚠️ [{step_name}] Muammolar topildi:")
        for p in problems:
            print(f"   - {p}")

        if actions:
            print(f"🔧 [{step_name}] AI tuzatishlar bajarilmoqda...")
            await ai_execute_actions(page, actions)
            await human_delay(1.0, 2.0)
        else:
            print(f"❓ [{step_name}] AI hech qanday tuzatish bermadi, qayta urinilmoqda...")
            await human_delay(1.0, 1.5)

    print(f"❌ [{step_name}] {MAX_RETRIES} urinishdan keyin ham to'g'ri bo'lmadi!")
    return False

# ============================================================
#  2CAPTCHA
# ============================================================

async def solve_image_captcha_2captcha(image_path: str) -> str | None:
    try:
        with open(image_path, "rb") as f:
            image_b64 = base64.b64encode(f.read()).decode("utf-8")

        async with httpx.AsyncClient(timeout=120) as client:
            print("📤 Captcha 2captcha.com ga yuborilmoqda...")
            res = await client.post("http://2captcha.com/in.php", data={
                "key": TWOCAPTCHA_API_KEY,
                "method": "base64",
                "body": image_b64,
                "json": 1
            })
            data = res.json()
            if data.get("status") != 1:
                print(f"❌ 2captcha xatosi: {data}")
                return None

            captcha_id = data["request"]
            print(f"⏳ Captcha ID: {captcha_id}, javob kutilmoqda...")

            for attempt in range(24):
                await asyncio.sleep(5)
                res = await client.get("http://2captcha.com/res.php", params={
                    "key": TWOCAPTCHA_API_KEY,
                    "action": "get",
                    "id": captcha_id,
                    "json": 1
                })
                data = res.json()
                if data.get("status") == 1:
                    print(f"✅ Captcha yechildi: {data['request']}")
                    return data["request"]
                if data.get("request") == "CAPCHA_NOT_READY":
                    print(f"⏳ Hali tayyor emas... ({(attempt+1)*5}s)")
                    continue
                print(f"❌ 2captcha xatosi: {data}")
                return None
    except Exception as e:
        print(f"❌ 2captcha xatosi: {e}")
        return None

def extract_json_object(raw: str) -> dict | None:
    """AI javobidan JSON obyektni ajratib oladi."""
    raw = raw.strip()
    if "```json" in raw:
        raw = raw.split("```json", 1)[1].split("```", 1)[0].strip()
    elif "```" in raw:
        raw = raw.split("```", 1)[1].split("```", 1)[0].strip()

    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end != -1 and end > start:
            try:
                return json.loads(raw[start:end + 1])
            except json.JSONDecodeError:
                return None
    return None


async def click_captcha_submit(page) -> bool:
    """Captcha sahifasidagi tasdiqlash tugmasini bosadi."""
    for sel in ['button:has-text("Submit")', 'button:has-text("Verify")',
                'button:has-text("Continue")', 'button[type="submit"]']:
        btn = page.locator(sel).first
        if await btn.count() > 0:
            await btn.scroll_into_view_if_needed()
            await human_delay(0.2, 0.45)
            await btn.hover()
            await human_delay(0.3, 0.7)
            await btn.click()
            return True
    return False


async def solve_grid_captcha_from_dom(page) -> bool:
    """Rasmdagi kabi katakli captcha DOM matnlar orqali yechiladi."""
    result = await page.evaluate("""
        () => {
            const bodyText = document.body.innerText || '';
            const targetMatch = bodyText.match(/select\\s+all\\s+boxes\\s+with\\s+number\\s+(\\d+)/i)
                || bodyText.match(/number\\s+(\\d+)/i);
            const target = targetMatch ? targetMatch[1] : null;
            if (!target) return { kind: 'none', target: null, indices: [], cells: [] };

            const tileButtons = Array.from(document.querySelectorAll('button.captcha-tile'));
            if (tileButtons.length) {
                const indices = [];
                for (let i = 0; i < tileButtons.length; i++) {
                    const el = tileButtons[i];
                    const style = window.getComputedStyle(el);
                    if (style.visibility === 'hidden' || style.display === 'none') continue;
                    const rect = el.getBoundingClientRect();
                    if (rect.width < 30 || rect.height < 30) continue;
                    const text = (el.innerText || el.textContent || '').replace(/\\D/g, '');
                    if (text !== target) continue;
                    if (el.getAttribute('aria-pressed') === 'true') continue;
                    indices.push(i);
                }
                return { kind: 'tiles', target, indices, cells: [] };
            }

            const visible = (el) => {
                const style = window.getComputedStyle(el);
                const rect = el.getBoundingClientRect();
                return style.visibility !== 'hidden'
                    && style.display !== 'none'
                    && rect.width >= 30
                    && rect.height >= 30
                    && rect.bottom >= 0
                    && rect.right >= 0
                    && rect.top <= window.innerHeight
                    && rect.left <= window.innerWidth;
            };

            const elements = Array.from(document.querySelectorAll('button, [role="button"], label, li'));
            const cells = [];
            const seen = new Set();

            for (const el of elements) {
                if (!visible(el)) continue;
                const text = (el.innerText || el.textContent || '').replace(/\\D/g, '');
                if (!/^\\d{3,6}$/.test(text)) continue;

                const rect = el.getBoundingClientRect();
                const area = rect.width * rect.height;
                if (area < 1200 || area > 50000) continue;

                const key = `${Math.round(rect.left / 4)}:${Math.round(rect.top / 4)}:${text}`;
                if (seen.has(key)) continue;
                seen.add(key);

                cells.push({
                    text,
                    x: rect.left + rect.width / 2,
                    y: rect.top + rect.height / 2,
                    selected: el.getAttribute('aria-pressed') === 'true'
                });
            }

            return { kind: 'legacy', target, indices: [], cells };
        }
    """)

    target = result.get("target")
    kind = result.get("kind")

    if not target or kind == "none":
        return False

    if kind == "tiles":
        indices = result.get("indices", [])
        need_sel = await page.evaluate(
            """(target) => {
                const tiles = Array.from(document.querySelectorAll('button.captcha-tile'));
                let need = 0, pressed = 0;
                for (const el of tiles) {
                    const t = (el.innerText || el.textContent || '').replace(/\\D/g, '');
                    if (t !== target) continue;
                    need++;
                    if (el.getAttribute('aria-pressed') === 'true') pressed++;
                }
                return { need, pressed };
            }""",
            target,
        )
        need = int(need_sel.get("need", 0))
        pressed = int(need_sel.get("pressed", 0))

        if need == 0:
            return False

        if not indices:
            if pressed >= need:
                print(f"Katakli captcha DOM: target={target}, barcha mos kataklar allaqachon tanlangan")
                return True
            return False

        print(f"Katakli captcha DOM orqali topildi: target={target}, bosiladigan kataklar={len(indices)}")
        tiles_loc = page.locator("button.captcha-tile")
        for index, dom_index in enumerate(indices, start=1):
            tile = tiles_loc.nth(dom_index)
            await tile.scroll_into_view_if_needed()
            await human_delay(0.12, 0.28)
            box = await tile.bounding_box()
            if box:
                cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
                await page.mouse.move(cx, cy, steps=random.randint(8, 15))
            await human_delay(0.12, 0.28)
            await tile.click()
            print(f"  {index}/{len(indices)} bosildi: {target} (scroll + click)")
            await human_delay(0.25, 0.55)

        selected_count = await page.evaluate(
            """(target) => {
                return Array.from(document.querySelectorAll('button.captcha-tile'))
                    .filter((el) => (el.innerText || el.textContent || '').replace(/\\D/g, '') === target)
                    .filter((el) => el.getAttribute('aria-pressed') === 'true')
                    .length;
            }""",
            target,
        )
        if selected_count and selected_count < need:
            print(f"Captcha ogohlantirish: kerak {need}, tanlangan {selected_count}")

        return True

    cells = result.get("cells", [])
    matching_cells = [cell for cell in cells if cell.get("text") == target]

    if not matching_cells:
        return False

    print(f"Katakli captcha DOM orqali topildi: target={target}, mos kataklar={len(matching_cells)}")
    for index, cell in enumerate(matching_cells, start=1):
        if cell.get("selected"):
            continue
        await page.mouse.move(cell["x"], cell["y"], steps=random.randint(8, 15))
        await human_delay(0.15, 0.35)
        await page.mouse.click(cell["x"], cell["y"])
        print(f"  {index}/{len(matching_cells)} bosildi: {target}")
        await human_delay(0.25, 0.55)

    selected_count = await page.evaluate(
        """(target) => {
            return Array.from(document.querySelectorAll('button.captcha-tile'))
                .filter((el) => (el.innerText || el.textContent || '').replace(/\\D/g, '') === target)
                .filter((el) => el.getAttribute('aria-pressed') === 'true')
                .length;
        }""",
        target,
    )
    if selected_count and selected_count < len(matching_cells):
        print(f"Captcha ogohlantirish: {len(matching_cells)} tadan {selected_count} tasi tanlandi")

    return True


async def solve_grid_captcha_with_ai(page) -> bool:
    """DOM yetarli bo'lmasa, katakli captcha screenshot orqali yechiladi."""
    if not OPENAI_API_KEY:
        return False

    screenshot_path = "captcha_grid.png"
    await page.screenshot(path=screenshot_path)
    with open(screenshot_path, "rb") as f:
        screenshot_b64 = base64.b64encode(f.read()).decode("utf-8")

    try:
        response = ai_client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You read visual grid captchas for a Playwright bot. "
                        "Return only JSON. Find the target number in the instruction "
                        "and the center coordinates of every tile that contains exactly that number. "
                        "Coordinates must be CSS pixel positions relative to the visible screenshot viewport."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": (
                                'Return this JSON shape only: '
                                '{"target":"822","cells":[{"x":52,"y":135},{"x":166,"y":135}]}'
                            ),
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/png;base64,{screenshot_b64}",
                                "detail": "high",
                            },
                        },
                    ],
                },
            ],
            max_tokens=400,
            temperature=0,
        )
    except Exception as e:
        print(f"Katakli captcha AI xatosi: {e}")
        return False

    data = extract_json_object(response.choices[0].message.content or "")
    cells = data.get("cells", []) if data else []
    if not cells:
        print("Katakli captcha AI orqali yechilmadi")
        return False

    print(f"Katakli captcha AI orqali topildi: target={data.get('target')}, mos kataklar={len(cells)}")
    for cell in cells:
        x = float(cell["x"])
        y = float(cell["y"])
        await page.mouse.move(x, y, steps=random.randint(8, 15))
        await human_delay(0.15, 0.35)
        await page.mouse.click(x, y)
        await human_delay(0.25, 0.55)

    return True


async def solve_grid_captcha(page) -> bool:
    """Rasmdagi kabi 'select all boxes with number' captcha uchun umumiy yechim."""
    instruction = page.locator('text=/select all boxes with number/i').first
    has_instruction = await instruction.count() > 0
    if not has_instruction:
        body_text = await page.locator("body").inner_text()
        has_instruction = "select all boxes with number" in body_text.lower()

    if not has_instruction:
        return False

    print("Katakli captcha aniqlandi...")
    if await solve_grid_captcha_from_dom(page):
        return True

    return await solve_grid_captcha_with_ai(page)


# ============================================================
#  SAHIFA HANDLERLARI
# ============================================================

async def handle_captcha_page(page):
    print("🧩 Captcha sahifasi aniqlandi...")
    await human_delay(1.5, 2.5)

    if await solve_grid_captcha(page):
        password_input = page.locator('input[type="password"], input[placeholder*="password"], input[name="password"]').first
        if await password_input.count() > 0:
            print("Captcha sahifasida parol yozilmoqda...")
            await human_type(page, 'input[type="password"], input[placeholder*="password"], input[name="password"]', PASSWORD)
            await human_delay(0.5, 1.0)
        else:
            print("Captcha sahifasida parol maydoni topilmadi")

        await click_captcha_submit(page)
        await page.wait_for_load_state("networkidle")
        await human_delay(1.5, 2.5)
        print(f"Katakli captchadan keyin URL: {page.url}")
        return True

    captcha_selectors = [
        'canvas', 'img[src*="captcha"]', 'img[alt*="captcha"]',
        'img[alt*="CAPTCHA"]', '.captcha-image img', '#captcha-image',
    ]
    captcha_loc = None
    for sel in captcha_selectors:
        loc = page.locator(sel).first
        if await loc.count() > 0:
            captcha_loc = loc
            break

    if captcha_loc:
        await captcha_loc.hover()
        await human_delay(0.3, 0.5)
        await captcha_loc.screenshot(path="captcha_img.png")
    else:
        await page.screenshot(path="captcha_img.png", clip={"x": 480, "y": 550, "width": 480, "height": 140})

    captcha_text = await solve_image_captcha_2captcha("captcha_img.png")
    if not captcha_text:
        print("❌ Captcha yechilmadi!")
        return False

    input_selectors = [
        'input[placeholder*="code"]', 'input[placeholder*="Code"]',
        'input[placeholder*="captcha"]', 'input[placeholder*="A3B7K"]',
        'input[type="text"]', 'input[name="captcha"]',
    ]
    for sel in input_selectors:
        loc = page.locator(sel).first
        if await loc.count() > 0:
            await human_type(page, sel, captcha_text)
            await human_delay(0.5, 1.0)
            break

    await click_captcha_submit(page)

    await page.wait_for_load_state("networkidle")
    await human_delay(1.5, 2.5)
    print(f"📄 Captchadan keyin URL: {page.url}")
    return True


async def fill_identity_page(page):
    """Identity sahifasini to'ldiradi va AI bilan tekshiradi."""
    if await page.locator('text="VISA APPLICATION PROCESS"').count() > 0:
        print("Visa application process sahifasi aniqlandi...")
        step2_indicator = page.locator('button[aria-label="Show step 2"]').first
        if await step2_indicator.count() > 0:
            await step2_indicator.hover()
            await human_delay(0.2, 0.4)
            await step2_indicator.click()
            await human_delay(0.8, 1.2)

        book_btn = page.locator('button:has-text("Book Now")').first
        if await book_btn.count() > 0:
            await book_btn.hover()
            await human_delay(0.3, 0.6)
            await book_btn.click()
            await human_delay(0.8, 1.2)

            if await solve_grid_captcha(page):
                await click_captcha_submit(page)

            await page.wait_for_load_state("networkidle")
            await human_delay(1.0, 1.5)
            print(f"Visa processdan keyin URL: {page.url}")
            return page

        print("Visa process sahifasida Book Now tugmasi topilmadi")
        return page

    print("\n" + "="*50)
    print("📝 IDENTITY SAHIFASI TO'LDIRILMOQDA...")
    print("="*50)
    await human_delay(1.5, 2.5)

    # --- 1. Personal Info ---
    print("\n--- PERSONAL INFORMATION ---")

    print("👤 Full name...")
    await human_type(page, 'input[placeholder*="John Doe"], input[name*="name"], input[id*="name"]', USER_DATA["full_name"])
    await human_delay(0.8, 1.5)

    print("📅 Date of birth...")
    try:
        d, m, y = USER_DATA["dob"].split(".")
        dob_input = page.locator('input[type="date"]').first
        if await dob_input.count() > 0:
            await dob_input.hover()
            await human_delay(0.2, 0.5)
            await dob_input.click()
            await human_delay(0.3, 0.6)
            await page.keyboard.press("Control+a")
            await human_delay(0.1, 0.2)
            await human_key_type(page, f"{d}{m}{y}")
            await human_delay(0.1, 0.3)
            await page.keyboard.press("Tab")
            print(f"✅ DOB: {d}.{m}.{y}")
    except Exception as e:
        print(f"⚠️ DOB xatosi: {e}")
    await human_delay(0.5, 1.0)

    print("⚧ Gender...")
    try:
        select_el = page.locator('select').first
        if await select_el.count() > 0:
            await select_el.hover()
            await human_delay(0.3, 0.6)
            await select_el.click()
            await human_delay(0.4, 0.8)
            await select_el.select_option(label=USER_DATA["gender"])
            await human_delay(0.3, 0.6)
            await select_el.hover()
            await human_delay(0.1, 0.3)
            print("✅ Gender tanlandi")
    except Exception as e:
        print(f"⚠️ Gender xatosi: {e}")
    await human_delay(0.5, 1.0)

    print("🌍 Nationality...")
    await human_type(page, 'input[placeholder*="United States"], input[name*="nation"], input[id*="nation"]', USER_DATA["nationality"])
    await human_delay(0.8, 1.2)

    print("👨‍👩‍👧‍👦 Household members...")
    try:
        household_num = USER_DATA["household"]

        picker_trigger = page.locator('button:has(i.ri-group-line)').first
        if await picker_trigger.count() > 0:
            await picker_trigger.hover()
            await human_delay(0.2, 0.5)
            await picker_trigger.click()
            await human_delay(0.8, 1.2)
        else:
            picker_trigger = page.locator('button:has-text("person"), button:has-text("people")').first
            if await picker_trigger.count() > 0:
                await picker_trigger.hover()
                await human_delay(0.2, 0.5)
                await picker_trigger.click()
                await human_delay(0.8, 1.2)

        num_btn = page.locator(f'button:text-is("{household_num}")').first
        if await num_btn.count() > 0:
            await num_btn.hover()
            await human_delay(0.2, 0.5)
            await num_btn.click()
            print(f"✅ Household {household_num} tanlandi")
        else:
            print(f"⚠️ Household {household_num} tugmasi topilmadi")
    except Exception as e:
        print(f"⚠️ Household xatosi: {e}")
    await human_delay(0.5, 1.0)

    # AI tekshiruv: Personal Info
    personal_expected = {
        "full_name": USER_DATA["full_name"],
        "date_of_birth": USER_DATA["dob"],
        "gender": USER_DATA["gender"],
        "nationality": USER_DATA["nationality"],
        "household_members": USER_DATA["household"],
    }
    await verify_step(page, "personal_info", personal_expected)

    # --- 2. Document Upload ---
    print("\n--- DOCUMENT UPLOAD ---")
    doc_section = page.locator('text=Document Upload').first
    if await doc_section.count() > 0:
        await doc_section.hover()
        await human_delay(0.2, 0.5)
        await doc_section.click()
        await human_delay(0.8, 1.5)

    print("🪪 Passport number...")
    await human_type(page, 'input[placeholder*="A12345678"], input[name*="passport"], input[id*="passport"]', USER_DATA["passport_number"])
    await human_delay(0.8, 1.2)

    print("📅 Issue date...")
    try:
        d, m, y = USER_DATA["issue_date"].split(".")
        all_dates = page.locator('input[type="date"]')
        total = await all_dates.count()
        if total >= 2:
            issue_input = all_dates.nth(1)
            await issue_input.hover()
            await human_delay(0.2, 0.5)
            await issue_input.click()
            await human_delay(0.3, 0.6)
            await page.keyboard.press("Control+a")
            await human_delay(0.1, 0.2)
            await human_key_type(page, f"{d}{m}{y}")
            await human_delay(0.1, 0.3)
            await page.keyboard.press("Tab")
        print(f"✅ Issue date: {d}.{m}.{y}")
    except Exception as e:
        print(f"⚠️ Issue date xatosi: {e}")
    await human_delay(0.5, 1.0)

    print("📅 Expiry date...")
    try:
        d, m, y = USER_DATA["expiry_date"].split(".")
        all_dates = page.locator('input[type="date"]')
        total = await all_dates.count()
        if total >= 3:
            expiry_input = all_dates.nth(2)
            await expiry_input.hover()
            await human_delay(0.2, 0.5)
            await expiry_input.click()
            await human_delay(0.3, 0.6)
            await page.keyboard.press("Control+a")
            await human_delay(0.1, 0.2)
            await human_key_type(page, f"{d}{m}{y}")
            await human_delay(0.1, 0.3)
            await page.keyboard.press("Tab")
        print(f"✅ Expiry date: {d}.{m}.{y}")
    except Exception as e:
        print(f"⚠️ Expiry date xatosi: {e}")
    await human_delay(0.5, 1.0)

    print("📸 Passport photo yuklanmoqda...")
    upload_area = page.locator('label:has(input[type="file"]), [class*="upload"], [class*="dropzone"]').first
    if await upload_area.count() > 0:
        await upload_area.hover()
        await human_delay(0.3, 0.6)
    file_input = page.locator('input[type="file"]').first
    if await file_input.count() > 0:
        await file_input.set_input_files(USER_DATA["passport_photo"])
        print("✅ Rasm yuklandi")
    await human_delay(1.0, 2.0)

    # AI tekshiruv: Document Upload
    doc_expected = {
        "passport_number": USER_DATA["passport_number"],
        "issue_date": USER_DATA["issue_date"],
        "expiry_date": USER_DATA["expiry_date"],
        "passport_photo": "(rasm yuklangan bo'lishi kerak - thumbnail ko'rinishi kerak)",
    }
    await verify_step(page, "document_upload", doc_expected)

    # --- 3. Profile Registration ---
    print("\n--- PROFILE REGISTRATION ---")
    profile_section = page.locator('text=Profile Registration').first
    if await profile_section.count() > 0:
        await profile_section.hover()
        await human_delay(0.2, 0.5)
        await profile_section.click()
        await human_delay(0.8, 1.5)

    print("🔤 Username...")
    await human_type(page, 'input[placeholder*="username"], input[name*="username"], input[id*="username"]', USER_DATA["username"])
    await human_delay(0.8, 1.2)

    print("🔑 Create password...")
    await human_type(page, 'input[placeholder*="Min 6"], input[name*="password"]:not([name*="confirm"])', USER_DATA["new_password"])
    await human_delay(0.5, 1.0)

    print("🔑 Confirm password...")
    await human_type(page, 'input[placeholder*="Repeat"], input[name*="confirm"]', USER_DATA["new_password"])
    await human_delay(0.8, 1.5)

    print("☑️ Terms checkbox...")
    try:
        checkbox_label = page.locator('label:has(input[type="checkbox"])').first
        if await checkbox_label.count() > 0:
            await checkbox_label.hover()
            await human_delay(0.2, 0.5)
            await checkbox_label.click()
            print("✅ Checkbox belgilandi")
        else:
            checkbox = page.locator('input[type="checkbox"]').first
            if await checkbox.count() > 0:
                await checkbox.hover()
                await human_delay(0.2, 0.5)
                await checkbox.click()
                print("✅ Checkbox belgilandi")
    except Exception as e:
        print(f"⚠️ Checkbox xatosi: {e}")
    await human_delay(0.5, 1.0)

    # AI tekshiruv: Profile Registration
    profile_expected = {
        "username": USER_DATA["username"],
        "password": "(yashirin, lekin to'ldirilgan bo'lishi kerak - 'Passwords do not match' xatosi bo'lmasligi kerak)",
        "confirm_password": "(yashirin, password bilan bir xil - 'Passwords do not match' xatosi bo'lmasligi kerak)",
        "terms_checkbox": "belgilangan (yashil/ko'k rangli)",
    }
    await verify_step(page, "profile_registration", profile_expected)

    # --- 4. Video Verification ---
    print("\n--- VIDEO VERIFICATION ---")
    video_section = page.locator('text=Video Verification').first
    if await video_section.count() > 0:
        await video_section.hover()
        await human_delay(0.2, 0.5)
        await video_section.click()
        await human_delay(0.8, 1.5)

        open_cam_btn = page.locator('button:has-text("Open Camera")').last
        if await open_cam_btn.count() > 0:
            await open_cam_btn.hover()
            await human_delay(0.3, 0.6)
            await open_cam_btn.click()
            print("📹 Kamera ochildi...")
            await human_delay(2.0, 3.0)

            start_rec_btn = page.locator('button:has-text("Start Recording")')
            if await start_rec_btn.count() > 0:
                await start_rec_btn.hover()
                await human_delay(0.3, 0.6)
                await start_rec_btn.click()
                print("🔴 Video yozuv boshlandi (30 soniya)...")
                await asyncio.sleep(32)
                print("✅ Video yozuv tugadi!")
                await human_delay(1.0, 2.0)

    # AI yakuniy tekshiruv - hamma narsa to'liqmi
    print("\n--- YAKUNIY TEKSHIRUV ---")
    final_expected = {
        "sahifa": "Identity Verification sahifasi",
        "personal_info_section": "yashil checkmark belgisi bo'lishi kerak (to'ldirilgan)",
        "document_upload_section": "yashil checkmark belgisi bo'lishi kerak (to'ldirilgan)",
        "profile_registration_section": "yashil checkmark belgisi bo'lishi kerak (to'ldirilgan)",
        "video_verification_section": "yashil checkmark belgisi bo'lishi kerak (to'ldirilgan)",
        "xato_xabarlari": "hech qanday qizil xato matni ko'rinmasligi kerak",
    }
    final_ok = await verify_step(page, "final_check", final_expected)

    if not final_ok:
        print("⚠️ Yakuniy tekshiruvda muammolar topildi, lekin davom etamiz...")

    # --- Continue tugmasi ---
    print("\n🖱️ Continue bosilmoqda...")
    for sel in ['button:has-text("Continue")', 'button:has-text("Next")',
                'button:has-text("Submit")', 'button[type="submit"]']:
        btn = page.locator(sel)
        if await btn.count() > 0:
            await btn.hover()
            await human_delay(0.4, 0.8)
            await btn.click()
            break

    await page.wait_for_load_state("networkidle")
    await human_delay(2.0, 3.0)
    print(f"\n✅ Identity to'ldirildi! URL: {page.url}")
    return page


def send_otp_email(otp_code, to_email=None):
    """Gmail SMTP orqali OTP kodni emailga yuboradi."""
    if not IMAP_EMAIL or not IMAP_APP_PASSWORD:
        print("⚠️ SMTP credentials sozlanmagan")
        return False

    to_addr = to_email or IMAP_EMAIL
    try:
        msg = MIMEMultipart()
        msg["From"] = IMAP_EMAIL
        msg["To"] = to_addr
        msg["Subject"] = "Your Verification Code"

        body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
            <h2 style="color: #6c63ff;">Identity Verification</h2>
            <p>Your one-time verification code is:</p>
            <div style="background: #f4f4f8; border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0;">
                <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #6c63ff;">{otp_code}</span>
            </div>
            <p style="color: #888; font-size: 13px;">This code expires in 5 minutes. Do not share it with anyone.</p>
        </div>
        """
        msg.attach(MIMEText(body, "html"))

        server = smtplib.SMTP_SSL("smtp.gmail.com", 465)
        server.login(IMAP_EMAIL, IMAP_APP_PASSWORD)
        server.sendmail(IMAP_EMAIL, to_addr, msg.as_string())
        server.quit()
        print(f"✅ OTP email yuborildi: {to_addr}")
        return True
    except Exception as e:
        print(f"❌ Email yuborishda xato: {e}")
        return False


def get_email_body(msg):
    """Email xabardan text body ni ajratib oladi (multipart va oddiy)."""
    body = ""
    if msg.is_multipart():
        for part in msg.walk():
            content_type = part.get_content_type()
            if content_type == "text/plain":
                try:
                    payload = part.get_payload(decode=True)
                    if payload:
                        body += payload.decode("utf-8", errors="ignore")
                except Exception:
                    pass
            elif content_type == "text/html" and not body:
                try:
                    payload = part.get_payload(decode=True)
                    if payload:
                        body += payload.decode("utf-8", errors="ignore")
                except Exception:
                    pass
    else:
        try:
            payload = msg.get_payload(decode=True)
            if payload:
                body = payload.decode("utf-8", errors="ignore")
        except Exception:
            pass
    return body


def fetch_otp_from_email(timeout=60, poll_interval=5):
    """Gmail IMAP orqali emaildan 6 xonali OTP kodni oladi.
    
    Oxirgi 2 daqiqa ichida kelgan emaillardan qidiradi.
    Polling: har poll_interval soniyada tekshiradi, max timeout soniya kutadi.
    """
    if not IMAP_EMAIL or not IMAP_APP_PASSWORD:
        print("⚠️ IMAP credentials sozlanmagan (.env da IMAP_EMAIL/IMAP_APP_PASSWORD)")
        return None

    print(f"📧 Emaildan OTP kutilmoqda... (max {timeout}s)")
    start = time.time()
    cutoff_time = time.time() - 120  # faqat oxirgi 2 daqiqadagi emaillar

    while time.time() - start < timeout:
        try:
            mail = imaplib.IMAP4_SSL("imap.gmail.com")
            mail.login(IMAP_EMAIL, IMAP_APP_PASSWORD)
            mail.select("INBOX")

            _, data = mail.search(None, "ALL")
            all_ids = data[0].split()

            for mid in reversed(all_ids[-15:]):
                _, msg_data = mail.fetch(mid, "(RFC822)")
                raw_email = msg_data[0][1]
                msg = email_lib.message_from_bytes(raw_email)

                date_str = msg.get("Date", "")
                try:
                    msg_time = parsedate_to_datetime(date_str).timestamp()
                except Exception:
                    msg_time = time.time()

                if msg_time < cutoff_time:
                    continue

                body = get_email_body(msg)
                match = re.search(r'\b(\d{6})\b', body)
                if match:
                    otp = match.group(1)
                    print(f"✅ OTP emaildan topildi: {otp}")
                    mail.logout()
                    return otp

            mail.logout()
        except imaplib.IMAP4.error as e:
            print(f"⚠️ IMAP xato: {e}")
        except Exception as e:
            print(f"⚠️ Email tekshirishda xato: {e}")

        elapsed = int(time.time() - start)
        print(f"   ⏳ OTP hali kelmagan... ({elapsed}s / {timeout}s)")
        time.sleep(poll_interval)

    print("❌ OTP emaildan topilmadi (timeout)")
    return None


async def handle_appointment_slot_page(page) -> bool:
    """Appointment slot selection panelini to'ldiradi."""
    if await page.locator('text="Book New Appointment - Slot"').count() == 0:
        return False

    print("Appointment slot selection sahifasi aniqlandi...")
    calendar_btn = page.locator('button[aria-label="Open calendar"]').first
    if await calendar_btn.count() > 0:
        await calendar_btn.hover()
        await human_delay(0.2, 0.4)
        await calendar_btn.click()
        await human_delay(0.4, 0.8)
        available_day = page.locator('button[data-available="true"]').first
        if await available_day.count() > 0:
            day_text = await available_day.inner_text()
            await available_day.hover()
            await human_delay(0.2, 0.4)
            await available_day.click()
            print(f"Appointment date tanlandi: yashil kun {day_text.strip()}")
    else:
        await page.evaluate("""() => {
            const input = document.querySelector('input[name="appointmentDate"]');
            if (input) {
                input.value = '2026-05-19';
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }""")
    await human_delay(0.4, 0.8)

    slot_select = page.locator('select[name="appointmentSlot"]').first
    if await slot_select.count() > 0:
        await slot_select.hover()
        await human_delay(0.2, 0.4)
        await slot_select.select_option(label="09:00-09:20")
        await human_delay(0.4, 0.8)
        print("Slot tanlandi: 09:00-09:20")
    else:
        slot_button = page.locator('button:has-text("--Select--")').last
        if await slot_button.count() > 0:
            await slot_button.hover()
            await human_delay(0.2, 0.4)
            await slot_button.click()
            await human_delay(0.4, 0.8)
            first_slot = page.locator('button[data-available="true"]').first
            if await first_slot.count() > 0:
                slot_text = await first_slot.inner_text()
                await first_slot.hover()
                await human_delay(0.2, 0.4)
                await first_slot.click()
                await human_delay(0.4, 0.8)
                print(f"Slot tanlandi: {slot_text.strip()}")
        else:
            print("Appointment Slot select topilmadi")

    submit_btn = page.locator('button:has-text("Submit"), button[type="submit"]').first
    if await submit_btn.count() > 0:
        await submit_btn.hover()
        await human_delay(0.3, 0.7)
        await submit_btn.click()

    await page.wait_for_load_state("networkidle")
    await human_delay(1.0, 1.5)
    if await handle_consent_page(page):
        return True

    await human_delay(0.5, 1.0)
    print(f"Appointment slot tugadi! URL: {page.url}")
    return True


async def handle_consent_page(page) -> bool:
    """Consent panelida rozilik tugmasini bosadi."""
    agree_btn = page.locator('button:has-text("I agree to provide my consent")').first
    if await agree_btn.count() == 0:
        return False

    print("Consent panel sahifasi aniqlandi...")
    await agree_btn.hover()
    await human_delay(0.3, 0.7)
    await agree_btn.click()
    await page.wait_for_load_state("networkidle")
    await human_delay(1.0, 1.5)
    if await handle_applicant_selection_page(page):
        return True

    print(f"Consent panel tugadi! URL: {page.url}")
    return True


async def handle_applicant_selection_page(page) -> bool:
    """Applicant selection panelini to'ldiradi."""
    if await page.locator('text="Book New Appointment -"').count() == 0:
        return False
    if await page.locator('text="Applicant Selection"').count() == 0:
        return False

    print("Applicant selection sahifasi aniqlandi...")
    file_input = page.locator('input[type="file"]').first
    passport_photo = USER_DATA.get("passport_photo", "")
    if await file_input.count() > 0 and passport_photo and os.path.exists(passport_photo):
        await file_input.set_input_files(passport_photo)
        await human_delay(0.8, 1.2)
        print("Applicant photo yuklandi")
    else:
        print("Applicant photo topilmadi yoki file input yo'q")

    understood_btn = page.locator('button:has-text("Understood")').first
    if await understood_btn.count() > 0:
        await understood_btn.hover()
        await human_delay(0.3, 0.7)
        await understood_btn.click()
        await human_delay(0.8, 1.2)

    otp_code = await page.evaluate("localStorage.getItem('current_otp')")
    if otp_code:
        otp_input = page.locator('input[name="otp"]').first
        if await otp_input.count() > 0:
            await human_type(page, 'input[name="otp"]', otp_code)
            await human_delay(0.5, 1.0)
            print(f"Applicant OTP kiritildi: {otp_code}")

    for label in ["Select Travel Date", "Select Intended Date Of Arrival", "Select Intended Date Of Departure"]:
        btn = page.locator(f'button[aria-label="{label}"]').first
        if await btn.count() > 0:
            await btn.hover()
            await human_delay(0.2, 0.4)
            await btn.click()
            await human_delay(0.3, 0.6)

    applicant = page.locator('input[name="applicant"]').first
    if await applicant.count() > 0:
        await applicant.check()
        await human_delay(0.3, 0.6)

    submit_btn = page.locator('button:has-text("Submit"), button[type="submit"]').last
    if await submit_btn.count() > 0:
        await submit_btn.hover()
        await human_delay(0.3, 0.7)
        await submit_btn.click()

    await page.wait_for_load_state("networkidle")
    await human_delay(1.0, 1.5)
    if await handle_liveness_detection_page(page):
        return True

    if await handle_service_cards_page(page):
        return True

    await human_delay(0.5, 1.0)
    print(f"Applicant selection tugadi! URL: {page.url}")
    return True


async def handle_liveness_detection_page(page) -> bool:
    """Liveness Detection disclaimer va camera ekranini ochadi."""
    if await page.locator('text="Liveness Detection"').count() == 0:
        return False

    print("Liveness detection sahifasi aniqlandi...")
    accept_btn = page.locator('button:has-text("Accept")').first
    if await accept_btn.count() > 0:
        await accept_btn.hover()
        await human_delay(0.3, 0.7)
        await accept_btn.click()
        await human_delay(4.0, 4.8)

    camera_visible = await page.locator('text="Great, don\'t move the device"').count() > 0
    print(f"Liveness camera holati: {'ochildi' if camera_visible else 'tekshirilmadi'}")
    if await handle_service_cards_page(page):
        return True
    return True


async def handle_service_cards_page(page) -> bool:
    """Livenessdan keyingi service kartalarini skip qilib bookingni yakunlaydi."""
    if await page.locator('text="Premium Lounge"').count() == 0 and await page.locator('text="Order Summary"').count() == 0:
        return False

    print("Service kartalari sahifasi aniqlandi...")
    for _ in range(8):
        skip_btn = page.locator('button:has-text("Skip")').first
        if await skip_btn.count() == 0:
            break
        await skip_btn.hover()
        await human_delay(0.2, 0.4)
        await skip_btn.click()
        await human_delay(0.5, 0.9)

    book_btn = page.locator('button:has-text("Book Appointment")').first
    if await book_btn.count() > 0:
        await book_btn.hover()
        await human_delay(0.3, 0.7)
        await book_btn.click()
        await human_delay(0.8, 1.2)

    accept_btn = page.locator('button:has-text("Accept")').first
    if await accept_btn.count() > 0:
        await accept_btn.hover()
        await human_delay(0.3, 0.7)
        await accept_btn.click()
        await human_delay(1.0, 1.5)

    for label in ["Download Appointment", "Download Application"]:
        btn = page.locator(f'button:has-text("{label}")').first
        if await btn.count() > 0:
            await btn.hover()
            await human_delay(0.2, 0.4)
            await btn.click()
            await human_delay(0.4, 0.8)

    print("Booking success/download panel tugadi")
    return True


async def handle_otp_page(page):
    """OTP sahifasini to'ldiradi - localStorage'dan OTP o'qib, emailga yuborib, kiritadi."""
    print("\nOTP sahifasi to'ldirilmoqda...")
    await human_delay(1.0, 2.0)

    if await handle_applicant_selection_page(page):
        return True

    if await handle_liveness_detection_page(page):
        return True

    if await handle_consent_page(page):
        return True

    if await handle_appointment_slot_page(page):
        return True

    if await page.locator('text="Appointment For"').count() > 0:
        print("Appointment panel sahifasi aniqlandi...")
        selections = [
            ('select[name="category"]', "Normal"),
            ('select[name="location"]', "Tashkent"),
            ('select[name="visaType"]', "National Visa"),
            ('select[name="visaSubType"]', "TOURISM VISA"),
        ]

        for selector, value in selections:
            loc = page.locator(selector).first
            if await loc.count() > 0:
                await loc.hover()
                await human_delay(0.2, 0.4)
                await loc.select_option(label=value)
                await human_delay(0.4, 0.8)
                print(f"Tanlandi: {value}")
            else:
                print(f"Select topilmadi: {selector}")

        individual = page.locator('input[name="appointmentFor"][value="Individual"]').first
        if await individual.count() > 0:
            await individual.check()

        submit_btn = page.locator('button:has-text("Submit"), button[type="submit"]').first
        if await submit_btn.count() > 0:
            await submit_btn.hover()
            await human_delay(0.3, 0.7)
            await submit_btn.click()

        await page.wait_for_load_state("networkidle")
        await human_delay(1.0, 1.5)
        if await handle_appointment_slot_page(page):
            return True

        await human_delay(0.5, 1.0)
        print(f"Appointment panel tugadi! URL: {page.url}")
        return True

    otp_code = await page.evaluate("localStorage.getItem('current_otp')")
    if otp_code:
        print(f"📋 OTP localStorage'dan o'qildi: {otp_code}")
        send_otp_email(otp_code)
    else:
        print("⚠️ localStorage'da OTP topilmadi, IMAP dan qidirilmoqda...")
        otp_code = fetch_otp_from_email(timeout=60, poll_interval=5)
        if not otp_code:
            print("⚠️ OTP topilmadi, fallback: 123456")
            otp_code = "123456"

    await human_delay(1.0, 2.0)
    otp_inputs = page.locator('input[type="text"], input[type="tel"], input[type="number"]')
    count = await otp_inputs.count()

    if count >= 6:
        for i in range(6):
            inp = otp_inputs.nth(i)
            await inp.hover()
            await human_delay(0.15, 0.35)
            await inp.click()
            await human_delay(0.1, 0.3)
            await human_key_type(page, otp_code[i])
            await human_delay(0.12, 0.3)
        print(f"✅ OTP kiritildi: {otp_code}")
    elif count >= 1:
        await human_type(page, 'input[type="text"]', otp_code)
        print(f"✅ OTP kiritildi: {otp_code}")

    await human_delay(1.0, 2.0)

    for sel in ['button:has-text("Verify")', 'button:has-text("Submit")',
                'button:has-text("Confirm")', 'button[type="submit"]']:
        btn = page.locator(sel)
        if await btn.count() > 0:
            await btn.hover()
            await human_delay(0.3, 0.7)
            await btn.click()
            break

    await page.wait_for_load_state("networkidle")
    await human_delay(2.0, 3.0)
    print(f"✅ OTP sahifasi tugadi! URL: {page.url}")

    # AI tekshiruv
    otp_expected = {"otp_code": f"{otp_code} (6 ta input maydoniga kiritilgan bo'lishi kerak)"}
    await verify_step(page, "otp_verification", otp_expected)

    success_visible = (
        await page.locator('text="Registration Successful!"').count() > 0
        or await page.locator('text="Success!"').count() > 0
    )
    otp_verified = await page.evaluate("""
        () => {
            try {
                const data = JSON.parse(localStorage.getItem('auth_data_v1') || '{}');
                return Boolean(data.otpVerified);
            } catch {
                return false;
            }
        }
    """)
    return success_visible or otp_verified


async def login(page):
    print("\n🌐 Saytga kirilmoqda...")
    await page.goto(LOGIN_URL)
    await page.wait_for_load_state("networkidle")
    await human_delay(1.5, 3.0)

    print("📧 Email yozilmoqda...")
    await human_type(page, 'input[type="email"], input[placeholder*="email"]', EMAIL)
    await human_delay(0.8, 1.5)

    print("🔑 Parol yozilmoqda...")
    has_visible_password = await page.evaluate("""() => {
        return Array.from(document.querySelectorAll('input[type="password"], input[placeholder*="password"]'))
            .some((input) => {
                const rect = input.getBoundingClientRect();
                const style = window.getComputedStyle(input);
                return input.getAttribute('aria-hidden') !== 'true'
                    && style.display !== 'none'
                    && style.visibility !== 'hidden'
                    && rect.width > 30
                    && rect.height > 20;
            });
    }""")
    if has_visible_password:
        await human_type(page, 'input[type="password"]:visible, input[placeholder*="password"]:visible', PASSWORD)
        await human_delay(1.0, 2.0)
    else:
        print("Parol maydoni ko'rinmaydi, o'tkazib yuborildi")
        await page.evaluate("""(password) => {
            const input = document.querySelector('input[type="password"]');
            if (input) {
                input.value = password;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }""", PASSWORD)

    # AI tekshiruv: Login
    login_expected = {"email": EMAIL}
    await verify_step(page, "login_form", login_expected)

    print("🖱️ Sign In bosilmoqda...")
    button = page.locator('button[type="submit"], button:has-text("Verify"), button:has-text("Sign In")').first
    await button.hover()
    await human_delay(0.4, 0.9)
    await button.click()

    await page.wait_for_load_state("networkidle")
    await human_delay(1.5, 2.5)
    print(f"📄 Login keyin URL: {page.url}")

    if "/captcha" in page.url:
        success = await handle_captcha_page(page)
        if not success:
            return None

    if "/identity" in page.url:
        page = await fill_identity_page(page)

    if "/otp" in page.url:
        otp_ok = await handle_otp_page(page)
        if otp_ok:
            await send_registration_to_telegram(page)
        else:
            print("Telegramga yuborilmadi: OTP yakuniy muvaffaqiyat tasdiqlanmadi")

    print(f"\n✅ Login jarayoni tugadi! URL: {page.url}")
    await page.screenshot(path="login_result.png")
    return page


async def main():
    print("🤖 AI-powered Bot ishga tushdi!")
    print(f"🔑 OpenAI API: {'✅ Sozlangan' if OPENAI_API_KEY and OPENAI_API_KEY != 'your-openai-api-key-here' else '❌ Sozlanmagan (.env ga OPENAI_API_KEY qo\'shing)'}")
    print(f"🧩 2Captcha API: {'✅ Sozlangan' if TWOCAPTCHA_API_KEY else '❌ Sozlanmagan'}")

    # Fake video tayyorlash
    y4m_path = prepare_fake_video()
    if y4m_path:
        print(f"📹 Fake kamera: ✅ {os.path.basename(FAKE_VIDEO_PATH)} -> {os.path.basename(y4m_path)}")
    else:
        print("📹 Fake kamera: ❌ O'chirilgan (haqiqiy kamera ishlatiladi)")
    print()

    # Browser launch argumentlari
    launch_args = [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
    ]
    if y4m_path:
        launch_args.append(f"--use-file-for-fake-video-capture={y4m_path}")

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=False,
            slow_mo=50,
            args=launch_args,
        )
        context = await browser.new_context(
            permissions=["camera", "microphone"],
        )
        page = await context.new_page()

        page = await login(page)
        if not page:
            print("❌ Jarayon muvaffaqiyatsiz!")
            await context.close()
            await browser.close()
            return

        print("\n" + "="*50)
        print("🎉 BARCHA JARAYONLAR MUVAFFAQIYATLI TUGADI!")
        print("="*50)

        print("\n⏸️ Brauzerni yopish uchun Enter bosing...")
        input()
        await context.close()
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
