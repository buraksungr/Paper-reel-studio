# Ülke siluetleri — ham kaynak veriler (v1.6.0 "Harita Tanı")

Bu dizindeki dosyalar **geliştirme zamanı girdileridir**. Ürün derlemesi
(`npm run build:all`) bunlara bağımlı değildir: üretilen tablo
`src/shared/mapShapesData.ts` depoda saklanır ve pakete derlenir — şablon
internetsiz ve ₺0 çalışır.

| Dosya | İçerik | Kaynak | Lisans |
| --- | --- | --- | --- |
| `countries-50m.json` | TopoJSON, 1:50m ölçekli dünya ülkeleri (`countries` nesnesi; ISO 3166-1 alpha-3 `id` + ad özellikleri) | `world-atlas@2.0.2` (Mike Bostock) → sınır verisi **Natural Earth 4.1.0** | Paket **ISC**, veri **kamu malı** |
| `LICENSE-world-atlas.txt` | world-atlas ISC lisans metni | `world-atlas@2.0.2` | ISC |

Ayrıntılı atıf/lisans metni paketle birlikte dağıtılır:
[`assets/data/MAP-SILHOUETTES-LICENSE.txt`](../../assets/data/MAP-SILHOUETTES-LICENSE.txt)

Bayrak görselleri bu dizinde değildir: görseller `assets/flags/`
(MIT `flag-icons` 7.6.0). Ülke **kodları ve adları** uygulamanın kendi
kataloğundan gelir: `src/shared/flags.ts` (178 ülke).

## Siluetleri yeniden üretme

```bash
node scripts/map-silhouettes/build.mjs   # → src/shared/mapShapesData.ts
npm run verify                           # v125 kapısı 178 silueti denetler
```

Betik internet istemez; yalnızca bu dizini ve `src/shared/flags.ts`
kataloğunu okur. Üreteç her ülkeyi kendi çerçevesine oturtur (0..1000
tamsayı koordinatlar), enlem kosinüs düzeltmesi uygular, 180. boylamı aşan
ülkeleri merkez boylama göre açar ve ana kütlenin %0,5'inden küçük
halkaları (gürültü adacıkları) atar.

> **`mapShapesData.ts` ELLE DÜZENLENMEZ.** Değişiklik gerekiyorsa üreteç
> betiği düzenlenir ve dosya yeniden üretilir.

## Kaynağın yeniden indirilmesi (gerekirse)

```bash
npm pack world-atlas@2.0.2                       # world-atlas-2.0.2.tgz
tar -xzf world-atlas-2.0.2.tgz package/countries-50m.json
mv package/countries-50m.json data/map-silhouettes/countries-50m.json
cp package/LICENSE data/map-silhouettes/LICENSE-world-atlas.txt
rm -rf package world-atlas-2.0.2.tgz
```

> **Not:** `countries-110m.json` çok kabadır (küçük devletler tanınmaz),
> `countries-10m.json` ise gereksiz ağırdır (birkaç MB); 1:50m ölçek
> 1080×1920 videoda tanınabilirlik ile dosya boyutu arasındaki dengedir.
> Katalogdaki 178 ülkenin tamamı 50m kaynağında bulunur; kaynakta kalan
> 37 eşleşmeyen geometri mikro bölge/denizaşırı topraktır ve yok sayılır.

## Ekranda tanınabilirlik eşiği

Her siluetin `mapShapeCoverage` değeri (kapsanan alan / çerçeve alanı)
`MAP_MIN_COVERAGE = 0,12` eşiğinin üstündedir; v125 kapısı 178 ülkenin
**hepsinin** oynatılabilir olduğunu doğrular. Eşiğin altındaki bir şekil
videoda leke gibi görünürdü ve havuza alınmazdı.
