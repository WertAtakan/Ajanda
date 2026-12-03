const AYLAR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
];

const GUNLER = [
  "Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"
];

const HAFTA_SIRASI = [1, 2, 3, 4, 5, 6, 0];

const SEKME_ADLARI = {
  "ana-sayfa": "Ana Sayfa",
  "takvim": "Takvim ve Hatırlatıcılar",
  "beslenme": "Beslenme Günlüğü",
  "spor": "Spor Programı"
};

let veri = {
  aliskanlikTanimlari: [],
  haftalikSpor: { "1": [], "2": [], "3": [], "4": [], "5": [], "6": [], "0": [] },
  hatirlaticilar: [],
  dogumGunleri: [],
  gunler: {}
};

let takvimAyTarih = new Date();
let seciliTarihAnahtar = tarihAnahtariUret(new Date());
let dosyaSha = null;
let kayitZamanlayici = null;

function tarihAnahtariUret(tarih) {
  const yil = tarih.getFullYear();
  const ay = String(tarih.getMonth() + 1).padStart(2, "0");
  const gun = String(tarih.getDate()).padStart(2, "0");
  return `${yil}-${ay}-${gun}`;
}

function anahtardanTarihe(anahtar) {
  const [yil, ay, gun] = anahtar.split("-").map(Number);
  return new Date(yil, ay - 1, gun);
}

function tarihOkunurFormat(anahtar) {
  const t = anahtardanTarihe(anahtar);
  return `${t.getDate()} ${AYLAR[t.getMonth()]} ${t.getFullYear()}`;
}

function gunVerisiGetir(anahtar) {
  if (!veri.gunler[anahtar]) {
    veri.gunler[anahtar] = {
      plan: [],
      yemek: [],
      aliskanliklar: {},
      sporTamamlanan: {}
    };
  }
  if (!veri.gunler[anahtar].sporTamamlanan) {
    veri.gunler[anahtar].sporTamamlanan = {};
  }
  return veri.gunler[anahtar];
}

function yerelKaydet() {
  localStorage.setItem("ajanda_v2_veri", JSON.stringify(veri));
  githubSenkronPlanla();
}

function yerelYukle() {
  const kayitli = localStorage.getItem("ajanda_v2_veri");
  if (kayitli) {
    const cozulmus = JSON.parse(kayitli);
    veri = {
      aliskanlikTanimlari: cozulmus.aliskanlikTanimlari || [],
      haftalikSpor: cozulmus.haftalikSpor || { "1": [], "2": [], "3": [], "4": [], "5": [], "6": [], "0": [] },
      hatirlaticilar: cozulmus.hatirlaticilar || [],
      dogumGunleri: cozulmus.dogumGunleri || [],
      gunler: cozulmus.gunler || {}
    };
  }
}

function ghAyarlariGetir() {
  return {
    kullanici: localStorage.getItem("gh_kullanici") || "",
    repo: localStorage.getItem("gh_repo") || "",
    dosya: localStorage.getItem("gh_dosya") || "veri.json",
    token: localStorage.getItem("gh_token") || ""
  };
}

function durumGuncelle(metin, bagliMi) {
  const etiket = document.getElementById("senkron-durum");
  etiket.textContent = metin;
  if (bagliMi) {
    etiket.classList.add("bagli");
  } else {
    etiket.classList.remove("bagli");
  }
}

