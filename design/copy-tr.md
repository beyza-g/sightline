# Turkish UI copy

Every string in the prototype, grouped by screen. `{…}` is filled in by code. Text in *italics* is for screen readers only.
Two words change by layout: desktop says **tıkla**, mobile (≤ 760px) says **dokun**.

## Every screen

| Where | Text |
|---|---|
| Page title | NOVA ECHO bilet akışı |
| Ribbon | Bağımsız tasarım konsepti · Biletix ile bağlantılı değildir · Demo veriler |
| Wordmark | biletix |
| Tag next to it | Konsept |
| Price format | 1.450 ₺ |

## 1. Event

### First screen

| Where | Text |
|---|---|
| Title | NOVA ECHO |
| Top right, desktop only | Live in İstanbul |
| Date | 12 Haziran 2027, Cumartesi |
| Venue | Yamaç Açıkhava, İstanbul |
| Time | 21.15'te sahnede |
| Doors | Kapılar 19.00'da açılır |
| Button | Yerini seç |
| *Photo* | *Gece, açık havada mavi ışıklar içindeki sahne ve önünde oturan kalabalık* |

### Timeline

| Hour | Title | Text | *Photo* |
|---|---|---|---|
| 19.00 | Kapılar açılır | Hava hâlâ aydınlık. Yerini bul, vadiye karşı otur, acele etme. | *Gün batımında boş taş amfitiyatro* |
| 20.00 | Ön grup çıkar | Güneş inerken ilk şarkılar. Geç kalırsan NOVA ECHO'yu kaçırmazsın. | *Akşamüstü amfitiyatroda gitar çalan ön grup sanatçısı, arkadan* |
| 21.15 | NOVA ECHO sahnede | Işıklar söner, ekranlar açılır. Bu saatte yerinde ol. | *Mavi sis içinde sahnedeki grubun silueti ve ayaktaki kalabalık* |
| ~23.00 | Gece biter | Bitiş saati yaklaşıktır. Dönüş servisleri çıkışta bekler. | *Gecenin sonunda ellerini kaldırmış kalabalık ve uzakta parlayan sahne* |

### Preview scene

| Where | Text |
|---|---|
| Title | Almadan önce, koltuğundan bak. |
| Caption 1 | En üst sıra: bütün sahne, uzaktan |
| Caption 2 | Orta tribün: karşıdan ve net |
| Caption 3 | Ayakta: sahnenin dibinde, kalabalığın içinde |
| *Canvas* | *Kaydırdıkça en arka sıradan sahne önüne yaklaşan görünüm* |

### Practical answers

Title: **Gitmeden bilmen gerekenler**

| Question | Answer | Detail |
|---|---|---|
| Oturacak mıyım, ayakta mı? | İkisi de var. Tribünler numaralı, sahne önü ayakta. | Ayakta alanda yer numarası yoktur; erken gelen öne geçer. |
| Yaş sınırı | 7 yaş altı alınmaz. 16 yaş altı bir yetişkinle girer. | Demo etkinlik kuralıdır. |
| Nasıl giderim? | Metrodan ring servisle 12 dakika. | Servisler 18.00'den itibaren 10 dakikada bir. Otopark sınırlı. |
| Son dönüş | Son servis 23.45, son metro 00.20. | Konser biterken çıkarsan ikisine de rahat yetişirsin. |

Button: Yerini seç

### Sticky bar

| Where | Text |
|---|---|
| Date | 12 Haziran |
| After the date, desktop only | , Cumartesi 21.15 |
| Price | 1.450 ₺'den |
| Restricted price | Kısıtlı görüş 1.150 ₺'den |
| Button | Yerini seç |

## 2. Venue

### Header and bottom actions

