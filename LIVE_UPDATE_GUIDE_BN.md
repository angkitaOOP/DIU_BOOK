# DIULink — Real-time Messaging, Notifications ও My Network আপডেট

## আপনার আগের কোডে কী বদলেছে (শুধু একটি ফাইল)
`frontend/src/App.jsx` ছাড়া আগের আর কোনো ফাইল বদলানো হয়নি। backend ফোল্ডার, `Network.jsx`, `Pages.jsx`, `styles.css`, `lib/api.js`, `package.json` সব আগের মতোই আছে।

`App.jsx`-এ মোট ৩টি লাইন বদলেছে, আর কিছু লাইন যোগ হয়েছে:

| কোথায় | কী |
|---|---|
| import অংশ | ৪টি নতুন import যোগ |
| `Header` | `socket` prop যোগ; `<NotifBell .../>` এর জায়গায় `<LiveNotifBell socket={socket} go={go} />` |
| `App` | `useMsgUnread(socket, active)` যোগ; Header-এ `msgs={liveMsgs}` ও `socket={socket}` |
| পেজ routing | `My Network` → `NetworkLive`, `Messages` → `LiveMessages`, `Notifications` → `LiveNotificationsPage` |

`git diff frontend/src/App.jsx` দিলে ঠিক এই পরিবর্তনগুলোই দেখাবে। পুরোনো demo কোড (`Pages.jsx`-এর Messages/Notifications) ফাইলে থেকে গেছে, শুধু আর ব্যবহার হচ্ছে না।

## নতুন ফাইল (`frontend/src/live/`)
- `shared.jsx`: socket event hook, avatar, সময় দেখানো, header-এর unread message badge
- `LiveNotifications.jsx`: real-time bell, dropdown, popup (toast), পূর্ণ Notifications পেজ
- `LiveMessages.jsx`: real-time chat (typing…, Active now, Seen, নতুন chat শুরু করা)
- `NetworkLive.jsx`: Connections / Requests / Sent / Everyone ট্যাব, সব live
- `live.css`: নতুন পেজগুলোর স্টাইল

## Backend নিয়ে
Backend-এ আগে থেকেই Socket.IO (`message:new`, `typing`, `message:read`, `presence:update`, `notification:new`) আছে, তাই backend-এ কিছু বদলাতে হয়নি। আসল কাজ ছিল frontend-এ এগুলো ধরা।

## চালানোর নিয়ম
```bat
cd backend
npm run dev

cd frontend
npm install
npm run dev
```
(নতুন কোনো package লাগেনি।)

## দুইজন ইউজার দিয়ে পরীক্ষা (দুটি আলাদা browser/incognito)
1. A ও B দুইজন দুই browser-এ login করুন।
2. A: My Network → Everyone → B-কে Connect। B-র bell-এ সাথে সাথে নতুন notification আসবে, tab title-তে `(1)` দেখাবে, আর My Network → Requests-এ A দেখাবে।
3. B: Accept করলে A-এর Connections-এ B চলে আসবে এবং A notification পাবে।
4. A: Connections → Message। দুজনে chat করুন। টাইপ করলে "typing…" দেখাবে, পড়লে "Seen" দেখাবে, অন্য পেজে থাকলে উপরের message আইকনে badge বাড়বে।

## সীমাবদ্ধতা (সৎভাবে)
- আমার environment-এ MySQL ছিল না, তাই এটি আপনার database-এর সাথে আমি চালিয়ে দেখিনি। frontend `vite build` পাস করেছে, কিন্তু উপরের পরীক্ষা আপনাকে একবার করে নিতে হবে।
- Connections-এ বন্ধু না দেখানোর সঠিক কারণ আমি reproduce করতে পারিনি। সম্ভাব্য কারণ: পেজ নিজে থেকে refresh হতো না, আর পাঠানো request দেখার কোনো ট্যাব ছিল না। নতুন পেজ error হলে লাল লেখায় দেখাবে। তাতেও সমস্যা থাকলে সেই লেখাটা আর backend terminal-এর error পাঠান।
- Backend একই ব্যক্তির একই ধরনের notification ২৪ ঘণ্টায় একবারই দেয় (ইচ্ছাকৃত)। তাই request cancel করে আবার পাঠালে bell-এ নতুন notification আসবে না। My Network প্রতি ৩০ সেকেন্ডে নিজে refresh হয় বলে request তবুও দেখা যাবে।
- Notifications পেজ সর্বশেষ ৩০টি দেখায় (আরও লোড করার বাটন এখনো নেই)।
- Message বাটন এখন My Network থেকে আছে। Profile পেজে আলাদা Message বাটন যোগ করা হয়নি।
