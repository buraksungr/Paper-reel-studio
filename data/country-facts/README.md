# Ülke olguları — ham kaynak veriler (v1.5.4 "Ülkeyi Bil")

Bu dizindeki dosyalar **geliştirme zamanı girdileridir**. Ürün derlemesi
(`npm run build:all`) bunlara bağımlı değildir: üretilen tablo
`src/shared/countryFactsData.ts` depoda saklanır ve pakete derlenir.

| Dosya | İçerik | Kaynak | Lisans |
| --- | --- | --- | --- |
| `geonames-countryInfo.tsv` | GeoNames countryInfo (18 sütun TSV): ISO2/ISO3, İngilizce ad, başkent, yüzölçümü, nüfus, kıta, TLD, para kodu+adı, telefon kodu, diller, komşular | GeoNames.org | **CC BY 4.0** |
| `worldbank-population-2025.csv` | `Country Code,Year,Value` — katalogdaki 178 ülkenin 2025 ortayıl nüfus tahmini (SP.POP.TOTL) | Dünya Bankası WDI, DataHub `datasets/population` paketi | Paket **PDDL-1.0**, veri **CC BY 4.0** |

Ayrıntılı atıf/lisans metni paketle birlikte dağıtılır:
[`assets/data/COUNTRY-FACTS-LICENSE.txt`](../../assets/data/COUNTRY-FACTS-LICENSE.txt)

Bayrak görselleri ve renkleri bu dizinde değildir: görseller `assets/flags/`
(MIT `flag-icons` 7.6.0), renkler bu görsellerden **yerel ölçümle** türetilir.

## Tabloyu yeniden üretme

```bash
node scripts/country-facts/build.mjs   # → src/shared/countryFactsData.ts
npm run verify                          # v123 kapısı 178 ülkeyi denetler
```

Betik internet istemez; yalnızca bu dizini, `src/shared/flags.ts` kataloğunu
ve `assets/flags/*.png` dosyalarını okur.

## Kaynakların yeniden indirilmesi (gerekirse)

```bash
# GeoNames countryInfo (güncel ayna — para birimleri/nüfus güncel olmalı)
curl -L -H "Accept: application/vnd.github.raw" \
  https://api.github.com/repos/samvallad33/vestige/contents/crates/vestige-core/data/geonames/countryInfo.txt \
  -o data/country-facts/geonames-countryInfo.tsv

# Dünya Bankası nüfus (DataHub paketi, dal: main)
curl -L https://codeload.github.com/datasets/population/tar.gz/refs/heads/main -o /tmp/pop.tgz
tar -xzf /tmp/pop.tgz -C /tmp && head -1 /tmp/population-main/data/population.csv
```

> **Not:** GeoNames'ın birçok GitHub aynası bayattır (ör. Hırvatistan'da hâlâ
> HRK, Litvanya'da LTL gösterir). Yalnızca yukarıdaki ayna doğrulanmıştır.
> TSV'de tarihî satırlar da bulunur (`CS` Sırbistan-Karadağ, `AN` Hollanda
> Antilleri, `AQ` Antarktika) — üreteç yalnızca `src/shared/flags.ts`
> kataloğundaki 178 kodu okur, diğerlerini yok sayar.

## Doğrulama notu (2026-11-28)

178 katalog ülkesinin tamamında GeoNames'ın `population` sütunu ile Dünya
Bankası'nın 2025 değeri **birebir aynı** çıktı (0 uyuşmazlık). Nüfus için
resmî kaynak olarak yine de Dünya Bankası dosyası kullanılır ve veri yılı
(2025) ekranda dipnot olarak gösterilir.
