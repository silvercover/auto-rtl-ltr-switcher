# Auto RTL-LTR Switcher Browser Extension

Switch text direction automatically based on input language, toggle bundled Persian page fonts (**Vazirmatn** / **Estedad**), flip overall page direction (RTL/LTR), and clean Persian text offline.

<img width="800" height="603" alt="firefox-preview (1)" src="https://github.com/user-attachments/assets/4b829579-d99b-4d90-900c-31ddeb3afe99" />

[Install Extension from Chrome Web Store](https://chromewebstore.google.com/detail/auto-rtlltr-switcher/iagbjlddhajgidlfcdpocafilcabjfbi)

[Install Firefox Add-on](https://addons.mozilla.org/en-US/firefox/addon/auto-rtl-ltr-switcher/)

[Install Microsoft Edge Add-on](https://microsoftedge.microsoft.com/addons/detail/auto-rtlltr-switcher/mlgackcdenhmekdbabkdceibpojnoekm)

## Features
- **Automatic Input Direction:** Automatically detects RTL (Persian, Arabic, Hebrew) vs. LTR text in `textarea`, `input`, and `contenteditable` boxes (including AI chat editors) while keeping `pre`/`code` blocks LTR.
- **Page Font Switcher (Offline):** Switch the page font between **Vazirmatn** and **Estedad** (bundled locally, no external requests) and remember the preference per site.
- **Flip Page Direction (`Alt+Shift+D`):** Manually toggle the entire page's direction (RTL/LTR) from the popup or with `Alt+Shift+D`.
- **Offline Persian Text Cleanup (`Alt+Shift+V`):** Fix ZWNJ (نیم‌فاصله), Arabic-to-Persian characters (`ي/ك/ة`), Persian digits & punctuation, ezafe (`خانهٔ`), and extra spaces in the focused text box (or selected text) while preserving code blocks, URLs, emails, and software versions. Available from the popup, via `Alt+Shift+V`, or from the optional **Right-click cleanup** context menu. Powered by [persian-writing](https://github.com/ali2000hos/persian-writing) (MIT).
- **Disable Per Site:** Disable all extension features on specific domains from the popup (indicated by a red `✕` badge on the extension icon).

## How to Manually Install the Extension
- Extract the compressed file containing the source code you downloaded.
- Open Chrome and go to `chrome://extensions`.
- Enable **Developer Mode**.
- Click **Load unpacked** and select the extension folder.
- The extension will now be activated.

## How It Works
- **Auto Direction:** Whenever you type in a supported text box, the extension checks for RTL characters and sets the element's direction automatically.
- **Font & Direction Controls:** Use the extension popup to apply **Vazirmatn** or **Estedad** fonts per domain, or flip the full page direction with `Alt+Shift+D`.
- **Persian Cleanup:** Focus any text box (or select part of its text) and press `Alt+Shift+V`, click **Clean Persian text** in the popup, or use the right-click menu if enabled.

---

# افزونه مرورگر تغییر جهت خودکار متن (Auto RTL/LTR Switcher)

این افزونه جهت تایپ در کادرهای متنی را به‌صورت خودکار بر اساس زبان ورودی تنظیم می‌کند و ابزارهایی برای تغییر فونت صفحه (**وزیرمتن** / **استعداد**)، برعکس کردن جهت کل صفحه (RTL/LTR) و ویراستاری آفلاین متن فارسی در اختیار شما قرار می‌دهد.

[نصب افزونه از طریق Chrome Store](https://chromewebstore.google.com/detail/auto-rtlltr-switcher/iagbjlddhajgidlfcdpocafilcabjfbi)

[نصب نسخه فایرفاکس](https://addons.mozilla.org/en-US/firefox/addon/auto-rtl-ltr-switcher/)

[نصب نسخه مخصوص Edge](https://microsoftedge.microsoft.com/addons/detail/auto-rtlltr-switcher/mlgackcdenhmekdbabkdceibpojnoekm)

## ویژگی‌ها
- **تغییر خودکار جهت تایپ:** تشخیص خودکار متن‌های راست‌به‌چپ (فارسی، عربی، عبری) و چپ‌به‌راست در کادرهای `textarea`، `input` و `contenteditable` (از جمله باکس چت‌بات‌های هوش مصنوعی) با حفظ چپ‌چین بودن بلاک‌های کد.
- **تغییر فونت صفحه (کاملاً آفلاین):** امکان تغییر فونت صفحه به **Vazirmatn** یا **Estedad** (فونت‌ها داخل خود افزونه قرار دارند) و ذخیره انتخاب برای هر سایت.
- **تغییر جهت کل صفحه (`Alt+Shift+D`):** برعکس کردن جهت کل صفحه (RTL/LTR) از طریق منوی پاپ‌آپ یا میانبر `Alt+Shift+D`.
- **ویراستاری آفلاین متن فارسی (`Alt+Shift+V`):** اصلاح نیم‌فاصله‌ها، حروف عربی (`ي/ك/ة`)، اعداد و علائم نگارشی فارسی، کسره اضافه (`خانهٔ`) و فاصله‌های اضافی در کادر فعال (یا متن انتخاب‌شده) با محافظت از بلاک‌های کد، لینک‌ها، ایمیل‌ها و نسخه‌های نرم‌افزاری. قابل اجرا از طریق پاپ‌آپ، میانبر `Alt+Shift+V` یا منوی راست‌کلیک (در صورت فعال‌سازی در پاپ‌آپ). بر پایه [persian-writing](https://github.com/ali2000hos/persian-writing) (MIT).
- **غیرفعال‌سازی برای هر سایت:** امکان خاموش کردن کامل افزونه روی سایت‌های دلخواه از منوی پاپ‌آپ (با نمایش نشانگر قرمز `✕` روی آیکون افزونه).
- 
<img width="800" height="603" alt="ویرایش فارسی" src="[https://github.com/user-attachments/assets/4b829579-d99b-4d90-900c-31ddeb3afe99](https://github.com/silvercover/auto-rtl-ltr-switcher/blob/main/screenshots/farsi_edit.gif)" />
  

## نصب دستی افزونه
- فایل فشرده کد منبع را استخراج کنید.
- در مرورگر کروم به آدرس `chrome://extensions` بروید.
- حالت **Developer Mode** را فعال کنید.
- روی دکمه **Load unpacked** کلیک کرده و پوشه افزونه را انتخاب کنید.
- افزونه فعال خواهد شد.

## عملکرد
- با تایپ در کادرهای متنی، جهت کادر به‌صورت خودکار بر اساس حروف فارسی/عربی/عبری یا لاتین تنظیم می‌شود.
- از منوی پاپ‌آپ می‌توانید فونت **وزیرمتن** یا **استعداد** را برای سایت فعلی فعال کنید، جهت کل صفحه را تغییر دهید (`Alt+Shift+D`)، یا متن فارسی کادر فعال را ویراستاری کنید (`Alt+Shift+V`).

![دمو](https://github.com/silvercover/auto-rtl-ltr-switcher/blob/main/demo.gif)
