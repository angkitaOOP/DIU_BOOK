# DIULink — Original GitHub Project Update

এই archive-টি আপনার দেওয়া `diu link (2).zip`-এর project structure ধরে তৈরি। এটি নতুন আলাদা project নয়। ZIP-এর মধ্যে `.git`, `node_modules`, `dist` এবং আসল `.env` রাখা হয়নি। ফলে আপনার বর্তমান GitHub repository history অক্ষত রেখে শুধু project files update করতে পারবেন।

## এই update-এ যুক্ত/সংশোধিত

- Top search bar এখন `GET /api/search?q=...` ব্যবহার করে people, posts, clubs, jobs ও events-এর result দেখায়।
- নিজের post-এর More menu থেকে Edit ও Delete করা যায়। Backend permission check বহাল আছে।
- Share composer-এ optional text লিখে post share করা যায়। Shared post card-এ original author, text, image/video preview দেখানো হয়।
- Composer থেকে image/video file select করে `/api/upload`-এ upload করে post publish করা যায়।
- Feed post-এ uploaded video player দেখানো হয়।
- নিজের comment অথবা নিজের post-এর comment delete করা যায়।

## যেসব page এখনো সম্পূর্ণ backend-integrated নয়

এই source snapshot-এ Messages, Notifications, Jobs, Events, Clubs, Alumni Connect, Explore এবং Settings-এর কিছু অংশ demo/static data ব্যবহার করে। Backend-এ সংশ্লিষ্ট API-এর অনেকগুলো route আছে, কিন্তু frontend page-গুলোর সব action এখনো সেসব API-তে যুক্ত করা হয়নি। তাই এই ZIP-কে production-complete বা fully tested বলা হচ্ছে না।

## Windows-এ update করার নিয়ম

1. আপনার বর্তমান local Git repository folder-এর backup নিন।
2. ZIP extract করুন। Extract করা `diu link` folder-এর ভেতরের files আপনার existing Git repository folder-এ copy/replace করুন। `.git` folder কখনো replace/delete করবেন না।
3. আপনার নিজের `backend/.env` ফাইলটি আগের মতো রাখুন। না থাকলে `backend/.env.example` copy করে `.env` বানিয়ে নিজের MySQL, JWT এবং Cloudinary credentials দিন।
4. দুই directory-তে dependencies install করুন:

```bat
cd backend
npm install
npm run db:check
npm run dev
```

নতুন terminal:

```bat
cd frontend
npm install
npm run dev
```

5. Frontend-এর `.env.example` থেকে `.env` তৈরি করে `VITE_API_URL=http://localhost:5000` রাখুন।
6. সবকিছু যাচাই করে GitHub update করুন:

```bat
git status
git add .
git commit -m "Fix DIULink feed, sharing, media upload and search"
git push origin main
```

## Test note

এই environment-এ ZIP-এর `node_modules` অন্য platform-এর জন্য তৈরি ছিল, তাই Vite production build চালানো যায়নি। JSX source Babel parser দিয়ে syntax-parse করা হয়েছে এবং backend JavaScript files `node --check` দিয়ে syntax-checked হয়েছে। MySQL credentials ও Cloudinary account ছাড়া database/media end-to-end test করা হয়নি।
