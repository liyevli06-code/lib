# SmartRoute — texniki arxitektura

## Prinsip
Heç bir nəqliyyat məlumatı uydurulmur. Mənbədə olmayan dəyər `null` olur və UI-da **“məlumat yoxdur”**, hesablanan dəyər isə **“təxmini”** kimi işarələnir. Dataset yoxdursa API 503 qaytarır, demo marşrut göstərilmir.

## Məlumat mənbələri (araşdırma nəticəsi)

| Məlumat | Mənbə | Status |
|---|---|---|
| Avtobus marşrutları, dayanacaqlar, yol xətti | OpenStreetMap (Overpass, `route=bus` relation-ları), ODbL | İşlədilir. Tamlığı və aktuallığı könüllü xəritəçilərdən asılıdır |
| Ünvan/məkan təklifləri (autocomplete) | Photon (OSM, əsas) + Nominatim (ehtiyat) | İşlədilir: Bakı sərhədinə məhdud, serverdə keş. Ictimai serverlər yüksək yük üçün deyil — öz serverinizi verin. Google Places yüksək keyfiyyət verər, lakin API açarı və ödəniş tələb edir (provayder interfeysi hazırdır, qoşulmayıb) |
| Gediş haqqı | `data/fares.json` (əl ilə, hər qeyd mənbə URL-i ilə) | Hazırda boşdur → “məlumat yoxdur” |
| Hərəkət cədvəli / interval | OSM `interval`, `opening_hours` etiketləri (varsa) | Rəsmi cədvəl açıq yayımlanmır |
| Real vaxt GPS | Rəsmi açıq/lisenziyalı API təsdiqlənməyib | `RealtimeProvider` interfeysi hazırdır, provayder qoşulmayıb |
| Əlçatanlıq | OSM `wheelchair` etiketi (varsa) | Əhatə azdır; olmayanda filtr izah verir |

Qeyd: AYNA-nın “Map AYNA” xəritəsi marşrut xətlərini göstərir, lakin rəsmi GTFS/açıq API və lisenziya tapılmayıb. İcazə alındıqda `packages/pipeline`-a yeni mənbə adapteri əlavə etmək kifayətdir.

## Ünvan axtarışı (autocomplete)
- `GET /api/places/suggest?q=` (≥2 simvol): Photon `bbox` ilə Bakıya məhdudlaşdırılır və Bakı mərkəzinə üstünlük verilir; OSM etiketləri kateqoriyaya çevrilir (universitet, metro, ticarət mərkəzi, küçə, dayanacaq və s.).
- Photon boş qaytarsa (kiril sorğuda) və ya xəta versə ehtiyat Nominatim (1 sorğu/san) işə düşür. Server keşi (1 saat) və eyni sorğunun birləşdirilməsi var; brauzerdə LRU keş.
- Dil: nəticə adları Photon-un `default` rejimində (yerli ad, əsasən azərbaycanca) qayıdır. Ingilis və rus yazılışlarının tapılması OSM-də həmin dildə ad olmasından asılıdır; kiril sorğular üçün Nominatim ehtiyatı var. Tam çoxdilli keyfiyyət üçün Google Places daha güclüdür.
- UI: 300 ms debounce, əvvəlki sorğunun ləğvi, ↑↓ Enter Esc, ARIA combobox, son axtarılanlar (cihazda), “Hazırkı yerim”.

## Komponentlər

```
packages/core      Routing mühərriki (saf TypeScript, asılılıqsız)
packages/pipeline  OSM → data/network.json + changes.json (CI-də həftəlik)
apps/api           Fastify: /api/route, /stops/nearby, /geocode, /meta, /realtime
apps/web           React + Vite + GSAP/ScrollTrigger + Lenis + React Bits + MapLibre
data/              network.json (pipeline yaradır), fares.json (əl ilə)
```

## Routing mexanizmi
- Qraf: dayanacaq düyünləri + hər marşrutun hər dayanacağı üçün “avtobusda” düyünləri.
- Kənarlar: piyada (başlanğıc→dayanacaq, dayanacaq→dayanacaq ≤400 m, dayanacaq→təyinat), minmə (gözləmə qiyməti), avtobusla növbəti dayanacağa, düşmə.
- Dijkstra, 4 çəki profili: ən sürətli, ən az piyada, ən az dəyişmə, ən rahat. Eyni nəticələr birləşdirilir və etiketlənir.
- Vaxt/məsafə fərziyyələri (`assumptions.ts`) nəticədə istifadəçiyə göstərilir: piyada ×1,3 əmsal, avtobus 18 km/s, interval məlum deyilsə 6 dəq gözləmə.
- Dayanacaq sırası OSM `platform` üzvlərindən götürülür; sürətli axtarış üçün məkan şəbəkəsi (grid) var.

## Genişlənmə
- Yeni şəhər: `BAKU_BBOX` və API-dəki `SUPPORTED_AREA` ümumiləşdirilib şəhər konfiqurasiyasına çıxarıla bilər; datasetlər şəhər üzrə ayrıca fayldır.
- Yeni nəqliyyat növü: `Route`-a `mode` sahəsi və pipeline-da uyğun Overpass sorğusu (metro, tramvay) əlavə olunur; router dəyişməz qalır.
- Verilənlər bazası: hazırda dataset yaddaşdadır (bir şəhər üçün kifayətdir). Çoxşəhərli və tarixçə üçün PostgreSQL/PostGIS arxasında `loadDataset` əvəz edilə bilər.

## Məlum məhdudiyyətlər
- Piyada məsafəsi düz xəttdən təxmin edilir (real piyada marşrutlaşdırması yoxdur).
- Vaxt hesablaması cədvəl və real vaxt olmadan təxminidir.
- Avtobus marşrutlarının istiqamətləri OSM-də ayrı relation-lardır; ona görə kartda eyni nömrə iki istiqamətdə ayrıca ola bilər.
- İctimai OSM lövhə və Nominatim serverləri yüksək yük üçün nəzərdə tutulmayıb.

## Nəticə səhifəsi, dayanacaq paneli və canlı naviqasiya

- **Nəticələr**: `core/router.ts` birbaşa (0 dəyişmə) marşrutları ayrıca sadalayır, sonra dəyişmə ilə alternativləri tapır; veb tərəfdə `lib/groups.ts` onları "birbaşa / 1 dəyişmə / 2+" qruplarına bölür, `core/sort.ts` ilə 4 sıralama təklif edir.
- **Dayanacaq paneli**: `/api/stops/:id` marşrutları, istiqaməti və son dayanacağı qaytarır. Canlı gəliş mənbəyi qoşulmayıb, ona görə "Gəliş vaxtı haqqında məlumat yoxdur" göstərilir; cədvəl yalnız OSM-də interval/iş saatı varsa göstərilir.
- **Canlı naviqasiya** (`hooks/useLiveNavigation.ts`, `core/nav.ts`): yalnız istifadəçi düyməyə basıb icazə verəndən sonra `watchPosition` başlayır, dayandırılanda `clearWatch` çağırılır. Avtobusun yeri təxmin edilmir; yalnız telefonun GPS-i istifadə olunur. HTTPS tələb olunur.
- **AYNA**: rəsmi canlı API-si və lisenziya şərtləri təsdiqlənməyib; ona görə heç bir ETA uydurulmur. Mənbə təsdiqlənəndə `apps/api/src/realtime.ts` provayderi qoşulur.
