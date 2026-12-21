# خەرجییەکانم | My Expense (PWA)

ئەپێکی مۆدێرن و تەواو بۆ بەڕێوەبردنی خەرجی، داهات، بودجە و جوزدانەکان بە زمانی **کوردی سۆرانی (RTL)**، عەرەبی و ئینگلیزی، گونجاو بۆ **کۆمپیوتەر و مۆبایل (PWA)** لەگەڵ پشتگیری **Firebase (Auth & Firestore)** و **Google Drive Sync**.

---

## هەنگاوەکانی بەرزکردنەوە بۆ GitHub و بڵاوکردنەوە لەسەر Cloudflare Pages

### ١. تاقیکردنەوە لەسەر کۆمپیوتەر
```bash
npm install
npm run dev
```

### ٢. ئامادەکردنی فایلەکانی Firebase (بۆ خەزنی هەوری و چوونەژوورەوە)
1. کۆپییەک لە فایلی `.env.example` دروست بکە بە ناوی `.env` و کلیلەکانی Firebaseـی خۆتی تێدا دابنێ.
2. لە **Firebase Console**:
   - بەشی **Authentication** -> **Sign-in method** -> هەردوو **Email/Password** و **Google** چالاک بکە.
   - بەشی **Firestore Database** دروست بکە و یاسای پاراستنی داتا دابنێ:
     ```
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /users/{userId}/{document=**} {
           allow read, write: if request.auth != null && request.auth.uid == userId;
         }
       }
     }
     ```
3. لە **Google Cloud Console** -> **APIs & Services** -> **Library** -> بگەڕێ بۆ **Google Drive API** و **Enable** بکە.

### ٣. بڵاوکردنەوە لەسەر Cloudflare Pages
1. هەموو فایلەکان بەرز بکەرەوە بۆ ڕیپۆزیتۆرییەکی نوێ لە **GitHub**.
2. لە **Cloudflare Dashboard** -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
3. ڕێکخستنەکانی Build:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. لە بەشی **Environment variables** هەموو کلیلەکانی ناو `.env.example` زیاد بکە.
5. دوای بڵاوبوونەوە، دۆمەینەکەت (`*.pages.dev` یان دۆمەینی تایبەت) لە **Firebase Console -> Authentication -> Settings -> Authorized domains** زیاد بکە.