async function githubVeriCek() {
  const ayar = ghAyarlariGetir();
  if (!ayar.kullanici || !ayar.repo || !ayar.token) return;

  durumGuncelle("GitHub eşitleniyor...", false);
  const url = `https://api.github.com/repos/${ayar.kullanici}/${ayar.repo}/contents/${ayar.dosya}`;

  try {
    const yanit = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${ayar.token}`,
        "Accept": "application/vnd.github.v3+json"
      },
      cache: "no-store"
    });

    if (yanit.ok) {
      const sonuc = await yanit.json();
      dosyaSha = sonuc.sha;
      const cozulmusMetin = decodeURIComponent(escape(atob(sonuc.content.replace(/\n/g, ""))));
      const uzakVeri = JSON.parse(cozulmusMetin);
      if (uzakVeri && uzakVeri.gunler) {
        veri = {
          aliskanlikTanimlari: uzakVeri.aliskanlikTanimlari || [],
          haftalikSpor: uzakVeri.haftalikSpor || { "1": [], "2": [], "3": [], "4": [], "5": [], "6": [], "0": [] },
          hatirlaticilar: uzakVeri.hatirlaticilar || [],
          dogumGunleri: uzakVeri.dogumGunleri || [],
          gunler: uzakVeri.gunler || {}
        };
        localStorage.setItem("ajanda_v2_veri", JSON.stringify(veri));
      }
      durumGuncelle("GitHub Bağlı", true);
      tumEkraniCiz();
    } else if (yanit.status === 404) {
      await githubVeriGonder();
    } else {
      durumGuncelle("GitHub Bağlantı Hatası", false);
    }
  } catch (e) {
    durumGuncelle("Çevrimdışı Mod", false);
  }
}

function githubSenkronPlanla() {
  const ayar = ghAyarlariGetir();
  if (!ayar.kullanici || !ayar.repo || !ayar.token) return;

  durumGuncelle("Kaydediliyor...", false);
  clearTimeout(kayitZamanlayici);
  kayitZamanlayici = setTimeout(githubVeriGonder, 800);
}

async function githubVeriGonder() {
  const ayar = ghAyarlariGetir();
  if (!ayar.kullanici || !ayar.repo || !ayar.token) return;

  const url = `https://api.github.com/repos/${ayar.kullanici}/${ayar.repo}/contents/${ayar.dosya}`;
  const icerikMetin = JSON.stringify(veri, null, 2);
  const base64Icerik = btoa(unescape(encodeURIComponent(icerikMetin)));

  const govde = {
    message: `Güncelleme: ${seciliTarihAnahtar}`,
    content: base64Icerik
  };
  if (dosyaSha) {
    govde.sha = dosyaSha;
  }

  try {
    const yanit = await fetch(url, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${ayar.token}`,
        "Accept": "application/vnd.github.v3+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(govde)
    });

    if (yanit.ok) {
      const sonuc = await yanit.json();
      dosyaSha = sonuc.content.sha;
      durumGuncelle("GitHub Güncel", true);
    } else {
      durumGuncelle("GitHub Yazma Hatası", false);
    }
  } catch (e) {
    durumGuncelle("Çevrimdışı Mod", false);
  }
}

function sekmeDegistir(sekmeAdi) {
  document.querySelectorAll(".sekme-gorunum").forEach(el => el.classList.remove("aktif"));
  document.getElementById(`sekme-${sekmeAdi}`).classList.add("aktif");

  document.querySelectorAll(".menu-oge[data-sekme]").forEach(btn => {
    btn.classList.toggle("aktif", btn.dataset.sekme === sekmeAdi);
  });

  document.getElementById("aktif-sekme-etiket").textContent = SEKME_ADLARI[sekmeAdi];
  document.getElementById("acilir-menu").classList.add("gizli");
  tumEkraniCiz();
}

function gunKaydir(fark) {
  const t = anahtardanTarihe(seciliTarihAnahtar);
  t.setDate(t.getDate() + fark);
  seciliTarihAnahtar = tarihAnahtariUret(t);
  takvimAyTarih = new Date(t.getFullYear(), t.getMonth(), 1);
  tumEkraniCiz();
}

function buguneGit() {
  const bugun = new Date();
  seciliTarihAnahtar = tarihAnahtariUret(bugun);
  takvimAyTarih = new Date(bugun.getFullYear(), bugun.getMonth(), 1);
  tumEkraniCiz();
}

function yaklasanlariHesapla() {
  const simdi = new Date();
  const bugunSifir = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());
  const sonuc = [];

  veri.hatirlaticilar.forEach(h => {
    const hedef = anahtardanTarihe(h.tarih);
    const farkGun = Math.round((hedef - bugunSifir) / 86400000);
    if (farkGun >= 0 && farkGun <= 3) {
      sonuc.push({ tur: "hatirlatici", farkGun, saat: h.saat || "", baslik: h.baslik });
    }
  });

  veri.dogumGunleri.forEach(d => {
    const [ay, gun] = d.ayGun.split("-").map(Number);
    let hedef = new Date(bugunSifir.getFullYear(), ay - 1, gun);
    if (hedef < bugunSifir) {
      hedef = new Date(bugunSifir.getFullYear() + 1, ay - 1, gun);
    }
    const farkGun = Math.round((hedef - bugunSifir) / 86400000);
    if (farkGun >= 0 && farkGun <= 3) {
      sonuc.push({ tur: "dogum", farkGun, saat: "", baslik: d.isim });
    }
  });

  sonuc.sort((a, b) => a.farkGun - b.farkGun || (a.saat || "99:99").localeCompare(b.saat || "99:99"));
  return sonuc;
}

function yaklasanlarCiz() {
  const kutu = document.getElementById("yaklasanlar-serit");
  kutu.innerHTML = "";
  const liste = yaklasanlariHesapla();

  if (liste.length === 0) {
    kutu.classList.add("gizli");
    return;
  }

  kutu.classList.remove("gizli");
  liste.forEach(oge => {
    const span = document.createElement("span");
    span.className = `yaklasan-etiket ${oge.tur === "dogum" ? "dogum" : ""}`;
    const zamanMetin = oge.farkGun === 0 ? "Bugün" : oge.farkGun === 1 ? "Yarın" : `${oge.farkGun} gün sonra`;
    const saatMetin = oge.saat ? ` ${oge.saat}'a kadar` : "";
    const onEk = oge.tur === "dogum" ? "Doğum Günü" : "Hatırlatıcı";
    span.textContent = `${zamanMetin}${saatMetin} (${onEk}): ${oge.baslik}`;
    kutu.appendChild(span);
  });
}

function seriHesapla(aliskanlikId) {
  let seri = 0;
  let kontrol = anahtardanTarihe(seciliTarihAnahtar);
  const bugunVeri = gunVerisiGetir(seciliTarihAnahtar);

  if (!bugunVeri.aliskanliklar[aliskanlikId]) {
    kontrol.setDate(kontrol.getDate() - 1);
  }

  while (true) {
    const anahtar = tarihAnahtariUret(kontrol);
    const g = veri.gunler[anahtar];
    if (g && g.aliskanliklar && g.aliskanliklar[aliskanlikId]) {
      seri++;
      kontrol.setDate(kontrol.getDate() - 1);
    } else {
      break;
    }
  }
  return seri;
}

function ozelKutucukOlustur(isaretliMi) {
  const kutu = document.createElement("div");
  kutu.className = `ozel-checkbox ${isaretliMi ? "isaretli" : ""}`;
  return kutu;
}

function anaSayfaCiz() {
  yaklasanlarCiz();

  const seciliTarihObj = anahtardanTarihe(seciliTarihAnahtar);
  const gunAdi = GUNLER[seciliTarihObj.getDay()];

  document.getElementById("ana-tarih-baslik").textContent = tarihOkunurFormat(seciliTarihAnahtar);
  document.getElementById("ana-gun-adi").textContent = gunAdi;

  const gVeri = gunVerisiGetir(seciliTarihAnahtar);
  const ayGun = seciliTarihAnahtar.slice(5);

  const ozelKart = document.getElementById("ozel-gunler-kart");
  const ozelListe = document.getElementById("ana-ozel-liste");
  ozelListe.innerHTML = "";

  const gunDogumlari = veri.dogumGunleri.filter(d => d.ayGun === ayGun);
  const gunHatirlaticilari = veri.hatirlaticilar
    .filter(h => h.tarih === seciliTarihAnahtar)
    .sort((a, b) => (a.saat || "99:99").localeCompare(b.saat || "99:99"));

  if (gunDogumlari.length === 0 && gunHatirlaticilari.length === 0) {
    ozelKart.classList.add("gizli");
  } else {
    ozelKart.classList.remove("gizli");
    gunDogumlari.forEach(d => {
      const li = document.createElement("li");
      li.className = "liste-oge";
      const sol = document.createElement("div");
      sol.className = "oge-sol";
      const rozet = document.createElement("span");
      rozet.className = "tur-rozet tur-dogum";
      rozet.textContent = "Doğum Günü";
      const metin = document.createElement("span");
      metin.className = "oge-metin";
      metin.textContent = d.isim;
      sol.append(rozet, metin);
      li.appendChild(sol);
      ozelListe.appendChild(li);
    });

    gunHatirlaticilari.forEach(h => {
      const li = document.createElement("li");
      li.className = "liste-oge";
      const sol = document.createElement("div");
      sol.className = "oge-sol";
      const rozet = document.createElement("span");
      rozet.className = "tur-rozet tur-hatirlatici";
      rozet.textContent = "Hatırlatıcı";
      sol.appendChild(rozet);

      if (h.saat) {
        const saatSpan = document.createElement("span");
        saatSpan.className = "saat-kutu";
        saatSpan.textContent = h.saat;
        sol.appendChild(saatSpan);
      }

      const metin = document.createElement("span");
      metin.className = "oge-metin";
      metin.textContent = h.baslik;
      sol.appendChild(metin);
      li.appendChild(sol);
      ozelListe.appendChild(li);
    });
  }

  const planListe = document.getElementById("plan-liste");
  planListe.innerHTML = "";
  gVeri.plan.sort((a, b) => (a.saat || "99:99").localeCompare(b.saat || "99:99"));

  if (gVeri.plan.length === 0) {
    planListe.innerHTML = `<li class="bos-bilgi">Bu gün için plan eklenmedi.</li>`;
  } else {
    gVeri.plan.forEach((oge, index) => {
      const li = document.createElement("li");
      li.className = `liste-oge ${oge.tamam ? "tamam-kart" : ""}`;
      const sol = document.createElement("div");
      sol.className = `oge-sol ${oge.tamam ? "tamam" : ""}`;

      sol.appendChild(ozelKutucukOlustur(Boolean(oge.tamam)));

      const icerikGrup = document.createElement("div");
      icerikGrup.className = "oge-icerik-grup";

      if (oge.saat) {
        const saatSpan = document.createElement("span");
        saatSpan.className = "saat-kutu";
        saatSpan.textContent = oge.saat;
        icerikGrup.appendChild(saatSpan);
      }

      const metinSpan = document.createElement("span");
      metinSpan.className = "oge-metin";
      metinSpan.textContent = oge.metin;
      icerikGrup.appendChild(metinSpan);

      sol.appendChild(icerikGrup);

      sol.addEventListener("click", () => {
        oge.tamam = !oge.tamam;
        yerelKaydet();
        tumEkraniCiz();
      });

      const silBtn = document.createElement("button");
      silBtn.className = "sil-btn";
      silBtn.textContent = "×";
      silBtn.addEventListener("click", () => {
        gVeri.plan.splice(index, 1);
        yerelKaydet();
        tumEkraniCiz();
      });

      li.append(sol, silBtn);
      planListe.appendChild(li);
    });
  }

  const aliskanlikListe = document.getElementById("aliskanlik-liste");
  aliskanlikListe.innerHTML = "";

  if (veri.aliskanlikTanimlari.length === 0) {
    aliskanlikListe.innerHTML = `<li class="bos-bilgi">Henüz rutin alışkanlık tanımlanmadı.</li>`;
  } else {
    veri.aliskanlikTanimlari.forEach((tanim, index) => {
      const yapildi = Boolean(gVeri.aliskanliklar[tanim.id]);
      const seri = seriHesapla(tanim.id);

      const li = document.createElement("li");
      li.className = `liste-oge ${yapildi ? "tamam-kart" : ""}`;
      const sol = document.createElement("div");
      sol.className = `oge-sol ${yapildi ? "tamam" : ""}`;

      sol.appendChild(ozelKutucukOlustur(yapildi));

      const icerikGrup = document.createElement("div");
      icerikGrup.className = "oge-icerik-grup";

      const metinSpan = document.createElement("span");
      metinSpan.className = "oge-metin";
      metinSpan.textContent = tanim.ad;
      icerikGrup.appendChild(metinSpan);

      if (seri > 0) {
        const seriSpan = document.createElement("span");
        seriSpan.className = "seri-kutu";
        seriSpan.textContent = `${seri} gün seri`;
        icerikGrup.appendChild(seriSpan);
      }

      sol.appendChild(icerikGrup);

      sol.addEventListener("click", () => {
        gVeri.aliskanliklar[tanim.id] = !yapildi;
        yerelKaydet();
        tumEkraniCiz();
      });

      const silBtn = document.createElement("button");
      silBtn.className = "sil-btn";
      silBtn.textContent = "×";
      silBtn.addEventListener("click", () => {
        veri.aliskanlikTanimlari.splice(index, 1);
        yerelKaydet();
        tumEkraniCiz();
      });

      li.append(sol, silBtn);
      aliskanlikListe.appendChild(li);
    });
  }
}

function takvimSayfaCiz() {
  const izgara = document.getElementById("takvim-izgara");
  const baslik = document.getElementById("ay-yil-baslik");
  izgara.innerHTML = "";

  const yil = takvimAyTarih.getFullYear();
  const ay = takvimAyTarih.getMonth();
  baslik.textContent = `${AYLAR[ay]} ${yil}`;

  const ilkGun = new Date(yil, ay, 1).getDay();
  const bosluk = ilkGun === 0 ? 6 : ilkGun - 1;
  const gunSayisi = new Date(yil, ay + 1, 0).getDate();
  const bugunAnahtar = tarihAnahtariUret(new Date());

  for (let i = 0; i < bosluk; i++) {
    izgara.appendChild(document.createElement("div"));
  }

  for (let gun = 1; gun <= gunSayisi; gun++) {
    const anahtar = tarihAnahtariUret(new Date(yil, ay, gun));
    const ayGun = anahtar.slice(5);
    const hucre = document.createElement("div");
    hucre.className = "gun-kutu";

    if (anahtar === seciliTarihAnahtar) hucre.classList.add("secili");
    if (anahtar === bugunAnahtar) hucre.classList.add("bugun");

    const sayi = document.createElement("span");
    sayi.textContent = gun;
    hucre.appendChild(sayi);

    const noktalar = document.createElement("div");
    noktalar.className = "nokta-grup";
    const gVeri = veri.gunler[anahtar];

    if (gVeri && gVeri.plan && gVeri.plan.length > 0) {
      const n = document.createElement("i");
      n.className = "nokta n-plan";
      noktalar.appendChild(n);
    }
    if (veri.hatirlaticilar.some(h => h.tarih === anahtar)) {
      const n = document.createElement("i");
      n.className = "nokta n-hatirlatici";
      noktalar.appendChild(n);
    }
    if (veri.dogumGunleri.some(d => d.ayGun === ayGun)) {
      const n = document.createElement("i");
      n.className = "nokta n-dogum";
      noktalar.appendChild(n);
    }
    if (gVeri && gVeri.aliskanliklar && Object.values(gVeri.aliskanliklar).some(v => v)) {
      const n = document.createElement("i");
      n.className = "nokta n-aliskanlik";
      noktalar.appendChild(n);
    }

    hucre.appendChild(noktalar);
    hucre.addEventListener("click", () => {
      seciliTarihAnahtar = anahtar;
      takvimSayfaCiz();
    });
    izgara.appendChild(hucre);
  }

  document.getElementById("takvim-secili-baslik").textContent = tarihOkunurFormat(seciliTarihAnahtar);
  const ayGunSecili = seciliTarihAnahtar.slice(5);

  const hatListe = document.getElementById("takvim-hatirlatici-liste");
  hatListe.innerHTML = "";
  veri.hatirlaticilar.forEach((h, index) => {
    if (h.tarih !== seciliTarihAnahtar) return;
    const li = document.createElement("li");
    li.className = "liste-oge";
    const icerik = document.createElement("div");
    icerik.className = "oge-icerik-grup";
    if (h.saat) {
      const s = document.createElement("span");
      s.className = "saat-kutu";
      s.textContent = h.saat;
      icerik.appendChild(s);
    }
    const span = document.createElement("span");
    span.className = "oge-metin";
    span.textContent = h.baslik;
    icerik.appendChild(span);

    const sil = document.createElement("button");
    sil.className = "sil-btn";
    sil.textContent = "×";
    sil.addEventListener("click", () => {
      veri.hatirlaticilar.splice(index, 1);
      yerelKaydet();
      tumEkraniCiz();
    });
    li.append(icerik, sil);
    hatListe.appendChild(li);
  });

  const dogumListe = document.getElementById("takvim-dogum-liste");
  dogumListe.innerHTML = "";
  veri.dogumGunleri.forEach((d, index) => {
    if (d.ayGun !== ayGunSecili) return;
    const li = document.createElement("li");
    li.className = "liste-oge";
    const span = document.createElement("span");
    span.className = "oge-metin";
    span.textContent = `${d.isim} (Her yıl)`;
    const sil = document.createElement("button");
    sil.className = "sil-btn";
    sil.textContent = "×";
    sil.addEventListener("click", () => {
      veri.dogumGunleri.splice(index, 1);
      yerelKaydet();
      tumEkraniCiz();
    });
    li.append(span, sil);
    dogumListe.appendChild(li);
  });

  const tumListe = document.getElementById("tum-hatirlaticilar-liste");
  tumListe.innerHTML = "";
  const siraliHat = [...veri.hatirlaticilar].sort((a, b) => a.tarih.localeCompare(b.tarih) || (a.saat || "99:99").localeCompare(b.saat || "99:99"));

  if (siraliHat.length === 0 && veri.dogumGunleri.length === 0) {
    tumListe.innerHTML = `<li class="bos-bilgi">Kayıtlı hatırlatıcı veya doğum günü yok.</li>`;
  } else {
    siraliHat.forEach(h => {
      const li = document.createElement("li");
      li.className = "liste-oge";
      const sol = document.createElement("div");
      sol.className = "oge-sol";
      const rozet = document.createElement("span");
      rozet.className = "tur-rozet tur-hatirlatici";
      rozet.textContent = tarihOkunurFormat(h.tarih);
      sol.appendChild(rozet);

      if (h.saat) {
        const s = document.createElement("span");
        s.className = "saat-kutu";
        s.textContent = h.saat;
        sol.appendChild(s);
      }

      const metin = document.createElement("span");
      metin.className = "oge-metin";
      metin.textContent = h.baslik;
      sol.appendChild(metin);

      sol.addEventListener("click", () => {
        seciliTarihAnahtar = h.tarih;
        takvimAyTarih = anahtardanTarihe(h.tarih);
        takvimSayfaCiz();
      });
      li.appendChild(sol);
      tumListe.appendChild(li);
    });

    veri.dogumGunleri.forEach(d => {
      const [ayNo, gunNo] = d.ayGun.split("-").map(Number);
      const li = document.createElement("li");
      li.className = "liste-oge";
      const sol = document.createElement("div");
      sol.className = "oge-sol";
      const rozet = document.createElement("span");
      rozet.className = "tur-rozet tur-dogum";
      rozet.textContent = `${gunNo} ${AYLAR[ayNo - 1]}`;
      const metin = document.createElement("span");
      metin.className = "oge-metin";
      metin.textContent = d.isim;
      sol.append(rozet, metin);
      li.appendChild(sol);
      tumListe.appendChild(li);
    });
  }
}

function beslenmeSayfaCiz() {
  document.getElementById("yemek-tarih-baslik").textContent = tarihOkunurFormat(seciliTarihAnahtar);
  const gVeri = gunVerisiGetir(seciliTarihAnahtar);
  const yemekListe = document.getElementById("yemek-liste");
  yemekListe.innerHTML = "";

  gVeri.yemek.sort((a, b) => (a.saat || "99:99").localeCompare(b.saat || "99:99"));

  if (gVeri.yemek.length === 0) {
    yemekListe.innerHTML = `<li class="bos-bilgi">Bu gün için henüz öğün kaydedilmedi.</li>`;
    return;
  }

  gVeri.yemek.forEach((oge, index) => {
    const li = document.createElement("li");
    li.className = "liste-oge";
    const sol = document.createElement("div");
    sol.className = "oge-sol";

    if (oge.saat) {
      const saatSpan = document.createElement("span");
      saatSpan.className = "saat-kutu";
      saatSpan.textContent = oge.saat;
      sol.appendChild(saatSpan);
    }

    const metinSpan = document.createElement("span");
    metinSpan.className = "oge-metin";
    metinSpan.textContent = oge.metin;
    sol.appendChild(metinSpan);

    const silBtn = document.createElement("button");
    silBtn.className = "sil-btn";
    silBtn.textContent = "×";
    silBtn.addEventListener("click", () => {
      gVeri.yemek.splice(index, 1);
      yerelKaydet();
      beslenmeSayfaCiz();
    });

    li.append(sol, silBtn);
    yemekListe.appendChild(li);
  });
}

function sporSayfaCiz() {
  const seciliTarihObj = anahtardanTarihe(seciliTarihAnahtar);
  const seciliGunIndeks = String(seciliTarihObj.getDay());
  const seciliGunAdi = GUNLER[seciliTarihObj.getDay()];
  const gVeri = gunVerisiGetir(seciliTarihAnahtar);

  document.getElementById("spor-bugun-altbaslik").textContent = tarihOkunurFormat(seciliTarihAnahtar);
  document.getElementById("spor-bugun-etiket").textContent = seciliGunAdi;

  const gununSporuListe = document.getElementById("gunun-sporu-liste");
  gununSporuListe.innerHTML = "";
  const gunProgrami = veri.haftalikSpor[seciliGunIndeks] || [];

  if (gunProgrami.length === 0) {
    gununSporuListe.innerHTML = `<li class="bos-bilgi">${seciliGunAdi} günü için tanımlı spor programı yok.</li>`;
  } else {
    gunProgrami.forEach(hareket => {
      const yapildi = Boolean(gVeri.sporTamamlanan[hareket]);
      const li = document.createElement("li");
      li.className = `liste-oge ${yapildi ? "tamam-kart" : ""}`;
      const sol = document.createElement("div");
      sol.className = `oge-sol ${yapildi ? "tamam" : ""}`;

      sol.appendChild(ozelKutucukOlustur(yapildi));

      const metinSpan = document.createElement("span");
      metinSpan.className = "oge-metin";
      metinSpan.textContent = hareket;
      sol.appendChild(metinSpan);

      sol.addEventListener("click", () => {
        gVeri.sporTamamlanan[hareket] = !yapildi;
        yerelKaydet();
        sporSayfaCiz();
      });

      li.appendChild(sol);
      gununSporuListe.appendChild(li);
    });
  }

  const izgara = document.getElementById("haftalik-spor-izgara");
  izgara.innerHTML = "";
  const bugunIndeks = String(new Date().getDay());

  HAFTA_SIRASI.forEach(gunNo => {
    const anahtar = String(gunNo);
    const kart = document.createElement("div");
    kart.className = `spor-gun-kart ${anahtar === bugunIndeks ? "bugun-vurgulu" : ""}`;

    const baslik = document.createElement("div");
    baslik.className = "spor-gun-baslik";
    const adSpan = document.createElement("span");
    adSpan.textContent = GUNLER[gunNo];
    baslik.appendChild(adSpan);

    if (anahtar === bugunIndeks) {
      const rozet = document.createElement("span");
      rozet.className = "sekme-rozet";
      rozet.textContent = "Bugün";
      baslik.appendChild(rozet);
    }

    const form = document.createElement("form");
    form.className = "satir-form";
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Hareket veya program ekle...";
    input.required = true;
    const btn = document.createElement("button");
    btn.type = "submit";
    btn.className = "ekle-ikon-btn";
    btn.textContent = "+";
    form.append(input, btn);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const metin = input.value.trim();
      if (!metin) return;
      if (!veri.haftalikSpor[anahtar]) veri.haftalikSpor[anahtar] = [];
      veri.haftalikSpor[anahtar].push(metin);
      yerelKaydet();
      tumEkraniCiz();
    });

    const ul = document.createElement("ul");
    ul.className = "ferah-liste";
    const program = veri.haftalikSpor[anahtar] || [];

    if (program.length === 0) {
      ul.innerHTML = `<li class="bos-bilgi">Dinlenme günü</li>`;
    } else {
      program.forEach((hareket, idx) => {
        const li = document.createElement("li");
        li.className = "liste-oge";
        const span = document.createElement("span");
        span.className = "oge-metin";
        span.textContent = hareket;
        const sil = document.createElement("button");
        sil.className = "sil-btn";
        sil.textContent = "×";
        sil.addEventListener("click", () => {
          veri.haftalikSpor[anahtar].splice(idx, 1);
          yerelKaydet();
          tumEkraniCiz();
        });
        li.append(span, sil);
        ul.appendChild(li);
      });
    }

    kart.append(baslik, form, ul);
    izgara.appendChild(kart);
  });
}

