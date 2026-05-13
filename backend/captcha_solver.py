import asyncio
import anthropic
import base64
import re
import httpx

# === SOZLAMALAR ===
TWOCAPTCHA_API_KEY = "YOUR_2CAPTCHA_API_KEY"  # 2captcha.com dan oling

# ─────────────────────────────────────────
# 1. MATEMATIK CAPTCHA (2+2=?, 5*3=?)
# ─────────────────────────────────────────
def solve_math_captcha(text: str) -> str | None:
    """Oddiy matematik savolni hal qiladi"""
    text = text.strip()
    match = re.search(r'(\d+)\s*([+\-*/x×])\s*(\d+)', text)
    if match:
        a, op, b = int(match.group(1)), match.group(2), int(match.group(3))
        if op == '+':   return str(a + b)
        if op == '-':   return str(a - b)
        if op in ('*', 'x', '×'): return str(a * b)
        if op == '/':   return str(a // b)
    return None

# ─────────────────────────────────────────
# 2. RASM CAPTCHA (Claude Vision API)
# ─────────────────────────────────────────
async def solve_image_captcha(image_path: str) -> str | None:
    """Rasmdan matnni o'qiydi — Claude Vision API"""
    try:
        with open(image_path, "rb") as f:
            image_data = base64.standard_b64encode(f.read()).decode("utf-8")

        client = anthropic.Anthropic()
        message = client.messages.create(
            model="claude-opus-4-5",
            max_tokens=50,
            messages=[{
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/png",
                            "data": image_data,
                        },
                    },
                    {
                        "type": "text",
                        "text": "Bu captcha rasmidagi matnni faqat o'qib ber. Faqat matnni yoz, boshqa hech narsa yozma."
                    }
                ],
            }]
        )
        return message.content[0].text.strip()
    except Exception as e:
        print(f"❌ Image captcha xatosi: {e}")
        return None

# ─────────────────────────────────────────
# 3. CHECKBOX CAPTCHA ("Men robot emasman")
# ─────────────────────────────────────────
async def solve_checkbox_captcha(page) -> bool:
    """Checkbox captchani bosadi"""
    try:
        selectors = [
            'input[type="checkbox"]',
            '.recaptcha-checkbox',
            '#checkbox',
            '[aria-label*="robot"]',
            '[aria-label*="human"]',
        ]
        for sel in selectors:
            el = await page.query_selector(sel)
            if el:
                await asyncio.sleep(0.5)
                await el.click()
                print("✅ Checkbox bosildi")
                return True
        return False
    except Exception as e:
        print(f"❌ Checkbox xatosi: {e}")
        return False

# ─────────────────────────────────────────
# 4. GOOGLE reCAPTCHA (2captcha.com)
# ─────────────────────────────────────────
async def solve_recaptcha(site_key: str, page_url: str) -> str | None:
    """Google reCAPTCHA v2 ni 2captcha.com orqali hal qiladi"""
    try:
        async with httpx.AsyncClient() as client:
            # Captcha yuborish
            print("📤 reCAPTCHA 2captcha.com ga yuborilmoqda...")
            res = await client.post("http://2captcha.com/in.php", data={
                "key": TWOCAPTCHA_API_KEY,
                "method": "userrecaptcha",
                "googlekey": site_key,
                "pageurl": page_url,
                "json": 1
            })
            data = res.json()
            if data.get("status") != 1:
                print(f"❌ 2captcha xatosi: {data}")
                return None

            captcha_id = data["request"]
            print(f"⏳ Captcha ID: {captcha_id}, javob kutilmoqda...")

            # Javobni kutish (max 2 daqiqa)
            for _ in range(24):
                await asyncio.sleep(5)
                res = await client.get("http://2captcha.com/res.php", params={
                    "key": TWOCAPTCHA_API_KEY,
                    "action": "get",
                    "id": captcha_id,
                    "json": 1
                })
                data = res.json()
                if data.get("status") == 1:
                    print("✅ reCAPTCHA yechildi!")
                    return data["request"]
                if data.get("request") != "CAPCHA_NOT_READY":
                    print(f"❌ 2captcha xatosi: {data}")
                    return None

        print("❌ Timeout: captcha 2 daqiqada yechilmadi")
        return None
    except Exception as e:
        print(f"❌ reCAPTCHA xatosi: {e}")
        return None

# ─────────────────────────────────────────
# 5. UNIVERSAL — Qaysi captcha ekanini aniqlaydi
# ─────────────────────────────────────────
async def solve_captcha(page) -> bool:
    """Sahifadagi captcha turini aniqlaydi va hal qiladi"""

    # Google reCAPTCHA
    recaptcha = await page.query_selector('.g-recaptcha, iframe[src*="recaptcha"]')
    if recaptcha:
        print("🔍 Google reCAPTCHA aniqlandi")
        site_key_el = await page.query_selector('[data-sitekey]')
        if site_key_el:
            site_key = await site_key_el.get_attribute('data-sitekey')
            token = await solve_recaptcha(site_key, page.url)
            if token:
                await page.evaluate(f'document.getElementById("g-recaptcha-response").innerHTML="{token}"')
                return True
        return False

    # Checkbox captcha
    checkbox = await page.query_selector('input[type="checkbox"][id*="captcha"], .captcha-checkbox')
    if checkbox:
        print("🔍 Checkbox captcha aniqlandi")
        return await solve_checkbox_captcha(page)

    # Rasm captcha
    img_captcha = await page.query_selector('img#captcha-image, img[src*="captcha"], img[alt*="captcha"]')
    if img_captcha:
        print("🔍 Rasm captcha aniqlandi")
        await page.locator('img#captcha-image, img[src*="captcha"], img[alt*="captcha"]').screenshot(path="temp_captcha.png")
        text = await solve_image_captcha("temp_captcha.png")
        if text:
            input_sel = 'input[name="captcha"], input[placeholder*="captcha"], input[id*="captcha"]'
            captcha_input = await page.query_selector(input_sel)
            if captcha_input:
                await captcha_input.fill(text)
                return True
        return False

    # Matematik captcha
    math_el = await page.query_selector('[class*="captcha"] span, [id*="captcha"] span, .math-captcha')
    if math_el:
        math_text = await math_el.inner_text()
        print(f"🔍 Matematik captcha: {math_text}")
        answer = solve_math_captcha(math_text)
        if answer:
            input_sel = 'input[name="captcha"], input[placeholder*="captcha"], input[id*="captcha"]'
            captcha_input = await page.query_selector(input_sel)
            if captcha_input:
                await captcha_input.fill(answer)
                return True
        return False

    print("ℹ️ Captcha topilmadi")
    return True  # Captcha yo'q — davom etish