| Where | Text |
|---|---|
| Back, desktop | ← NOVA ECHO |
| Back, mobile | ← |
| *Back* | *Etkinliğe dön* |
| Breadcrumb | Mekân › {bölüm} |
| *Breadcrumb* | *Konum* |
| Group size | {N} kişi |
| *Group size control* | *Kişi sayısı* |
| *Minus, plus* | *Bir kişi azalt*, *Bir kişi artır* |
| Bottom left | Tüm mekân |
| Next to it | Bana öner |
| *Map* | *Yamaç Açıkhava haritası. Bölüme tıkla, yaklaş; koltuğa tıkla, grubunu yerleştir.* |
| *Keyboard section list* | *{bölüm}, {fiyat}* |

### Group size dialog

| Where | Text |
|---|---|
| Title | Kaç kişisiniz? |
| Text | Yan yana oturacağınız yerleri gösterelim. |
| Buttons | 1 2 3 4 5 6 7 8 |
| *Button* | *{N} kişi* |

### Map

| Where | Text |
|---|---|
| Section names | A Blok, B Blok, C Blok, D Blok, E Blok, F Blok, G Blok, H Blok, I Blok, J Blok, K Blok, Sol Yan, Sağ Yan, Ayakta alan |
| Labels, desktop | A … K, Sol Yan, Sağ Yan, Ayakta + {fiyat} |
| Labels, mobile | same, but Sol, Sağ |
| Sold-out label | Tükendi |
| Sound desk | Ses masası |
| Key hint, desktop | Bir bölüme tıkla, yaklaş. |
| Key hint, mobile | Bir bölüme dokun, yaklaş. |
| Key | Kategori 1, Kategori 2, Kategori 3, Ayakta |
| Seat legend | Boş, Senin grubun, Dolu, Kısıtlı görüş, Tekerlekli sandalye |

### Tooltip on a seat

| Case | Line 1 | Line 2 |
|---|---|---|
| Fits, group | Sıra {sıra}, koltuk {ilk}–{son} | {toplam} |
| Fits, one person | Sıra {sıra}, koltuk {no} | {toplam} |
| Fits, restricted | same | {toplam} · Kısıtlı görüş |
| Does not fit | {N} koltuk yan yana sığmıyor | En yakını: Sıra {sıra} |
| Does not fit, nearest is in another section | same | En yakını: Sıra {sıra}, {bölüm} |

### Messages (toast)

| Case | Text |
|---|---|
| No fit | Burada {N} koltuk yan yana kalmadı. En yakını: {yer}. |
| Sold seat, group | Bu koltuk dolu. {N} yan yana yer için en yakını: {yer}. |
| Sold seat, one person | Bu koltuk dolu. En yakın boş yer: {yer}. |
| Sold-out section | {bölüm} tükendi. Yanındaki bloklarda yer var. |
| Group size changed, moved | {N} koltuk burada yan yana sığmadı, en yakın yere taşıdık: {yer} |
| Standing area opened, desktop | Ayakta alanda duracağın noktaya tıkla, oradan nasıl göründüğüne bak. |
| Standing area opened, mobile | Ayakta alanda duracağın noktaya dokun, oradan nasıl göründüğüne bak. |
| Button in the first three | Oraya yerleştir |

`{yer}` = `D Blok, sıra 7, koltuk 3–5`, for one person `D Blok, sıra 7, koltuk 4`, or `Ayakta alan`.

### Seat panel

| Where | Text |
|---|---|
| *Panel* | *Seçili yer* |
| Title | {yer} |
| Title, standing | Ayakta alan, {N} kişi |
| Outline switch | Çizim |
| *Close (✕)* | *Seçimi kapat* |
| Steps, seats | ← Yan koltuk, ↑ Öne, ↓ Arkaya, Yan koltuk → |
| Steps, standing | ← Sola, ↑ Öne, ↓ Arkaya, Sağa → |
| Details button | Detaylar |
| Details text | Sahneye {m} m, sahneden {m} m yukarıda, açı {derece}°, sahnenin %{oran}'i açık |
| Below stage height | …sahneden {m} m aşağıda… |
| Under the total, group | Kişi başı {fiyat}, hizmet dahil |
| Under the total, one person, mixed prices or standing | Hizmet bedeli dahil |
| Secondary button | Karşılaştır |
| Primary, group | Bu {N} yerle devam et |
| Primary, one person | Bu yerle devam et |
| Primary, standing | {N} kişiyle devam et |
| *Preview* | *{yer} konumundan sahne görünümü: {etiketler}* |
| *Plan inset* | *Mekân planında yerin ve sahneye bakış açın* |

