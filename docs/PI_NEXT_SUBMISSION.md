# YASA Tasker: Pi Next Hackathon submission kit

Deadline: **Tuesday 5 January 2027, 11:59 PM PT** (Wednesday 6 January 2027, 07:59 UTC).
Submit from the Pi Developer Web Console. Only one team member submits. Every team member must register.

## 1. Mandatory items checklist

| Item | Status | Notes |
|---|---|---|
| English app name | Ready | "YASA Tasker" (no "Pi" in the name, so no trademark licence needed) |
| Accurate English description | Ready | See section 2 |
| Logo following Pi trademark guidelines | Ready | Sapphire blue and yellow "S" mark (`public/yasa-logo-2.png`). It doesn't use the Pi logo or Pi brand colours. Upload this file, not the older purple `yasa-tasker-logo.png`. |
| Preview images of the interface | To do | See section 4 |
| PiNet integration | To do (portal) | App must be listed in the Ecosystem app, then add a PiNet subdomain in the Developer Portal checklist. The app is ready for it: visitors can open /explore, /privacy and /terms without signing in. |
| Privacy policy | Ready | https://yasa-tasker-official.vercel.app/privacy (also Terms: /terms) |
| Demo video, 3 minutes or less, public link | To do | Script in section 3 |
| Team members listed and registered | To do | |
| Developer KYC (Mainnet listing) | Check | Required for Mainnet listing |

### Mainnet Listing Guidelines (judged: "Alignment with the Mainnet Listing Guidelines")
- Fully functional app, professional UI: yes.
- Only Pi Authentication for login: yes (Pi.authenticate; no email or social login).
- Pi-only transactions: yes. Membership uses Pi SDK payments approved and completed by our server; task payments are Pi transfers verified on the Pi blockchain. No fiat shown.
- No redirection to external sites: yes.
- Limited data collection: yes. Only Pi username, Pi uid and wallet address (needed to pay freelancers). No email or phone collected.
- Domain/URL must not start with "pi": yes (yasa-tasker-official.vercel.app).

## 2. Description (paste into the form)

**Short:** YASA Tasker is a task marketplace for the Pi community: post a task, agree in real-time chat, and pay in Pi.

**Long:**
YASA Tasker connects people who need something done with Pioneers who can do it. A poster publishes a task with a budget in Pi. Freelancers apply, and the poster picks one. They agree on the details in a built-in real-time chat with voice notes and file sharing. They work together in a shared workspace. When the work is delivered, the poster pays the freelancer directly in Pi, and the payment is verified on the Pi blockchain. Both sides then rate each other, so reputation grows with every task.

Who it is for: Pioneers who want to earn Pi with their skills (design, writing, development, marketing, translation and more), and anyone who wants to spend Pi on real services.

Why it matters for Pi: it gives Pi everyday utility as payment for real work, and it keeps people coming back. Each task brings back both sides for applications, chat, delivery, payment and ratings.

Highlights: Pi sign-in only. Payments in Pi, checked on the blockchain. Real-time chat. Ratings and reputation. Dispute handling by admins. English and French. A public "Explore open tasks" page that works on PiNet without signing in.

## 3. Demo video script (about 2 min 45 s)

1. **0:00–0:15. Hook.** "Pi needs places to spend it on real things. YASA Tasker turns Pi into payment for real work." Show the landing page with its 3D logo.
2. **0:15–0:35. Explore.** Open "Explore open tasks" without signing in (PiNet-friendly), filter by category, then tap "Sign in with Pi to apply".
3. **0:35–0:55. Pi sign-in.** Tap Login with Pi in Pi Browser and land on the dashboard.
4. **0:55–1:20. Post a task.** Enter title, category, budget in Pi, deadline, remote or on site.
5. **1:20–1:45. Apply and accept.** Switch to a second account, apply, and accept the applicant as the poster.
6. **1:45–2:10. Chat and workspace.** Send a message, a voice note and a file, then deliver the work.
7. **2:10–2:30. Pay in Pi.** Pay the freelancer in Pi and show the payment verified on the Pi blockchain.
8. **2:30–2:45. Rate, and close.** Both sides rate each other. Switch the language to French. Close with "Built for Pioneers. Paid in Pi."

Tips: record in Pi Browser on a phone. Use real accounts, not mock mode. Keep the narration in English. Upload as public or unlisted on YouTube.

## 4. Preview images (suggested set)

1. Landing page (3D logo and Login with Pi)
2. Explore open tasks
3. Dashboard with posted tasks
4. Task details and applicants
5. Chat with voice note
6. Payment confirmation in Pi
7. Rating screen
8. The same screen in French (shows the bilingual support)

Take screenshots in Pi Browser on a phone, in portrait.

## 5. Scoring: how YASA answers each criterion

- **Pi utility, community needs:** real work paid in Pi, between Pioneers.
- **Technical completeness, innovation:** Pi SDK auth and payments, server approval and completion, on-chain txid verification, real-time chat, row-level security on every table.
- **UI/UX, accessibility, navigation:** glass design, 3D touches that respect "reduce motion", keyboard focus outlines, screen-reader labels, English and French.
- **Long-term utility on Mainnet:** a growing reputation history keeps people coming back. YASA Business (for companies) is in development.
- **Uniqueness:** a full task loop on Pi (post, apply, chat, deliver, pay, rate), plus a public PiNet explore page.

## 6. Community Engagement Awards
These are judged on real users, retention and community traction. Before 5 January:
- Share the /explore link in Pi community groups. It works without Pi Browser.
- Seed the marketplace with real tasks, so Explore never looks empty.
- Consider staking Pi in the Ecosystem Directory to improve the app's rank (optional).
