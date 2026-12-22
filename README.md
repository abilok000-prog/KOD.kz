# KOD KZ

Жеке дизайнмен киім шығаратын бренд дүкені (Алматы): каталог, Fabric.js дизайн редакторы, 30 нұсқалы дизайн генераторы, баспаға дайын PNG, WhatsApp арқылы тапсырыс. Қазақша және орысша.

**Стек:** Next.js 16, TypeScript, Tailwind CSS 4, Fabric.js 7, PostgreSQL, OpenAI Images API, sharp.

## Іске қосу (жергілікті)

Керегі: Node.js 20.9+ және PostgreSQL (немесе Docker).

```bash
npm install
cp .env.example .env.local      # мәндерін толтыр
docker compose up -d            # PostgreSQL болмаса
npm run db:migrate              # кестелерді жасайды, қайта қосуға қауіпсіз
npm run dev                     # http://localhost:3000
```

| Айнымалы | Не үшін | Бос болса |
|---|---|---|
| `DATABASE_URL` | Тапсырыстар, бағалар, файлдар, лимиттер | Сайт ашылады, бірақ тапсырыс пен AI өшірулі |
| `WHATSAPP_NUMBER` | Тапсырыс баратын нөмір, `77071234567` түрінде | WhatsApp батырмасының орнына «мәтінді көшіру» шығады |
| `SITE_URL` | WhatsApp хабарындағы сілтеме, `https://…` | Сұраныс мекенжайы алынады |
| `ADMIN_PASSWORD`, `SESSION_SECRET` | `/admin` беті (12+ және 32+ таңба) | `/admin` өшірулі |
| `OPENAI_API_KEY` | AI сурет | Генератор «шаблон» режимінде істейді |
| `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY` | Модель мен сапа | `gpt-image-2.5-flare`, `low` |
| `AI_RUNS_PER_HOUR`, `AI_DAILY_IMAGE_LIMIT` | Шығын шегі: бір IP-ге сағатына, бүкіл сайтқа күніне | 3 және 300 |
| `CLIENT_IP_HEADER` | Нақты IP тақырыбы (Render: `cf-connecting-ip`) | `x-forwarded-for` соңғы мәні |

Құпия мәндерді GitHub-қа салма: `.env.local` git-ке кірмейді.

## Render + Neon

1. Neon-да жоба ашып, байланыс жолын (`postgresql://…`) көшір.
2. Render → New → Blueprint → осы репозиторий. `render.yaml` бәрін баптайды.
3. Сұралған айнымалыларды енгіз. `SITE_URL` мәні Render берген `https://…` мекенжай.
4. `/admin` бетіне кіріп, шоппер бағасын жаз.

Баспа PNG бірнеше МБ болады, сондықтан сұраныс денесі 4,5 МБ-пен шектелген хостингтер (Vercel функциялары) жарамайды.

## Қалай жұмыс істейді

- **Дизайн кеңістігі** барлық киімде 600×800, сондықтан киім не түс ауысса да дизайн сақталады. Нақты өлшемдер `lib/catalog.ts` ішінде.
- **Баспа PNG**: мөлдір фон, 300 dpi, 30×40 см = 3543×4724 px (худи алды 24×32, шоппер 27×36 см). **Макет** бөлек файл, `order_files.kind` = `print` / `mockup`.
- **Екі генератор**: «AI сурет» (OpenAI, 30 бөлек сұраныс, кілт тек серверде) және «Жылдам шаблон» (`lib/designs.ts`, AI емес алгоритм, нәтижесі вектор). Интерфейсте бөлек аталған.
- **Қауіпсіздік**: жүктелген фото серверде қайта кодталады, метадеректері өшеді; тапсырыс бағасын сервер есептейді; файлдар кездейсоқ кілтпен ғана ашылады; лимиттер PostgreSQL-де.
- **Бренд сүзгісі** (`lib/brand-guard.ts`) сөздерді ғана тексереді. Фотоның ішіндегі логотипті танымайды: баспа алдында макетті адам қарауы керек.
- **Оюлар мен киім макеттері** осы жобаның кодымен сызылған (`lib/ornaments.ts`, `tools/make_garments.py`).

Файлдар PostgreSQL-де сақталады. Орын азайса, орындалған ескі тапсырыстың файлдарын өшір:
`delete from order_files f using order_items i, orders o where f.item_id=i.id and i.order_id=o.id and o.status='done' and o.created_at < now() - interval '90 days';`

## Тексеру

```bash
npm run typecheck && npm test
npx playwright install chromium   # бір рет; playwright пакеті керек: npm i --no-save playwright
npm run build
TEST_DATABASE_URL=postgresql://kod:kod@localhost:5432/kod_test npm run test:e2e   # осы дерекқорды тазалайды
```