function tumEkraniCiz() {
  anaSayfaCiz();
  takvimSayfaCiz();
  beslenmeSayfaCiz();
  sporSayfaCiz();
}

function dosyaIndir(icerik, dosyaAdi, tur) {
  const blob = new Blob([icerik], { type: tur });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi;
  a.click();
  URL.revokeObjectURL(url);
}

function markdownRaporUret() {
  let md = `# Kişisel Ajanda Raporu\n\n`;
  const siraliTarihler = Object.keys(veri.gunler).sort().reverse();

  siraliTarihler.forEach(tarih => {
    const g = veri.gunler[tarih];
    const yapilanAliskanlik = veri.aliskanlikTanimlari
      .filter(a => g.aliskanliklar && g.aliskanliklar[a.id])
      .map(a => a.ad);

    if (g.plan.length === 0 && g.yemek.length === 0 && yapilanAliskanlik.length === 0) return;

    md += `## ${tarihOkunurFormat(tarih)}\n`;
    if (g.plan.length > 0) {
      md += `### Planlar\n`;
      g.plan.forEach(p => {
        md += `- [${p.tamam ? "x" : " "}] ${p.saat ? `**${p.saat}** ` : ""}${p.metin}\n`;
      });
    }
    if (g.yemek.length > 0) {
      md += `### Beslenme Günlüğü\n`;
      g.yemek.forEach(y => {
        md += `- ${y.saat ? `**${y.saat}** ` : ""}${y.metin}\n`;
      });
    }
    if (yapilanAliskanlik.length > 0) {
      md += `### Tamamlanan Alışkanlıklar\n- ${yapilanAliskanlik.join(", ")}\n`;
    }
    md += `\n---\n\n`;
  });
  return md;
}

