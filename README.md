# Genel Muhasebe · 30 Günlük Maraton

Telefonda uygulama gibi çalışan, şifreyle korunan Genel Muhasebe çalışma programı.

- 30 günlük takvim ve ilerleme takibi
- Günlük konu anlatımları ve örnek yevmiye kayıtları
- Leitner kutusu ile aralıklı tekrar yapan çalışma kartları (160 kart)
- 4 haftalık test ve final denemesi, anında açıklamalı geri bildirim
- Kısaltmalar sözlüğü, Tekdüzen Hesap Planı listesi, 2026 güncel rakamlar
- PDF çalışma dosyasını indirme
- Açık/koyu tema; ana ekrana eklenince internetsiz çalışır

## Gizlilik

Ders içeriği bu repoda yalnızca **şifrelenmiş** olarak bulunur (`data.enc`, `pdf.enc`;
AES-256-GCM, anahtar PBKDF2-SHA256 ile şifreden türetilir). İçerik tarayıcıda, şifre
girildikten sonra çözülür. İlerleme bilgileri yalnızca kullanıcının kendi cihazında saklanır.

## Şifreyi değiştirmek

```bash
pip install cryptography
python tools/sifre_degistir.py
git add data.enc pdf.enc && git commit -m "Şifre değişti" && git push
```

## Lisans

Tüm hakları saklıdır. İzin alınmadan kopyalanamaz, çoğaltılamaz ve yeniden yayınlanamaz.