### Rating and view chips

| Group | Texts |
|---|---|
| Rating | Mükemmel görüş, İyi görüş, Kısıtlı görüş |
| Distance | Sahnenin dibinde, Sahneye yakın, Orta mesafe, Uzaktan, geniş açı (this last one is a single chip) |
| Angle | Tam karşıdan, Hafif sağdan, Hafif soldan, Sağ çaprazdan, Sol çaprazdan, Tam sağ yandan, Tam sol yandan |
| Screens | Ekranlar net, Ekranlar kısmen, Ekranlar görünmüyor, Sol ekran kısmen, Sağ ekran kısmen, Sol ekran görünmüyor, Sağ ekran görünmüyor, Yalnız sol ekran, Yalnız sağ ekran |
| Obstruction | Ses masası önünde, Kule sahneyi kesiyor, Ekran sahneyi kapatıyor, Sahne kısmen kapalı |

### Suggestions

| Where | Text |
|---|---|
| Title, group | {N} kişi, yan yana |
| Title, one person | Tek kişilik öneriler |
| Cards | En iyi görüş, Dengeli, En uygun fiyat |
| Button | Karşılaştır |
| *Sheet* | *Öneriler* |
| *Close (✕)* | *Önerileri kapat* |

### Compare

| Where | Text |
|---|---|
| Title | Aynı an, farklı yerlerden |
| *Screen* | *Karşılaştırma* |
| Close | Kapat |
| First column, current choice | Şu anki seçimin |
| First column, opened from the suggestions | Karşılaştırma buna göre |
| Differences | daha yakın, daha uzak, daha açılı, daha karşıdan |
| Price difference | {fark} daha uygun, {fark} daha pahalı |
| Button, current choice | Bununla kal |
| Button, others | Bunu seç |

## 3. Summary

| Where | Text |
|---|---|
| Top right | Yeri değiştir |
| Title | Her şey tamam mı? |
| Event | NOVA ECHO |
| Date and venue | 12 Haziran 2027, Cumartesi · Yamaç Açıkhava |
| Hours | 19.00 Kapılar, 20.00 Ön grup, 21.15 NOVA ECHO, ~23.00 Bitiş |
| Price rows | {N} bilet, Hizmet bedeli, Toplam |
| Button | Demoyu tamamla |
| Under it | Ödeme alınmaz, gerçek bilet düzenlenmez. |

## 4. Confirmation

| Where | Text |
|---|---|
| Title | Artık ne göreceğini biliyorsun. |
| Text | Bu bir tasarım demosu. Gerçek bir bilet düzenlenmedi, ödeme alınmadı. |
| Button | Baştan başla |
| Ticket, event | NOVA ECHO |
| Ticket | Tarih: 12 Haziran 2027 |
| Ticket | Sahnede: 21.15 |
| Ticket | Yer: {bölüm}, sıra {sıra}, or Ayakta alan |
| Ticket, seats | Koltuk: {ilk}–{son} |
| Ticket, standing | Kişi: {N} |
| Ticket note | Demo bilet, girişte geçerli değildir |

## Artboard titles on the canvas (not part of the UI)

Tıklanabilir akış (Play), Koltuk seçildi, Karşılaştırma, Mobil · Etkinlik, Mobil · Mekân, Mobil · Koltuk seçildi, Mobil · Özet