const menuBtn = document.getElementById("btn-menu");
const acilirMenu = document.getElementById("acilir-menu");

menuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  acilirMenu.classList.toggle("gizli");
});

document.addEventListener("click", (e) => {
  if (!acilirMenu.contains(e.target) && e.target !== menuBtn) {
    acilirMenu.classList.add("gizli");
  }
});

document.querySelectorAll(".menu-oge[data-sekme]").forEach(btn => {
  btn.addEventListener("click", () => sekmeDegistir(btn.dataset.sekme));
});

document.getElementById("gun-geri").addEventListener("click", () => gunKaydir(-1));
document.getElementById("gun-ileri").addEventListener("click", () => gunKaydir(1));
document.getElementById("btn-bugun").addEventListener("click", buguneGit);

document.getElementById("yemek-gun-geri").addEventListener("click", () => gunKaydir(-1));
document.getElementById("yemek-gun-ileri").addEventListener("click", () => gunKaydir(1));
document.getElementById("yemek-btn-bugun").addEventListener("click", buguneGit);

document.getElementById("onceki-ay").addEventListener("click", () => {
  takvimAyTarih.setMonth(takvimAyTarih.getMonth() - 1);
  takvimSayfaCiz();
});

document.getElementById("sonraki-ay").addEventListener("click", () => {
  takvimAyTarih.setMonth(takvimAyTarih.getMonth() + 1);
  takvimSayfaCiz();
});

