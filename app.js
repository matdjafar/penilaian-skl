(function () {
  'use strict';

  /**
   * PENGATURAN PENTING UNTUK HOSTING GITHUB PAGES:
   * Ganti nilai di bawah ini dengan URL Web App (/exec) dari Google Apps Script Anda.
   */
  var GAS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbyaKNqSccGruamRMaOVOeXOLqtlQMmiRixmqTCJNkN78Y2NY0q1wax3_qRTMZBf8AMm/exec';

  var STATE = {
    token: null,
    user: null,
    konfigurasi: {},
    paket: null,
    tabAktif: '',
    tampilkanSemuaMuhasabah: false
  };

  var PREDIKAT_LIST = ['SB', 'BSH', 'MB', 'BB'];
  var LABEL_MUHASABAH = { SB: 'Selalu', BSH: 'Sering', MB: 'Kadang-kadang', BB: 'Belum' };

  var KATA_BIJAK = [
    { tag: 'Amanah Data', teks: '"Setiap angka dan predikat yang kita catat adalah kesaksian; tunaikan dengan jujur, adil, dan penuh tanggung jawab."' },
    { tag: 'Info SKL JSIT', teks: 'Tahukah Anda? SKL SIT Edisi 5 memetakan 6 Dimensi, 13 Elemen, 42 Sub-Elemen, dan 82 Butir Capaian per jenjang kelas.' },
    { tag: 'Adab & Ilmu', teks: '"Adab lebih didahulukan daripada ilmu. Menilai adab dengan teliti berarti membimbing generasi berkarakter mulia."' },
    { tag: 'Prinsip Muhasabah', teks: 'Penilaian diri (Muhasabah) siswa bersifat privat — melatih kejujuran kepada Allah tanpa takut sanksi nilai.' },
    { tag: 'Nasihat Pengamat', teks: '"Telitilah sebelum menyimpan. Konsistensi pengamatan harian jauh lebih bermakna daripada penilaian tergesa di akhir semester."' },
    { tag: 'Hikmah Istiqomah', teks: '"Amalan yang paling dicintai Allah adalah yang dilakukan secara kontinu (istiqomah), meskipun sedikit." (HR. Bukhari & Muslim)' },
    { tag: 'Integritas Guru', teks: 'Predikat SB, BSH, MB, dan BB bukan sekadar label — melainkan peta pendampingan agar setiap siswa bertumbuh optimal.' }
  ];

  function mulaiRotasiKataBijak() {
    var tagEl = document.getElementById('wisdomTag');
    var txtEl = document.getElementById('wisdomText');
    var stripEl = document.getElementById('wisdomStrip');
    if (!tagEl || !txtEl || !stripEl) return;
    var idx = 0;
    function tampilkan(i) {
      stripEl.style.opacity = '0.35';
      setTimeout(function () {
        tagEl.textContent = KATA_BIJAK[i].tag;
        txtEl.textContent = KATA_BIJAK[i].teks;
        stripEl.style.opacity = '1';
      }, 220);
    }
    tampilkan(0);
    setInterval(function () {
      idx = (idx + 1) % KATA_BIJAK.length;
      tampilkan(idx);
    }, 8000);
  }

  function simpanLokal(kunci, nilai) {
    try { localStorage.setItem(kunci, JSON.stringify(nilai)); } catch (e) { }
  }
  function bacaLokal(kunci, defaultVal) {
    try {
      var v = localStorage.getItem(kunci);
      return v ? JSON.parse(v) : defaultVal;
    } catch (e) { return defaultVal; }
  }

  /**
   * Komunikasi ke backend Google Apps Script.
   * Otomatis memakai fetch() JSON saat di-host di GitHub Pages / iframe,
   * atau google.script.run jika dibuka langsung dari Apps Script.
   */
  function callServer(namaFungsi) {
    var args = Array.prototype.slice.call(arguments, 1);

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      return new Promise(function (resolve, reject) {
        var runner = google.script.run
          .withSuccessHandler(resolve)
          .withFailureHandler(function (err) {
            reject(new Error(err && err.message ? err.message : String(err)));
          });
        runner[namaFungsi].apply(runner, args);
      });
    }

    if (!GAS_WEBAPP_URL || GAS_WEBAPP_URL.indexOf('http') !== 0) {
      return Promise.reject(new Error('URL Web App Apps Script belum diisi pada berkas app.js.'));
    }

    return fetch(GAS_WEBAPP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: namaFungsi, args: args })
    }).then(function (resp) {
      if (!resp.ok) throw new Error('Gagal menghubungi server (' + resp.status + ').');
      return resp.json();
    }).then(function (json) {
      if (!json || !json.ok) {
        throw new Error((json && json.error) ? json.error : 'Terjadi kesalahan pada server.');
      }
      return json.data;
    });
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'className') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'style') node.setAttribute('style', attrs[k]);
        else if (k.indexOf('on') === 0) node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        else node.setAttribute(k, attrs[k]);
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined) return;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return node;
  }

  function clearEl(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function showToast(pesan, isError) {
    var t = document.getElementById('toast');
    t.textContent = pesan;
    t.style.background = isError ? 'rgba(225, 29, 72, 0.95)' : 'rgba(15, 118, 110, 0.95)';
    t.style.color = '#ffffff';
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, 3500);
  }

  function buatIkonSvg(nama) {
    var paths = {
      bolt: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
      users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
      clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5v5l4 2',
      chart: 'M18 20V10M12 20V4M6 20v-6',
      book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
      heart: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
      shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'
    };
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', paths[nama] || paths.book);
    svg.appendChild(p);
    return svg;
  }

  function buatCincinProgresSvg(persen, ukuran, warna) {
    var sz = ukuran || 56;
    var r = (sz - 8) / 2;
    var kel = 2 * Math.PI * r;
    var off = kel - (Math.max(0, Math.min(100, persen)) / 100) * kel;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', String(sz));
    svg.setAttribute('height', String(sz));
    svg.setAttribute('viewBox', '0 0 ' + sz + ' ' + sz);

    var bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    bg.setAttribute('cx', String(sz / 2));
    bg.setAttribute('cy', String(sz / 2));
    bg.setAttribute('r', String(r));
    bg.setAttribute('fill', 'none');
    bg.setAttribute('stroke', 'rgba(15,118,110,0.14)');
    bg.setAttribute('stroke-width', '5');
    svg.appendChild(bg);

    var fg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    fg.setAttribute('cx', String(sz / 2));
    fg.setAttribute('cy', String(sz / 2));
    fg.setAttribute('r', String(r));
    fg.setAttribute('fill', 'none');
    fg.setAttribute('stroke', warna || '#1fb58f');
    fg.setAttribute('stroke-width', '5');
    fg.setAttribute('stroke-linecap', 'round');
    fg.setAttribute('stroke-dasharray', String(kel));
    fg.setAttribute('stroke-dashoffset', String(off));
    fg.setAttribute('transform', 'rotate(-90 ' + (sz / 2) + ' ' + (sz / 2) + ')');
    svg.appendChild(fg);

    var txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    txt.setAttribute('x', '50%');
    txt.setAttribute('y', '54%');
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('font-size', '12');
    txt.setAttribute('font-weight', '700');
    txt.setAttribute('fill', '#0e2625');
    txt.textContent = Math.round(persen) + '%';
    svg.appendChild(txt);
    return svg;
  }

  function buatRadarSvg(dimensiList) {
    var cx = 150, cy = 150, maxR = 100, n = 6;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 300 300');
    svg.setAttribute('style', 'width:100%;max-width:310px;display:block;margin:0 auto;');

    for (var lvl = 1; lvl <= 4; lvl++) {
      var r = (maxR / 4) * lvl;
      var pts = [];
      for (var i = 0; i < n; i++) {
        var ang = (Math.PI * 2 * i / n) - Math.PI / 2;
        pts.push((cx + r * Math.cos(ang)).toFixed(1) + ',' + (cy + r * Math.sin(ang)).toFixed(1));
      }
      var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', pts.join(' '));
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', 'rgba(15,118,110,0.18)');
      poly.setAttribute('stroke-width', '1');
      svg.appendChild(poly);
    }

    var dataPts = [];
    for (var j = 0; j < n; j++) {
      var ang2 = (Math.PI * 2 * j / n) - Math.PI / 2;
      var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(cx));
      line.setAttribute('y1', String(cy));
      line.setAttribute('x2', (cx + maxR * Math.cos(ang2)).toFixed(1));
      line.setAttribute('y2', (cy + maxR * Math.sin(ang2)).toFixed(1));
      line.setAttribute('stroke', 'rgba(15,118,110,0.14)');
      svg.appendChild(line);

      var dimObj = dimensiList.find(function (d) { return d.noDimensi === j + 1; });
      var skor = dimObj && dimObj.skor !== null ? Number(dimObj.skor) : 0;
      var rVal = (Math.min(4, Math.max(0, skor)) / 4) * maxR;
      dataPts.push((cx + rVal * Math.cos(ang2)).toFixed(1) + ',' + (cy + rVal * Math.sin(ang2)).toFixed(1));

      var lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', (cx + (maxR + 22) * Math.cos(ang2)).toFixed(1));
      lbl.setAttribute('y', (cy + (maxR + 22) * Math.sin(ang2)).toFixed(1));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '11');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', '#0e2625');
      lbl.textContent = 'Dim ' + (j + 1);
      svg.appendChild(lbl);
    }

    var area = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    area.setAttribute('points', dataPts.join(' '));
    area.setAttribute('fill', 'rgba(31, 181, 143, 0.28)');
    area.setAttribute('stroke', '#0f766e');
    area.setAttribute('stroke-width', '2.5');
    svg.appendChild(area);
    return svg;
  }

  document.getElementById('btnCloseModal').addEventListener('click', function () {
    document.getElementById('modalBackdrop').classList.remove('open');
  });
  document.getElementById('modalBackdrop').addEventListener('click', function (e) {
    if (e.target === this) this.classList.remove('open');
  });

  function bukaModalKktp(butir, tingkatDefault) {
    var tingkat = tingkatDefault || 'X';
    var kktp = (butir.kktp && (butir.kktp[tingkat] || butir.kktp.X || butir.kktp.XI || butir.kktp.XII)) || null;
    document.getElementById('modalTitle').textContent = butir.kode + ' — ' + butir.subElemen;
    var body = document.getElementById('modalBody');
    clearEl(body);

    body.appendChild(el('p', { style: 'margin:0 0 10px;font-size:0.88rem;color:var(--text-muted);', text: butir.capaianFase }));
    if (kktp) {
      body.appendChild(el('div', { className: 'scrim-box', style: 'margin-bottom:10px;' }, [
        el('strong', { text: 'Indikator Kelas ' + kktp.tingkat + ': ' }),
        el('span', { text: kktp.indikator || kktp.capaianKelas })
      ]));
      PREDIKAT_LIST.forEach(function (pr) {
        body.appendChild(el('div', { style: 'margin-bottom:8px;padding:10px;border-radius:14px;border:1px solid var(--glass-line);background:rgba(255,255,255,0.6);' }, [
          el('span', { className: 'chip chip-' + pr, text: pr }),
          el('p', { style: 'margin:6px 0 0;font-size:0.85rem;', text: kktp[pr] || '-' })
        ]));
      });
    } else {
      body.appendChild(el('p', { text: 'Detail KKTP untuk tingkat ini belum diimpor.' }));
    }
    document.getElementById('modalBackdrop').classList.add('open');
  }

  function updateHeader() {
    var cfg = STATE.konfigurasi || {};
    document.getElementById('hdrSekolah').textContent = (cfg.nama_sekolah || 'RAPORT SKL DIGITAL').toUpperCase();
    document.getElementById('hdrPeriode').textContent = 'Tahun Ajaran ' + (cfg.tahun_ajaran || '2026/2027') + ' • Semester ' + (cfg.semester || 'Ganjil');
    document.getElementById('statPekan').textContent = cfg.pekan_aktif || '1';

    var st = document.getElementById('hdrStatusPeriode');
    var dot = document.getElementById('dotStatus');
    var buka = cfg.status_periode !== 'TUTUP';
    st.textContent = buka ? 'Sheets Terhubung • Terbuka' : 'Periode Ditutup';
    dot.className = buka ? 'dot-online' : 'dot-closed';

    var selPeran = document.getElementById('selectPeran');
    var btnKeluar = document.getElementById('btnKeluar');
    var topNav = document.getElementById('topNavLinks');
    if (STATE.user) {
      btnKeluar.classList.remove('hidden');
      topNav.classList.remove('hidden');
      if (STATE.user.peranList && STATE.user.peranList.length > 1) {
        clearEl(selPeran);
        STATE.user.peranList.forEach(function (p) {
          var opt = el('option', { value: p, text: 'Peran: ' + p });
          if (p === STATE.user.peranAktif) opt.selected = true;
          selPeran.appendChild(opt);
        });
        selPeran.classList.remove('hidden');
      } else {
        selPeran.classList.add('hidden');
      }
    } else {
      selPeran.classList.add('hidden');
      btnKeluar.classList.add('hidden');
      topNav.classList.add('hidden');
    }
  }

  document.getElementById('selectPeran').addEventListener('change', function () {
    callServer('apiGantiPeran', STATE.token, this.value).then(function (userBaru) {
      STATE.user = userBaru;
      muatPaketKerja();
    }).catch(function (e) { showToast(e.message, true); });
  });

  document.getElementById('btnKeluar').addEventListener('click', function () {
    callServer('apiLogout', STATE.token).finally(function () {
      STATE.token = null;
      STATE.user = null;
      STATE.paket = null;
      simpanLokal('skl_token', '');
      document.getElementById('viewApp').classList.add('hidden');
      document.getElementById('bottomDock').classList.add('hidden');
      document.getElementById('viewLogin').classList.remove('hidden');
      updateHeader();
    });
  });

  document.getElementById('formLogin').addEventListener('submit', function (e) {
    e.preventDefault();
    var uname = document.getElementById('inpUsername').value.trim();
    var pin = document.getElementById('inpPin').value.trim();
    var errEl = document.getElementById('loginError');
    errEl.classList.add('hidden');
    var btn = document.getElementById('btnSubmitLogin');
    btn.disabled = true;
    btn.textContent = 'Memeriksa...';

    callServer('apiLogin', uname, pin).then(function (res) {
      STATE.token = res.token;
      STATE.user = res.user;
      STATE.konfigurasi = res.konfigurasi || STATE.konfigurasi;
      simpanLokal('skl_token', res.token);
      document.getElementById('inpPin').value = '';
      document.getElementById('viewLogin').classList.add('hidden');
      muatPaketKerja();
    }).catch(function (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }).finally(function () {
      btn.disabled = false;
      btn.textContent = 'Masuk';
    });
  });

  function muatPaketKerja(mapelDipilih) {
    document.getElementById('viewLoading').classList.remove('hidden');
    document.getElementById('viewApp').classList.add('hidden');
    callServer('apiAmbilPaketKerja', STATE.token, mapelDipilih || '').then(function (paket) {
      STATE.paket = paket;
      STATE.user = paket.user || STATE.user;
      STATE.konfigurasi = paket.konfigurasi || STATE.konfigurasi;
      updateHeader();
      document.getElementById('viewLoading').classList.add('hidden');
      document.getElementById('viewApp').classList.remove('hidden');
      document.getElementById('bottomDock').classList.remove('hidden');
      renderSambutan();
      bangunNavigasiPeran();
    }).catch(function (err) {
      document.getElementById('viewLoading').classList.add('hidden');
      document.getElementById('viewLogin').classList.remove('hidden');
      showToast(err.message, true);
    });
  }

  function renderSambutan() {
    var u = STATE.user;
    var pkt = STATE.paket;
    document.getElementById('txtNamaUser').textContent = u.nama;
    document.getElementById('txtSubSambutan').textContent = 'Peran aktif: ' + u.peranAktif +
      (u.kelas ? ' • Kelas ' + u.kelas : '') +
      ' • Cakupan: ' + pkt.siswa.length + ' siswa, ' + pkt.butir.length + ' butir SKL.';

    document.getElementById('statButirLabel').textContent = 'Butir Cakupan';
    document.getElementById('statButir').textContent = String(pkt.butir.length);
    document.getElementById('statSiswaLabel').textContent = 'Siswa Cakupan';
    document.getElementById('statSiswa').textContent = String(pkt.siswa.length);

    var statBox = document.getElementById('statSambutan');
    clearEl(statBox);
    if (u.peranAktif !== 'ADMIN') {
      var listProg = pkt.progresRingkas || [];
      var sumTerisi = 0, sumTarget = 0;
      listProg.forEach(function (pr) { sumTerisi += pr.terisi; sumTarget += pr.target; });
      var pct = sumTarget > 0 ? Math.min(100, Math.round((sumTerisi / sumTarget) * 100)) : 0;
      statBox.appendChild(buatCincinProgresSvg(pct, 58, '#0ea5e9'));
    }
  }

  function buatProgressBarEl(label, terisi, target, persen, extraText) {
    var pct = Math.min(100, Math.max(0, Number(persen || 0)));
    return el('div', { className: 'prog-item' }, [
      el('div', { className: 'prog-head' }, [
        el('strong', { text: label }),
        el('span', { style: 'font-weight:700;color:var(--accent-blue);', text: pct + '% (' + terisi + '/' + target + ')' })
      ]),
      el('div', { className: 'prog-track' }, el('div', { className: 'prog-fill', style: 'width:' + pct + '%;' })),
      extraText ? el('div', { style: 'font-size:0.76rem;color:var(--text-muted);margin-top:5px;', text: extraText }) : null
    ]);
  }

  function renderKartuProgresPengguna(box) {
    var pkt = STATE.paket;
    var list = (pkt && pkt.progresRingkas) || [];
    if (!list.length) return;

    var card = el('div', { className: 'glass card' }, [
      el('h3', { style: 'margin:0 0 10px;font-size:1rem;', text: 'Progres Pengisian & Status Indikator' })
    ]);

    list.forEach(function (pr) {
      var sudah = pr.detailButir.filter(function (d) { return d.selesai; });
      var sebagian = pr.detailButir.filter(function (d) { return !d.selesai && d.terisi > 0; });
      var belum = pr.detailButir.filter(function (d) { return d.terisi === 0; });

      var infoText = 'Indikator selesai: ' + sudah.length + '/' + pr.detailButir.length +
        (sebagian.length ? ' • Sebagian: ' + sebagian.length : '') +
        ' • Belum diisi: ' + belum.length;
      var itemWrap = buatProgressBarEl(pr.label, pr.terisi, pr.target, pr.persen, infoText);

      var detailWrap = el('div', { className: 'ind-list hidden' });
      pr.detailButir.forEach(function (d) {
        var badgeCls = d.selesai ? 'chip-SB' : (d.terisi > 0 ? 'chip-MB' : 'chip-NONE');
        var badgeTxt = d.selesai ? 'Sudah (' + d.terisi + '/' + d.total + ')' : (d.terisi > 0 ? 'Sebagian (' + d.terisi + '/' + d.total + ')' : 'Belum (0/' + d.total + ')');
        detailWrap.appendChild(el('div', { className: 'ind-row' }, [
          el('span', { text: d.kode + ' — ' + d.subElemen }),
          el('span', { className: 'chip ' + badgeCls, text: badgeTxt })
        ]));
      });

      var btnToggle = el('button', {
        type: 'button',
        className: 'btn btn-sm',
        style: 'margin-top:8px;',
        text: 'Lihat Rincian Indikator (' + pr.detailButir.length + ')',
        onClick: function () {
          var hidden = detailWrap.classList.contains('hidden');
          detailWrap.classList.toggle('hidden');
          btnToggle.textContent = hidden ? 'Sembunyikan Rincian' : 'Lihat Rincian Indikator (' + pr.detailButir.length + ')';
        }
      });

      itemWrap.appendChild(btnToggle);
      itemWrap.appendChild(detailWrap);
      card.appendChild(itemWrap);
    });

    box.appendChild(card);
  }

  function daftarTabUntukPeran(peran) {
    if (peran === 'MUSYRIF') return [
      { id: 'harian', label: 'Harian Cepat', icon: 'bolt' },
      { id: 'persiswa', label: 'Per Siswa', icon: 'users' },
      { id: 'riwayat', label: 'Riwayat', icon: 'clock' }
    ];
    if (peran === 'BPI') return [
      { id: 'bpi', label: 'Pertemuan BPI', icon: 'users' },
      { id: 'persiswa', label: 'Per Siswa', icon: 'book' },
      { id: 'riwayat', label: 'Riwayat', icon: 'clock' }
    ];
    if (peran === 'WALI_KELAS') return [
      { id: 'wk_dash', label: 'Dashboard', icon: 'chart' },
      { id: 'persiswa', label: 'Input WK', icon: 'book' },
      { id: 'raport', label: 'Raport', icon: 'shield' }
    ];
    if (peran === 'GURU_MAPEL') return [
      { id: 'mapel', label: 'Input Mapel', icon: 'book' },
      { id: 'riwayat', label: 'Riwayat', icon: 'clock' }
    ];
    if (peran === 'SISWA') return [
      { id: 'muhasabah', label: 'Muhasabah', icon: 'heart' },
      { id: 'riwayat_muh', label: 'Riwayat', icon: 'clock' },
      { id: 'raport', label: 'Raport Saya', icon: 'chart' }
    ];
    return [
      { id: 'adm_progres', label: 'Progres Semua', icon: 'chart' },
      { id: 'adm_periode', label: 'Periode & Rekap', icon: 'clock' },
      { id: 'adm_impor', label: 'Impor & Uji', icon: 'bolt' },
      { id: 'adm_user', label: 'Pengguna & PIN', icon: 'users' },
      { id: 'adm_diag', label: 'Diagnostik', icon: 'shield' },
      { id: 'raport', label: 'Raport Siswa', icon: 'book' }
    ];
  }

  function bangunNavigasiPeran() {
    var tabs = daftarTabUntukPeran(STATE.user.peranAktif);
    if (!tabs.some(function (t) { return t.id === STATE.tabAktif; })) {
      STATE.tabAktif = tabs[0].id;
    }
    var topNav = document.getElementById('topNavLinks');
    var dock = document.getElementById('bottomDock');
    clearEl(topNav);
    clearEl(dock);

    tabs.forEach(function (t) {
      topNav.appendChild(el('button', {
        type: 'button',
        className: 'nav-pill-btn' + (t.id === STATE.tabAktif ? ' active' : ''),
        onClick: function () { STATE.tabAktif = t.id; bangunNavigasiPeran(); }
      }, [buatIkonSvg(t.icon), el('span', { text: t.label })]));

      dock.appendChild(el('button', {
        type: 'button',
        className: 'dock-btn' + (t.id === STATE.tabAktif ? ' active' : ''),
        onClick: function () { STATE.tabAktif = t.id; bangunNavigasiPeran(); }
      }, [buatIkonSvg(t.icon), el('span', { text: t.label })]));
    });
    renderTabAktif();
  }

  function renderTabAktif() {
    var box = document.getElementById('tabContainer');
    clearEl(box);
    var tab = STATE.tabAktif;
    if (tab === 'harian' || tab === 'bpi' || tab === 'persiswa' || tab === 'mapel' || tab === 'muhasabah') {
      renderKartuProgresPengguna(box);
    }
    if (tab === 'harian' || tab === 'bpi') renderTabHarianAtauBpi(box, tab === 'bpi');
    else if (tab === 'persiswa') renderTabPerSiswa(box);
    else if (tab === 'mapel') renderTabGuruMapel(box);
    else if (tab === 'riwayat') renderTabRiwayatPengamat(box);
    else if (tab === 'wk_dash') renderTabDashboardWK(box);
    else if (tab === 'muhasabah') renderTabMuhasabah(box);
    else if (tab === 'riwayat_muh') renderTabRiwayatMuhasabah(box);
    else if (tab === 'raport') renderTabRaport(box);
    else if (tab.indexOf('adm_') === 0) renderTabAdmin(box, tab);
  }

  function buatGrupTombolPredikat(nilaiTerpilih, onPilih, labelMap) {
    var wrap = el('div', { className: 'pred-grid' });
    PREDIKAT_LIST.forEach(function (pr) {
      var btn = el('button', {
        type: 'button',
        className: 'pred-btn' + (nilaiTerpilih === pr ? ' sel-' + pr : ''),
        text: labelMap ? labelMap[pr] : pr,
        onClick: function () {
          Array.prototype.forEach.call(wrap.children, function (c, idx) {
            c.className = 'pred-btn' + (PREDIKAT_LIST[idx] === pr ? ' sel-' + pr : '');
          });
          onPilih(pr);
        }
      });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function renderTabHarianAtauBpi(box, isBpi) {
    var pkt = STATE.paket;
    if (!pkt.butir.length || !pkt.siswa.length) {
      box.appendChild(el('div', { className: 'glass card', text: 'Belum ada siswa atau butir dalam cakupan Anda.' }));
      return;
    }
    var kartuKontrol = el('div', { className: 'glass card' });
    var selButir = el('select', { className: 'input' });
    pkt.butir.forEach(function (b) {
      selButir.appendChild(el('option', { value: b.kode, text: b.kode + ' — ' + b.subElemen + ' (' + b.peranDiPeta + ')' }));
    });
    var inpTgl = el('input', { type: 'date', className: 'input', value: pkt.tanggalHariIni });
    var daftarDraft = {}, daftarCatatan = {};

    var btnInfo = el('button', {
      type: 'button', className: 'btn btn-sm', text: 'Info KKTP (i)',
      onClick: function () {
        var bObj = pkt.butir.find(function (x) { return x.kode === selButir.value; });
        if (bObj) bukaModalKktp(bObj, pkt.siswa[0] ? pkt.siswa[0].tingkat : 'X');
      }
    });

    var listSiswaBox = el('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:12px;' });
    function renderDaftarSiswa() {
      clearEl(listSiswaBox);
      var kode = selButir.value;
      pkt.siswa.forEach(function (s) {
        var key = s.nis + '|' + kode;
        var logAda = pkt.statusInput && pkt.statusInput.hariIni && pkt.statusInput.hariIni[key];
        var nilai = daftarDraft[s.nis] || (logAda ? logAda.predikat : '');
        var cat = daftarCatatan[s.nis] !== undefined ? daftarCatatan[s.nis] : (logAda ? logAda.catatan : '');
        if (nilai) daftarDraft[s.nis] = nilai;

        listSiswaBox.appendChild(el('div', { className: 'glass card' }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;' }, [
            el('div', {}, [
              el('strong', { text: s.nama }),
              el('div', { style: 'font-size:0.78rem;color:var(--text-muted);', text: 'Kelas ' + s.kelas + (s.kelompokBpi ? ' • ' + s.kelompokBpi : '') })
            ]),
            logAda ? el('span', { className: 'chip chip-' + logAda.predikat, text: 'Sudah dinilai hari ini' }) : null
          ]),
          buatGrupTombolPredikat(nilai, function (pr) { daftarDraft[s.nis] = pr; }),
          el('input', {
            type: 'text', className: 'input', style: 'margin-top:8px;min-height:38px;font-size:0.84rem;',
            placeholder: isBpi ? 'Catatan pembinaan BPI (opsional)...' : 'Catatan singkat (opsional)...',
            value: cat || '',
            onInput: function (e) { daftarCatatan[s.nis] = e.target.value; }
          })
        ]));
      });
    }

    var btnSemuaSB = el('button', {
      type: 'button', className: 'btn btn-sm', text: 'Semua SB',
      onClick: function () {
        pkt.siswa.forEach(function (s) { daftarDraft[s.nis] = 'SB'; });
        renderDaftarSiswa();
        showToast('Semua siswa ditandai SB. Ubah pengecualian lalu Simpan.');
      }
    });

    var btnSimpan = el('button', {
      type: 'button', className: 'btn btn-primary', text: 'Simpan Sekaligus',
      onClick: function () {
        var kode = selButir.value;
        var items = [];
        pkt.siswa.forEach(function (s) {
          if (daftarDraft[s.nis]) items.push({ nis: s.nis, kode: kode, predikat: daftarDraft[s.nis], catatan: daftarCatatan[s.nis] || '' });
        });
        if (!items.length) { showToast('Pilih minimal satu predikat.', true); return; }
        btnSimpan.disabled = true;
        callServer('apiSimpanPenilaian', STATE.token, { tanggalAmatan: inpTgl.value, items: items })
          .then(function (r) { showToast('Tersimpan! Baru: ' + r.baru + ', Diperbarui: ' + r.diperbarui); muatPaketKerja(); })
          .catch(function (e) { showToast(e.message, true); })
          .finally(function () { btnSimpan.disabled = false; });
      }
    });

    selButir.addEventListener('change', function () { daftarDraft = {}; daftarCatatan = {}; renderDaftarSiswa(); });
    kartuKontrol.appendChild(el('h3', { style: 'margin:0 0 10px;', text: isBpi ? 'Input Pertemuan Kelompok BPI' : 'Mode Harian Cepat Musyrif' }));
    kartuKontrol.appendChild(el('div', { className: 'grid-2' }, [
      el('div', { className: 'field' }, [el('label', { text: 'Pilih Butir Capaian' }), selButir]),
      el('div', { className: 'field' }, [el('label', { text: 'Tanggal Pengamatan' }), inpTgl])
    ]));
    kartuKontrol.appendChild(el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;' }, [btnSemuaSB, btnInfo, btnSimpan]));
    box.appendChild(kartuKontrol);
    box.appendChild(listSiswaBox);
    renderDaftarSiswa();
  }

  function renderTabPerSiswa(box) {
    var pkt = STATE.paket;
    if (!pkt.siswa.length || !pkt.butir.length) {
      box.appendChild(el('div', { className: 'glass card', text: 'Data siswa atau butir kosong.' }));
      return;
    }
    var selSiswa = el('select', { className: 'input' });
    pkt.siswa.forEach(function (s) { selSiswa.appendChild(el('option', { value: s.nis, text: s.nama + ' (' + s.kelas + ')' })); });
    var draf = {}, drafCat = {};

    var btnSimpan = el('button', {
      type: 'button', className: 'btn btn-primary', text: 'Simpan Penilaian Siswa',
      onClick: function () {
        var nis = selSiswa.value;
        var items = Object.keys(draf).map(function (kd) { return { nis: nis, kode: kd, predikat: draf[kd], catatan: drafCat[kd] || '' }; });
        if (!items.length) { showToast('Belum ada butir yang dinilai.', true); return; }
        btnSimpan.disabled = true;
        callServer('apiSimpanPenilaian', STATE.token, { tanggalAmatan: pkt.tanggalHariIni, items: items })
          .then(function (r) { showToast('Berhasil disimpan (' + (r.baru + r.diperbarui) + ' butir).'); muatPaketKerja(); })
          .catch(function (e) { showToast(e.message, true); })
          .finally(function () { btnSimpan.disabled = false; });
      }
    });

    var boxButir = el('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:12px;' });
    function renderButir() {
      clearEl(boxButir);
      var siswaObj = pkt.siswa.find(function (s) { return s.nis === selSiswa.value; });
      pkt.butir.forEach(function (b) {
        boxButir.appendChild(el('div', { className: 'glass card' }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;' }, [
            el('div', {}, [
              el('strong', { text: b.kode + ' • ' + b.subElemen }),
              el('div', { style: 'font-size:0.82rem;color:var(--text-muted);', text: b.capaianFase })
            ]),
            el('button', { type: 'button', className: 'btn btn-sm', text: 'KKTP', onClick: function () { bukaModalKktp(b, siswaObj ? siswaObj.tingkat : 'X'); } })
          ]),
          buatGrupTombolPredikat(draf[b.kode] || '', function (pr) { draf[b.kode] = pr; }),
          el('input', { type: 'text', className: 'input', style: 'margin-top:8px;min-height:38px;', placeholder: 'Catatan opsional...', onInput: function (e) { drafCat[b.kode] = e.target.value; } })
        ]));
      });
    }

    selSiswa.addEventListener('change', function () { draf = {}; drafCat = {}; renderButir(); });
    box.appendChild(el('div', { className: 'glass card' }, [el('div', { className: 'field' }, [el('label', { text: 'Pilih Siswa' }), selSiswa]), btnSimpan]));
    box.appendChild(boxButir);
    renderButir();
  }

  function renderTabGuruMapel(box) {
    var pkt = STATE.paket;
    var selMapel = el('select', { className: 'input' });
    (pkt.pengampuSaya || []).forEach(function (p) {
      var opt = el('option', { value: p.mapel, text: p.mapel + ' (Kelas: ' + p.kelas + ')' });
      if (p.mapel === pkt.mapelAktif) opt.selected = true;
      selMapel.appendChild(opt);
    });
    selMapel.addEventListener('change', function () { muatPaketKerja(selMapel.value); });

    box.appendChild(el('div', { className: 'glass card' }, [
      el('h3', { style: 'margin:0 0 8px;', text: 'Input Penilaian Guru Mata Pelajaran' }),
      el('div', { className: 'field' }, [el('label', { text: 'Mata Pelajaran Aktif' }), selMapel])
    ]));

    if (!pkt.butir.length) {
      box.appendChild(el('div', { className: 'glass card', text: 'Tidak ada butir SKL yang terhubung dengan mapel ini.' }));
      return;
    }

    var selButir = el('select', { className: 'input' });
    pkt.butir.forEach(function (b) { selButir.appendChild(el('option', { value: b.kode, text: b.kode + ' — ' + b.subElemen })); });
    var selKelas = el('select', { className: 'input' });
    selKelas.appendChild(el('option', { value: '', text: 'Semua Kelas Diampu' }));
    var kelasUnik = [];
    pkt.siswa.forEach(function (s) { if (kelasUnik.indexOf(s.kelas) === -1) kelasUnik.push(s.kelas); });
    kelasUnik.forEach(function (k) { selKelas.appendChild(el('option', { value: k, text: 'Kelas ' + k })); });

    var draf = {};
    var listBox = el('div', { style: 'display:flex;flex-direction:column;gap:10px;' });
    function renderSiswaMapel() {
      clearEl(listBox);
      var kFilter = selKelas.value;
      pkt.siswa.filter(function (s) { return !kFilter || s.kelas === kFilter; }).forEach(function (s) {
        listBox.appendChild(el('div', { className: 'glass card' }, [
          el('div', { style: 'margin-bottom:8px;' }, [
            el('strong', { text: s.nama }),
            el('span', { style: 'font-size:0.8rem;color:var(--text-muted);margin-left:8px;', text: 'Kelas ' + s.kelas })
          ]),
          buatGrupTombolPredikat(draf[s.nis] || '', function (pr) { draf[s.nis] = pr; })
        ]));
      });
    }

    var btnSimpan = el('button', {
      type: 'button', className: 'btn btn-primary', text: 'Simpan Nilai Mapel',
      onClick: function () {
        var kode = selButir.value;
        var items = Object.keys(draf).map(function (nis) { return { nis: nis, kode: kode, predikat: draf[nis], catatan: '' }; });
        if (!items.length) { showToast('Pilih minimal satu predikat.', true); return; }
        btnSimpan.disabled = true;
        callServer('apiSimpanPenilaian', STATE.token, { mapel: selMapel.value, tanggalAmatan: pkt.tanggalHariIni, items: items })
          .then(function (r) { showToast('Tersimpan: ' + (r.baru + r.diperbarui) + ' data.'); muatPaketKerja(selMapel.value); })
          .catch(function (e) { showToast(e.message, true); })
          .finally(function () { btnSimpan.disabled = false; });
      }
    });

    selKelas.addEventListener('change', renderSiswaMapel);
    selButir.addEventListener('change', function () { draf = {}; renderSiswaMapel(); });

    box.appendChild(el('div', { className: 'glass card' }, [
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Butir Capaian' }), selButir]),
        el('div', { className: 'field' }, [el('label', { text: 'Filter Kelas' }), selKelas])
      ]),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
        el('button', {
          type: 'button', className: 'btn btn-sm', text: 'Info KKTP',
          onClick: function () {
            var b = pkt.butir.find(function (x) { return x.kode === selButir.value; });
            if (b) bukaModalKktp(b, pkt.siswa[0] ? pkt.siswa[0].tingkat : 'X');
          }
        }),
        btnSimpan
      ])
    ]));
    box.appendChild(listBox);
    renderSiswaMapel();
  }

  function renderTabRiwayatPengamat(box) {
    var riwayat = (STATE.paket.statusInput && STATE.paket.statusInput.riwayat) || [];
    var card = el('div', { className: 'glass card' }, [el('h3', { style: 'margin:0 0 10px;', text: 'Riwayat Input Terbaru' })]);
    if (!riwayat.length) {
      card.appendChild(el('p', { text: 'Belum ada riwayat input pada semester ini.' }));
      box.appendChild(card);
      return;
    }
    var tbody = el('tbody');
    riwayat.forEach(function (r) {
      tbody.appendChild(el('tr', {}, [
        el('td', { text: r.tanggal }), el('td', { text: r.nis }), el('td', { text: r.kode }),
        el('td', {}, el('span', { className: 'chip chip-' + r.predikat, text: r.predikat })),
        el('td', { text: r.catatan || '-' })
      ]));
    });
    card.appendChild(el('div', { className: 'table-wrap' }, el('table', {}, [
      el('thead', {}, el('tr', {}, [el('th', { text: 'Tanggal' }), el('th', { text: 'NIS' }), el('th', { text: 'Kode' }), el('th', { text: 'Predikat' }), el('th', { text: 'Catatan' })])),
      tbody
    ])));
    box.appendChild(card);
  }

  function renderTabDashboardWK(box) {
    box.appendChild(el('div', { className: 'glass card', text: 'Memuat dashboard kelas...' }));
    callServer('apiAmbilDashboardWaliKelas', STATE.token).then(function (data) {
      clearEl(box);
      var ringGrid = el('div', { className: 'grid-3' });
      data.progresPelaksana.forEach(function (p) {
        ringGrid.appendChild(el('div', { className: 'glass card', style: 'text-align:center;padding:12px;' }, [
          buatCincinProgresSvg(p.persen, 56, '#1fb58f'),
          el('div', { style: 'font-weight:700;margin-top:6px;', text: p.peran }),
          el('div', { style: 'font-size:0.78rem;color:var(--text-muted);', text: p.terisi + ' / ' + p.total + ' siswa' })
        ]));
      });
      box.appendChild(el('div', { className: 'glass card' }, [el('h3', { style: 'margin:0 0 10px;', text: 'Kemajuan Pengisian per Pelaksana' }), ringGrid]));

      var tbody = el('tbody');
      data.petaPanas.forEach(function (row) {
        var progPct = row.persen !== undefined ? row.persen : (row.totalButir > 0 ? Math.round((row.totalTerisi / row.totalButir) * 100) : 0);
        var progCell = el('td', { style: 'min-width:130px;' }, [
          el('div', { style: 'font-size:0.75rem;font-weight:700;margin-bottom:3px;', text: progPct + '% (' + row.totalTerisi + '/' + row.totalButir + ')' }),
          el('div', { className: 'prog-track', style: 'height:7px;' }, el('div', { className: 'prog-fill', style: 'width:' + progPct + '%;' }))
        ]);
        var tds = [el('td', { text: row.nama }), progCell];
        for (var d = 1; d <= 6; d++) {
          var dm = row.dimensi[d];
          var pred = dm ? dm.predikat : 'Belum ada data';
          var cls = PREDIKAT_LIST.indexOf(pred) !== -1 ? 'chip-' + pred : 'chip-NONE';
          tds.push(el('td', {}, el('span', { className: 'chip ' + cls, text: pred === 'Belum ada data' ? '-' : pred })));
        }
        tbody.appendChild(el('tr', {}, tds));
      });
      box.appendChild(el('div', { className: 'glass card' }, [
        el('h3', { style: 'margin:0 0 10px;', text: 'Peta Panas Siswa x 6 Dimensi' }),
        el('div', { className: 'table-wrap' }, el('table', {}, [
          el('thead', {}, el('tr', {}, [
            el('th', { text: 'Nama Siswa' }), el('th', { text: 'Terisi' }),
            el('th', { text: 'D1' }), el('th', { text: 'D2' }), el('th', { text: 'D3' }),
            el('th', { text: 'D4' }), el('th', { text: 'D5' }), el('th', { text: 'D6' })
          ])),
          tbody
        ]))
      ]));

      var selisihCard = el('div', { className: 'glass card' }, [el('h3', { style: 'margin:0 0 8px;', text: 'Bahan Percakapan Pendampingan (Selisih >= 2 Tingkat Sub Elemen)' })]);
      if (!data.selisihSubElemen.length) {
        selisihCard.appendChild(el('p', { style: 'color:var(--text-muted);margin:0;', text: 'Belum ada selisih signifikan terdeteksi.' }));
      } else {
        data.selisihSubElemen.forEach(function (s) {
          selisihCard.appendChild(el('div', { className: 'scrim-box', style: 'margin-bottom:6px;' }, [
            el('strong', { text: 'NIS ' + s.nis + ' • ' + s.subElemen }),
            el('div', { style: 'font-size:0.82rem;color:var(--text-muted);', text: 'Rata Pengamat: ' + (s.skorPengamat || '-') + ' | Rata Muhasabah: ' + (s.skorMuhasabah || '-') })
          ]));
        });
      }
      box.appendChild(selisihCard);
    }).catch(function (e) {
      clearEl(box);
      box.appendChild(el('div', { className: 'glass card', text: 'Gagal memuat dashboard: ' + e.message }));
    });
  }

  function renderTabMuhasabah(box) {
    box.appendChild(el('div', { className: 'glass card', text: 'Memuat instrumen muhasabah...' }));
    callServer('apiAmbilMuhasabah', STATE.token).then(function (data) {
      clearEl(box);
      box.appendChild(el('div', { className: 'glass glass-hero card' }, [
        el('h3', { style: 'margin:0 0 6px;', text: 'Muhasabah Pribadi (Pekan ke-' + data.pekanAktif + ')' }),
        el('p', {
          style: 'margin:0;font-size:0.88rem;color:var(--text-muted);',
          text: 'Jawablah dengan jujur di hadapan Allah Subhanahu wa Ta\'ala. Penilaian diri ini bersifat privat, tidak memengaruhi nilai mata pelajaran maupun sanksi, dan hanya menjadi cermin pertumbuhan dirimu.'
        }),
        el('button', {
          type: 'button', className: 'btn btn-sm', style: 'margin-top:10px;',
          text: STATE.tampilkanSemuaMuhasabah ? 'Tampilkan Fokus Pekan Ini (6 Butir)' : 'Tampilkan Semua (' + data.semuaPernyataan.length + ' Pernyataan)',
          onClick: function () { STATE.tampilkanSemuaMuhasabah = !STATE.tampilkanSemuaMuhasabah; renderTabMuhasabah(box); }
        })
      ]));

      var daftar = STATE.tampilkanSemuaMuhasabah ? data.semuaPernyataan : data.pekanIni;
      var draf = {}, drafCat = {};

      daftar.forEach(function (item) {
        var prev = data.terakhirPerKode && data.terakhirPerKode[item.kode];
        if (prev && !draf[item.kode]) draf[item.kode] = prev.predikat;

        box.appendChild(el('div', { className: 'glass card' }, [
          el('div', { style: 'font-size:0.78rem;color:var(--accent);font-weight:700;', text: item.kode + ' • Peran: ' + item.peranSiswa }),
          el('p', { style: 'margin:6px 0 10px;font-weight:600;', text: item.pernyataan }),
          buatGrupTombolPredikat(draf[item.kode] || '', function (pr) { draf[item.kode] = pr; }, LABEL_MUHASABAH),
          el('input', { type: 'text', className: 'input', style: 'margin-top:8px;min-height:38px;', placeholder: 'Refleksi singkat pribadi (opsional)...', onInput: function (e) { drafCat[item.kode] = e.target.value; } })
        ]));
      });

      var btnSimpan = el('button', {
        type: 'button', className: 'btn btn-primary', text: 'Simpan Muhasabah Saya',
        onClick: function () {
          var items = Object.keys(draf).map(function (kd) { return { kode: kd, predikat: draf[kd], catatan: drafCat[kd] || '' }; });
          if (!items.length) { showToast('Pilih minimal satu jawaban muhasabah.', true); return; }
          btnSimpan.disabled = true;
          callServer('apiSimpanMuhasabah', STATE.token, items)
            .then(function (r) { showToast('Muhasabah tersimpan (' + r.tersimpan + ' butir). Barakallahu fiikum.'); })
            .catch(function (e) { showToast(e.message, true); })
            .finally(function () { btnSimpan.disabled = false; });
        }
      });
      box.appendChild(btnSimpan);
    }).catch(function (e) {
      clearEl(box);
      box.appendChild(el('div', { className: 'glass card', text: e.message }));
    });
  }

  function renderTabRiwayatMuhasabah(box) {
    box.appendChild(el('div', { className: 'glass card', text: 'Memuat riwayat muhasabah...' }));
    callServer('apiAmbilMuhasabah', STATE.token).then(function (data) {
      clearEl(box);
      var card = el('div', { className: 'glass card' }, [el('h3', { style: 'margin:0 0 10px;', text: 'Riwayat Muhasabah Pribadi' })]);
      if (!data.riwayat.length) {
        card.appendChild(el('p', { text: 'Belum ada riwayat muhasabah pada semester ini.' }));
        box.appendChild(card);
        return;
      }
      var tbody = el('tbody');
      data.riwayat.forEach(function (r) {
        tbody.appendChild(el('tr', {}, [
          el('td', { text: r.tanggal }), el('td', { text: r.kode }),
          el('td', {}, el('span', { className: 'chip chip-' + r.predikat, text: LABEL_MUHASABAH[r.predikat] || r.predikat })),
          el('td', { text: r.catatan || '-' })
        ]));
      });
      card.appendChild(el('div', { className: 'table-wrap' }, el('table', {}, [
        el('thead', {}, el('tr', {}, [el('th', { text: 'Tanggal' }), el('th', { text: 'Kode' }), el('th', { text: 'Pilihan' }), el('th', { text: 'Refleksi' })])),
        tbody
      ])));
      box.appendChild(card);
    });
  }

  function renderTabRaport(box) {
    var pkt = STATE.paket;
    var isSiswa = STATE.user.peranAktif === 'SISWA';
    var selSiswa = el('select', { className: 'input' });
    pkt.siswa.forEach(function (s) { selSiswa.appendChild(el('option', { value: s.nis, text: s.nama + ' (' + s.kelas + ')' })); });
    var hasilBox = el('div', { style: 'display:flex;flex-direction:column;gap:12px;' });

    function muatRaport(nis) {
      clearEl(hasilBox);
      hasilBox.appendChild(el('div', { className: 'glass card', text: 'Menyiapkan Raport SKL...' }));
      callServer('apiAmbilRaportSiswa', STATE.token, nis).then(function (r) {
        clearEl(hasilBox);
        hasilBox.appendChild(el('div', { className: 'glass card' }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;' }, [
            el('div', {}, [
              el('h2', { style: 'margin:0;', text: 'RAPORT SKL DIGITAL' }),
              el('div', { text: r.sekolah + ' • ' + r.semester + ' ' + r.tahunAjaran }),
              el('div', { style: 'font-weight:700;margin-top:4px;', text: r.siswa.nama + ' (NIS: ' + r.siswa.nis + ' • Kelas ' + r.siswa.kelas + ' / Fase ' + r.siswa.fase + ')' })
            ]),
            el('button', { type: 'button', className: 'btn btn-primary no-print', text: 'Cetak / Simpan PDF', onClick: function () { window.print(); } })
          ])
        ]));

        var dimTbody = el('tbody');
        r.dimensi.forEach(function (d) {
          var cls = PREDIKAT_LIST.indexOf(d.predikat) !== -1 ? 'chip-' + d.predikat : 'chip-NONE';
          dimTbody.appendChild(el('tr', {}, [
            el('td', { text: d.noDimensi + '. ' + d.dimensi }),
            el('td', { text: d.skor !== null ? String(d.skor) : '-' }),
            el('td', {}, el('span', { className: 'chip ' + cls, text: d.predikat }))
          ]));
        });
        hasilBox.appendChild(el('div', { className: 'glass card grid-2' }, [
          el('div', {}, [el('h3', { style: 'margin:0 0 8px;text-align:center;', text: 'Profil 6 Dimensi SKL' }), buatRadarSvg(r.dimensi)]),
          el('div', { className: 'table-wrap' }, el('table', {}, [
            el('thead', {}, el('tr', {}, [el('th', { text: 'Dimensi' }), el('th', { text: 'Skor' }), el('th', { text: 'Predikat' })])),
            dimTbody
          ]))
        ]));

        var bisaLihatRincian = (STATE.user.peranAktif === 'WALI_KELAS' || STATE.user.peranAktif === 'ADMIN');

        function bukaModalDetailSubElemen(nisSiswa, namaSub) {
          document.getElementById('modalTitle').textContent = 'Rincian Pengisi: ' + namaSub;
          var body = document.getElementById('modalBody');
          clearEl(body);
          body.appendChild(el('p', { text: 'Memuat daftar pelaksana...' }));
          document.getElementById('modalBackdrop').classList.add('open');

          callServer('apiDetailSubElemenRaport', STATE.token, nisSiswa, namaSub).then(function (det) {
            clearEl(body);
            body.appendChild(el('div', { className: 'scrim-box', style: 'margin-bottom:10px;font-size:0.84rem;' }, [
              el('strong', { text: det.namaSiswa + ' (' + det.nis + ')' }),
              el('div', { style: 'color:var(--text-muted);', text: 'Menampilkan seluruh unsur pelaksana (Utama/Pendukung) beserta status sudah/belum mengisi.' })
            ]));

            det.butir.forEach(function (b) {
              var listUnsur = el('div', { style: 'display:flex;flex-direction:column;gap:6px;margin-top:8px;' });
              if (!b.unsur.length) {
                listUnsur.appendChild(el('div', { style: 'font-size:0.8rem;color:var(--text-muted);', text: 'Tidak ada pelaksana terdaftar pada peta.' }));
              }
              b.unsur.forEach(function (u) {
                var chipCls = u.sudah ? (PREDIKAT_LIST.indexOf(u.predikat) !== -1 ? 'chip-' + u.predikat : 'chip-SB') : 'chip-BB';
                var chipTxt = u.sudah ? ('Sudah • ' + u.predikat + (u.tanggal ? ' (' + u.tanggal + ')' : '')) : 'Belum Mengisi';
                listUnsur.appendChild(el('div', { className: 'ind-row' }, [
                  el('div', {}, [
                    el('span', { className: 'badge', style: 'margin-right:6px;padding:1px 7px;font-size:0.7rem;', text: u.kodePeran + ' (' + u.peranUP + ')' }),
                    el('strong', { style: 'font-size:0.82rem;', text: u.nama })
                  ]),
                  el('span', { className: 'chip ' + chipCls, text: chipTxt })
                ]));
              });

              body.appendChild(el('div', { style: 'margin-bottom:10px;padding:12px;border-radius:14px;border:1px solid var(--line-soft);background:#fff;' }, [
                el('strong', { style: 'font-size:0.86rem;color:var(--accent-blue);', text: b.kode }),
                el('div', { style: 'font-size:0.8rem;color:var(--text-muted);margin-top:2px;', text: b.capaianFase }),
                listUnsur
              ]));
            });
          }).catch(function (err) {
            clearEl(body);
            body.appendChild(el('p', { style: 'color:#e11d48;', text: err.message }));
          });
        }

        var subTbody = el('tbody');
        r.subElemen.forEach(function (s) {
          var cls = PREDIKAT_LIST.indexOf(s.predikat) !== -1 ? 'chip-' + s.predikat : 'chip-NONE';
          var tr = el('tr', {
            style: bisaLihatRincian ? 'cursor:pointer;' : '',
            onClick: bisaLihatRincian ? function () { bukaModalDetailSubElemen(r.siswa.nis, s.subElemen); } : null
          }, [
            el('td', { text: 'Dim ' + s.noDimensi }),
            el('td', {}, [
              el('span', { text: s.subElemen }),
              bisaLihatRincian ? el('span', { className: 'no-print', style: 'margin-left:6px;font-size:0.74rem;color:var(--accent-blue);font-weight:700;', text: 'Rincian ›' }) : null
            ]),
            el('td', { text: s.skor !== null ? String(s.skor) : '-' }),
            el('td', {}, el('span', { className: 'chip ' + cls, text: s.predikat }))
          ]);
          subTbody.appendChild(tr);
        });
        hasilBox.appendChild(el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 4px;', text: 'Capaian per Sub Elemen' }),
          bisaLihatRincian ? el('p', { className: 'no-print', style: 'margin:0 0 10px;font-size:0.8rem;color:var(--text-muted);', text: 'Klik baris Sub Elemen untuk melihat unsur siapa saja yang sudah dan belum mengisi.' }) : null,
          el('div', { className: 'table-wrap' }, el('table', {}, [
            el('thead', {}, el('tr', {}, [el('th', { text: 'Dim' }), el('th', { text: 'Sub Elemen' }), el('th', { text: 'Skor' }), el('th', { text: 'Predikat' })])),
            subTbody
          ]))
        ]));

        if (r.muhasabahPribadi) {
          var mCard = el('div', { className: 'glass card' }, [
            el('h3', { style: 'margin:0 0 6px;', text: 'Muhasabah Diri (Catatan Pribadi Siswa)' }),
            el('p', { style: 'font-size:0.82rem;color:var(--text-muted);margin:0 0 10px;', text: 'Bagian ini bersifat privat dan hanya tampil pada raport milik Anda sendiri.' })
          ]);
          r.muhasabahPribadi.slice(0, 12).forEach(function (m) {
            mCard.appendChild(el('div', { style: 'padding:6px 0;border-bottom:1px solid var(--glass-line);font-size:0.85rem;' }, [
              el('strong', { text: m.kode + ' (' + (LABEL_MUHASABAH[m.predikat] || m.predikat) + ')' }),
              el('span', { text: m.catatan ? ' — ' + m.catatan : '' })
            ]));
          });
          hasilBox.appendChild(mCard);
        }
      }).catch(function (e) {
        clearEl(hasilBox);
        hasilBox.appendChild(el('div', { className: 'glass card', text: e.message }));
      });
    }

    if (!isSiswa) {
      selSiswa.addEventListener('change', function () { muatRaport(selSiswa.value); });
      box.appendChild(el('div', { className: 'glass card no-print' }, [el('div', { className: 'field' }, [el('label', { text: 'Pilih Siswa untuk Raport' }), selSiswa])]));
    }
    box.appendChild(hasilBox);
    muatRaport(isSiswa ? STATE.user.nis : (pkt.siswa[0] ? pkt.siswa[0].nis : ''));
  }

  function renderTabAdmin(box, tab) {
    if (tab === 'adm_progres') {
      box.appendChild(el('div', { className: 'glass card', text: 'Memuat progres semua pelaksana & siswa...' }));
      callServer('apiAdminAmbilProgresSemua', STATE.token).then(function (data) {
        clearEl(box);
        var kategori = [
          { key: 'guruMapel', label: 'Guru Mapel (' + data.guruMapel.length + ')' },
          { key: 'musyrif', label: 'Musyrif (' + data.musyrif.length + ')' },
          { key: 'bpi', label: 'Pembina BPI (' + data.bpi.length + ')' },
          { key: 'waliKelas', label: 'Wali Kelas (' + data.waliKelas.length + ')' },
          { key: 'siswa', label: 'Siswa Muhasabah (' + data.siswa.length + ')' }
        ];
        var katAktif = 'guruMapel';
        var filterWrap = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;' });
        var listWrap = el('div');

        function renderListKat() {
          clearEl(listWrap);
          var arr = data[katAktif] || [];
          if (!arr.length) {
            listWrap.appendChild(el('p', { text: 'Tidak ada data pada kategori ini.' }));
            return;
          }
          arr.forEach(function (it) {
            var lbl = katAktif === 'guruMapel'
              ? it.nama + ' — ' + it.mapel + ' (Kelas ' + it.kelas + ')'
              : (katAktif === 'siswa' ? it.nama + ' (' + it.kelas + ' • ' + it.nis + ')' : it.nama);
            var sub = katAktif === 'siswa'
              ? 'Pernyataan Muhasabah terisi: ' + it.terisi + ' dari ' + it.target
              : 'Butir selesai: ' + it.butirSelesai + '/' + it.jumlahButir + ' • Siswa cakupan: ' + it.jumlahSiswa;
            listWrap.appendChild(buatProgressBarEl(lbl, it.terisi, it.target, it.persen, sub));
          });
        }

        kategori.forEach(function (k) {
          var b = el('button', {
            type: 'button',
            className: 'btn btn-sm' + (k.key === katAktif ? ' btn-primary' : ''),
            text: k.label,
            onClick: function () {
              katAktif = k.key;
              Array.prototype.forEach.call(filterWrap.children, function (c, idx) {
                c.className = 'btn btn-sm' + (kategori[idx].key === katAktif ? ' btn-primary' : '');
              });
              renderListKat();
            }
          });
          filterWrap.appendChild(b);
        });

        box.appendChild(el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 10px;', text: 'Pemantauan Progres Pengisian Real-Time' }),
          filterWrap,
          listWrap
        ]));
        renderListKat();
      }).catch(function (e) {
        clearEl(box);
        box.appendChild(el('div', { className: 'glass card', text: 'Gagal memuat progres: ' + e.message }));
      });
      return;
    }

    box.appendChild(el('div', { className: 'glass card', text: 'Memuat panel admin...' }));
    callServer('apiAdminAmbilPanel', STATE.token).then(function (data) {
      clearEl(box);
      var cfg = data.konfigurasi;
      if (tab === 'adm_periode') {
        var inpTa = el('input', { className: 'input', value: cfg.tahun_ajaran || '' });
        var selSem = el('select', { className: 'input' }, [el('option', { value: 'Ganjil', text: 'Ganjil' }), el('option', { value: 'Genap', text: 'Genap' })]);
        selSem.value = cfg.semester || 'Ganjil';
        var inpPekan = el('input', { className: 'input', type: 'number', value: cfg.pekan_aktif || '1' });
        var selStat = el('select', { className: 'input' }, [el('option', { value: 'BUKA', text: 'BUKA' }), el('option', { value: 'TUTUP', text: 'TUTUP' })]);
        selStat.value = cfg.status_periode || 'BUKA';
        var inpZona = el('input', { className: 'input', value: cfg.zona_waktu || 'Asia/Makassar' });

        box.appendChild(el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 10px;', text: 'Pengaturan Periode & Rekap' }),
          el('div', { className: 'grid-2' }, [
            el('div', { className: 'field' }, [el('label', { text: 'Tahun Ajaran' }), inpTa]),
            el('div', { className: 'field' }, [el('label', { text: 'Semester' }), selSem]),
            el('div', { className: 'field' }, [el('label', { text: 'Pekan Aktif' }), inpPekan]),
            el('div', { className: 'field' }, [el('label', { text: 'Status Periode' }), selStat]),
            el('div', { className: 'field' }, [el('label', { text: 'Zona Waktu' }), inpZona])
          ]),
          el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;' }, [
            el('button', {
              type: 'button', className: 'btn btn-primary', text: 'Simpan Pengaturan',
              onClick: function () {
                callServer('apiAdminSimpanKonfigurasi', STATE.token, {
                  tahun_ajaran: inpTa.value, semester: selSem.value, pekan_aktif: inpPekan.value,
                  status_periode: selStat.value, zona_waktu: inpZona.value
                }).then(function () { showToast('Konfigurasi disimpan.'); muatPaketKerja(); }).catch(function (e) { showToast(e.message, true); });
              }
            }),
            el('button', {
              type: 'button', className: 'btn', text: 'Jalankan Pemadatan & Bangun Rekap',
              onClick: function () {
                callServer('apiAdminJalankanRekap', STATE.token)
                  .then(function (r) { showToast('Rekap selesai! Skor_Butir: ' + r.skorButir + ', Dimensi: ' + r.dimensi); })
                  .catch(function (e) { showToast(e.message, true); });
              }
            }),
            el('button', {
              type: 'button', className: 'btn', text: 'Ekspor CSV Rekap',
              onClick: function () {
                callServer('apiAdminEksporCsv', STATE.token).then(function (res) {
                  var blob = new Blob([res.csv], { type: 'text/csv;charset=utf-8;' });
                  var url = URL.createObjectURL(blob);
                  var a = document.createElement('a');
                  a.href = url; a.download = res.filename; a.click();
                  URL.revokeObjectURL(url);
                }).catch(function (e) { showToast(e.message, true); });
              }
            })
          ])
        ]));
      } else if (tab === 'adm_impor') {
        var logBox = el('div', { className: 'scrim-box', style: 'margin-top:10px;font-size:0.85rem;', text: 'Siap menjalankan impor dari sheet _import_*.' });
        box.appendChild(el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 10px;', text: 'Impor Data Awal & Data Contoh' }),
          el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
            el('button', {
              type: 'button', className: 'btn btn-primary', text: 'Jalankan importDataAwal()',
              onClick: function () {
                logBox.textContent = 'Mengimpor...';
                callServer('apiAdminImportDataAwal', STATE.token).then(function (r) {
                  logBox.textContent = r.ringkasan + (r.galat.length ? ' | Galat: ' + r.galat.join('; ') : ' | Tanpa galat.');
                }).catch(function (e) { logBox.textContent = 'Galat: ' + e.message; });
              }
            }),
            el('button', { type: 'button', className: 'btn', text: 'Buat Data Contoh (ujiCepat)', onClick: function () { callServer('apiAdminUjiCepat', STATE.token).then(function (r) { logBox.textContent = r.pesan; showToast('Data contoh dibuat.'); }); } }),
            el('button', { type: 'button', className: 'btn', text: 'Hapus Data Contoh', onClick: function () { callServer('apiAdminHapusContoh', STATE.token).then(function (r) { logBox.textContent = r.pesan; showToast('Data contoh dihapus.'); }); } })
          ]),
          logBox
        ]));
      } else if (tab === 'adm_user') {
        var selTipe = el('select', { className: 'input' }, [el('option', { value: 'PENGGUNA', text: 'Pengguna (Guru/Musyrif/BPI/WK)' }), el('option', { value: 'SISWA', text: 'Siswa (isi NIS)' })]);
        var inpId = el('input', { className: 'input', placeholder: 'ID Pengguna atau NIS Siswa' });
        var inpPinBaru = el('input', { className: 'input', type: 'text', placeholder: 'PIN baru (min. 4 karakter)' });

        box.appendChild(el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 10px;', text: 'Reset PIN Akun' }),
          el('div', { className: 'grid-3' }, [selTipe, inpId, inpPinBaru]),
          el('button', {
            type: 'button', className: 'btn btn-primary', style: 'margin-top:10px;', text: 'Reset PIN Sekarang',
            onClick: function () {
              callServer('apiAdminResetPin', STATE.token, selTipe.value, inpId.value, inpPinBaru.value)
                .then(function (r) { showToast(r.pesan); inpPinBaru.value = ''; })
                .catch(function (e) { showToast(e.message, true); });
            }
          })
        ]));

        var tbodyU = el('tbody');
        data.pengguna.forEach(function (u) {
          tbodyU.appendChild(el('tr', {}, [
            el('td', { text: u.id }), el('td', { text: u.username }),
            el('td', { text: u.nama }), el('td', { text: u.peran }),
            el('td', { text: u.aktif ? 'Aktif' : 'Nonaktif' })
          ]));
        });
        box.appendChild(el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 10px;', text: 'Daftar Pengguna Terdaftar' }),
          el('div', { className: 'table-wrap' }, el('table', {}, [
            el('thead', {}, el('tr', {}, [el('th', { text: 'ID' }), el('th', { text: 'Username' }), el('th', { text: 'Nama' }), el('th', { text: 'Peran' }), el('th', { text: 'Status' })])),
            tbodyU
          ]))
        ]));
      } else if (tab === 'adm_diag') {
        var d = data.diagnostik;
        var diagCard = el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 8px;', text: 'Diagnostik & Audit Sistem' }),
          el('p', { text: 'Siswa Aktif: ' + d.totalSiswaAktif + ' | Pengguna Aktif: ' + d.totalPenggunaAktif + ' | Butir: ' + d.totalButir + ' | Pernyataan Diri: ' + d.totalPernyataanDiri })
        ]);
        if (d.masalah.length) {
          d.masalah.forEach(function (m) { diagCard.appendChild(el('div', { className: 'scrim-box', style: 'margin-bottom:6px;color:#e11d48;', text: m })); });
        } else {
          diagCard.appendChild(el('div', { className: 'scrim-box', text: 'Tidak ditemukan inkonsistensi relasi siswa-pembina.' }));
        }
        box.appendChild(diagCard);

        var tbodyA = el('tbody');
        d.auditTerbaru.forEach(function (a) {
          tbodyA.appendChild(el('tr', {}, [
            el('td', { text: a.timestamp.slice(0, 19).replace('T', ' ') }),
            el('td', { text: a.aktor }), el('td', { text: a.aksi }), el('td', { text: a.detail })
          ]));
        });
        box.appendChild(el('div', { className: 'glass card' }, [
          el('h3', { style: 'margin:0 0 10px;', text: 'Audit_Log Terbaru' }),
          el('div', { className: 'table-wrap' }, el('table', {}, [
            el('thead', {}, el('tr', {}, [el('th', { text: 'Waktu' }), el('th', { text: 'Aktor' }), el('th', { text: 'Aksi' }), el('th', { text: 'Detail' })])),
            tbodyA
          ]))
        ]));
      }
    }).catch(function (e) {
      clearEl(box);
      box.appendChild(el('div', { className: 'glass card', text: e.message }));
    });
  }

  // Inisialisasi awal
  mulaiRotasiKataBijak();
  callServer('apiCekSesiOtomatis').then(function (res) {
    STATE.konfigurasi = res.konfigurasi || {};
    updateHeader();
    document.getElementById('viewLoading').classList.add('hidden');
    if (res.loggedIn && res.token) {
      STATE.token = res.token;
      STATE.user = res.user;
      muatPaketKerja();
    } else {
      var savedToken = bacaLokal('skl_token', '');
      if (savedToken) {
        STATE.token = savedToken;
        muatPaketKerja();
      } else {
        document.getElementById('viewLogin').classList.remove('hidden');
      }
    }
  }).catch(function (err) {
    document.getElementById('viewLoading').classList.add('hidden');
    document.getElementById('viewLogin').classList.remove('hidden');
    showToast(err.message, true);
  });
})();
