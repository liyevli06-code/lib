# SmartRoute — texniki arxitektura

## Prinsip
Heç bir nəqliyyat məlumatı uydurulmur. Mənbədə olmayan dəyər `null` olur və UI-da **“məlumat yoxdur”**, hesablanan dəyər isə **“təxmini”** kimi işarələnir. Dataset yoxdursa API 503 qaytarır, demo marşrut göstərilmir.

## Məlumat mənbələri (araşdırma nəticəsi)

| Məlumat | Mənbə | Status |
|---|---|---|
| Avtobus marşrutları, dayanacaqlar, yol xətti | OpenStreetMap (Overpass, `route=bus` relation-ları), ODbL | İşlədilir. Tamlığı və aktuallığı könüllü xəritəçilərdən asılıdır |
| Ünvan axtarışı | Nominatim (OSM) | İşlədilir (proksi, keş, 1 sorğu/san). İstehsalda öz serverinizi verin |
| Gediş haqqı | `data/fares.json` (əl ilə, hər qeyd mənbə URL-i ilə) | Hazırda boşdur → “məlumat yoxdur” |
| Hərəkət cədvəli / interval | OSM `interval`, `opening_hours` etiketləri (varsa) | Rəsmi cədvəl açıq yayımlanmır |
| Real vaxt GPS | Rəsmi açıq/lisenziyalı API təsdiqlənməyib | `RealtimeProvider` interfeysi hazırdır, provayder qoşulmayıb |
| Əlçatanlıq | OSM `wheelchair` etiketi (varsa) | Əhatə azdır; olmayanda filtr izah verir |

Qeyd: AYNA-nın “Map AYNA” xəritəsi marşrut xətlərini göstərir, lakin rəsmi GTFS/açıq API və lisenziya tapılmayıb. İcazə alındıqda `packages/pipeline`-a yeni mənbə adapteri əlavə etmək kifayətdir.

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