document.getElementById("btn-gune-git").addEventListener("click", () => {
  sekmeDegistir("ana-sayfa");
});

document.getElementById("plan-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const saat = document.getElementById("plan-saat").value;
  const metin = document.getElementById("plan-metin").value.trim();
  if (!metin) return;
  gunVerisiGetir(seciliTarihAnahtar).plan.push({ saat, metin, tamam: false });
  document.getElementById("plan-metin").value = "";
  yerelKaydet();
  tumEkraniCiz();
});

document.getElementById("aliskanlik-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const ad = document.getElementById("aliskanlik-metin").value.trim();
  if (!ad) return;
  veri.aliskanlikTanimlari.push({ id: "al_" + Date.now(), ad });
  document.getElementById("aliskanlik-metin").value = "";
  yerelKaydet();
  tumEkraniCiz();
});

document.getElementById("hatirlatici-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const saat = document.getElementById("hatirlatici-saat").value;
  const baslik = document.getElementById("hatirlatici-metin").value.trim();
  if (!baslik) return;
  veri.hatirlaticilar.push({ id: "hat_" + Date.now(), tarih: seciliTarihAnahtar, saat, baslik });
  document.getElementById("hatirlatici-saat").value = "";
  document.getElementById("hatirlatici-metin").value = "";
  yerelKaydet();
  tumEkraniCiz();
});

