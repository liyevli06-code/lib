# SmartRoute — Bakı üçün ictimai nəqliyyat naviqatoru

Haradan–haraya yazırsınız, sistem hansı avtobusa harada minib harada düşməyi, dəyişməni, piyada məsafəni və vaxtı xəritədə addım-addım göstərir. **Məlumat uydurulmur** — bilinməyən dəyər “məlumat yoxdur”, hesablanan dəyər “təxmini” kimi işarələnir. Ətraflı: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Texnologiyalar
React + Vite, GSAP (ScrollTrigger), Lenis (App səviyyəsində bir dəfə, `gsap.ticker` ilə sinxron), React Bits komponentləri (`BlurText`, `Aurora`, `ShinyText`, `CountUp`, `SpotlightCard`), MapLibre GL, Fastify, TypeScript.

## Quraşdırma
```bash
npm install
npm run data:build     # OpenStreetMap-dan real Bakı datasını çəkir → data/network.json
npm run dev:api        # http://localhost:8787
npm run dev:web        # http://localhost:5173 (/api proksi olunur)
npm test               # core, pipeline və API testləri
```

`data/network.json` olmadan API marşrut endpoint-lərində 503 qaytarır və sayt “məlumat bazası yüklənməyib” göstərir. Data GitHub-da həftəlik avtomatik yenilənir (`Update transit data` workflow-u; ilk dəfə Actions bölməsindən əl ilə işə salın).

## Real məlumatın tamamlanması
- **Gediş haqqı:** `data/fares.json`-a yalnız mənbə URL-i ilə yazın, əks halda saytda “məlumat yoxdur” görünür.
- **Real vaxt:** `apps/api/src/realtime.ts`-dəki `RealtimeProvider` interfeysini rəsmi və icazəli mənbə ilə həyata keçirin.
- **Xəritə/ünvan:** ictimai OSM lövhə və Nominatim serverləri yüksək yük üçün deyil; istehsalda `VITE_TILE_URL` və `GEOCODER_URL` ilə öz və ya lisenziyalı provayderinizi göstərin (`.env.example`).

## Qovluqlar
`packages/core` routing · `packages/pipeline` data yığımı · `apps/api` backend · `apps/web` frontend · `data/` dataset.

## Yerləşdirmə
1. **API** (daimi işləyən server lazımdır): Render-də *New → Blueprint* → bu repo (`render.yaml`). `CORS_ORIGIN` = saytın ünvanı. Yerləşəndən sonra `https://<ad>.onrender.com/api/health` açılmalıdır.
2. **Sayt** (Vercel, Root Directory `apps/web`): mühit dəyişəni `VITE_API_BASE=https://<ad>.onrender.com` əlavə edin və yenidən deploy edin (Vite bu dəyəri build zamanı qəbul edir).
3. **Data**: GitHub Actions → *Update transit data* → Run workflow. Bundan sonra Render yenidən deploy olmalıdır (repodakı `data/network.json` oxunur).