document.getElementById("dogum-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const isim = document.getElementById("dogum-metin").value.trim();
  if (!isim) return;
  veri.dogumGunleri.push({ id: "dg_" + Date.now(), ayGun: seciliTarihAnahtar.slice(5), isim });
  document.getElementById("dogum-metin").value = "";
  yerelKaydet();
  tumEkraniCiz();
});

document.getElementById("yemek-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const saat = document.getElementById("yemek-saat").value;
  const metin = document.getElementById("yemek-metin").value.trim();
  if (!metin) return;
  gunVerisiGetir(seciliTarihAnahtar).yemek.push({ saat, metin });
  document.getElementById("yemek-metin").value = "";
  yerelKaydet();
  beslenmeSayfaCiz();
});

document.getElementById("menu-json-indir").addEventListener("click", () => {
  acilirMenu.classList.add("gizli");
  dosyaIndir(JSON.stringify(veri, null, 2), `ajanda-yedek-${seciliTarihAnahtar}.json`, "application/json");
});

document.getElementById("menu-md-indir").addEventListener("click", () => {
  acilirMenu.classList.add("gizli");
  dosyaIndir(markdownRaporUret(), `ajanda-rapor-${seciliTarihAnahtar}.md`, "text/markdown");
});

document.getElementById("dosya-yukle").addEventListener("change", (e) => {
  const dosya = e.target.files[0];
  if (!dosya) return;
  const okuyucu = new FileReader();
  okuyucu.onload = (olay) => {
    try {
      const yuklenen = JSON.parse(olay.target.result);
      if (yuklenen && yuklenen.gunler) {
        veri = yuklenen;
        yerelKaydet();
        tumEkraniCiz();
      }
    } catch (err) {}
  };
  okuyucu.readAsText(dosya);
  acilirMenu.classList.add("gizli");
});

const ayarModal = document.getElementById("ayar-modal");
document.getElementById("menu-gh-ayar").addEventListener("click", () => {
  acilirMenu.classList.add("gizli");
  const ayar = ghAyarlariGetir();
  document.getElementById("gh-kullanici").value = ayar.kullanici;
  document.getElementById("gh-repo").value = ayar.repo;
  document.getElementById("gh-dosya").value = ayar.dosya;
  document.getElementById("gh-token").value = ayar.token;
  ayarModal.classList.remove("gizli");
});

document.getElementById("menu-gh-simdi").addEventListener("click", () => {
  acilirMenu.classList.add("gizli");
  githubVeriCek();
});

document.getElementById("btn-gh-kapat").addEventListener("click", () => {
  ayarModal.classList.add("gizli");
});

document.getElementById("btn-gh-kaydet").addEventListener("click", () => {
  localStorage.setItem("gh_kullanici", document.getElementById("gh-kullanici").value.trim());
  localStorage.setItem("gh_repo", document.getElementById("gh-repo").value.trim());
  localStorage.setItem("gh_dosya", document.getElementById("gh-dosya").value.trim() || "veri.json");
  localStorage.setItem("gh_token", document.getElementById("gh-token").value.trim());
  ayarModal.classList.add("gizli");
  githubVeriCek();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    githubVeriCek();
  }
});

yerelYukle();
tumEkraniCiz();
githubVeriCek();