// === AUTO-TRANSLATE SEMUA POP-UP (alert, confirm, prompt) ===
(function () {
  const _alert = window.alert.bind(window);
  const _confirm = window.confirm.bind(window);
  const _prompt = window.prompt.bind(window);

  function trPopup(msg) {
    if (typeof msg !== 'string') return msg;
    const lang = localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id';
    if (lang === 'id') return msg;

    const map = lang === 'zh' ? [
      // Sesi & Sistem
      [/⚠️ Akun ini baru saja login di perangkat lain\.\nAnda akan dikeluarkan demi keamanan\./g, '⚠️ 此账号刚在其他设备登录。\n为保障安全，您将被强制退出。'],
      [/Browser tidak mendukung scan kamera\. Gunakan Chrome Android\./g, '当前浏览器不支持摄像头扫码，请使用 Android Chrome。'],
      [/Tidak bisa akses kamera:\s*/g, '无法访问摄像头：'],
      [/Pop-up diblokir browser\. Izinkan pop-up untuk mencetak barcode\./g, '弹窗被浏览器拦截，请允许弹窗以打印条码。'],
      [/Pilih minimal 1 produk dengan mencentang kotaknya!/g, '请至少勾选 1 件商品！'],
      [/Nomor HP tidak valid\./g, '手机号码无效。'],
      [/Nomor HP tidak ada/g, '没有手机号码'],

      // Karyawan
      [/Nama Tampilan \/ Panggilan \(tampil di Header, Struk & Absensi\):/g, '显示名称/昵称（显示于顶部、小票和考勤）：'],
      [/Aktifkan kembali akun\s+(.+?)\?/g, '重新启用账号 $1 吗？'],
      [/Nonaktifkan akun\s+(.+?)\?/g, '停用账号 $1 吗？'],

      // Konfirmasi Hapus & Kosongkan
      [/Hapus produk ini\?/g, '确定删除此商品吗？'],
      [/Kosongkan semua list servis\?/g, '确定清空所有维修列表吗？'],
      [/Kosongkan list baterai\?/g, '确定清空电池列表吗？'],
      [/Hapus data riwayat baterai ini\?/g, '确定删除此电池更换记录吗？'],
      [/Hapus tipe baterai ini\?/g, '确定删除此电池型号吗？'],
      [/Hapus rekening bank ini\?/g, '确定删除此银行账户吗？'],
      [/Hapus pelanggan ini\?/g, '确定删除此客户吗？'],
      [/Hapus sparepart ini\?/g, '确定删除此配件吗？'],
      [/Hapus supplier ini\?/g, '确定删除此供应商吗？'],
      [/Hapus logo dari semua nota\?/g, '确定从所有小票中删除店铺图标吗？'],
      [/Hapus servis ini\?\n\nStok part\/baterai akan dikembalikan, catatan kas\/MDR servis ini ikut dibatalkan, dan kuota klaim \(jika ada\) dikembalikan\./g, '确定删除此维修单吗？\n\n配件/电池库存将退回，相关现金/手续费记录将撤销，保修次数（如有）也将退回。'],
      [/⚠️ Hapus transaksi penjualan ini\?\n\nStok produk akan dikembalikan, dan catatan kas terkait ikut terhapus\./g, '⚠️ 确定删除此销售记录吗？\n\n商品库存将退回，相关现金记录也将被删除。'],
      [/⚠️ Yakin ingin menghapus riwayat kas ini\?\n\nTindakan ini menghapus data secara permanen dan mempengaruhi total saldo\./g, '⚠️ 确定永久删除此现金记录吗？\n\n此操作不可恢复，且会影响总余额。'],
      [/Hapus beban "(.+?)" dari daftar\?\n\nRiwayat pembayaran yang sudah tercatat di kas TIDAK ikut terhapus\./g, '确定从列表中删除固定支出“$1”吗？\n\n已记录在现金账中的历史付款不会被删除。'],
      [/Hapus riwayat audit "(.+?)"\?\n\nCatatan: Ini hanya menghapus baris riwayat audit, tidak mengubah stok barang saat ini\./g, '确定删除盘点记录“$1”吗？\n\n注意：仅删除盘点记录，不会修改当前库存数量。'],

      // Servis & Garansi
      [/Tagihan sudah LUNAS!\n\nApakah pelanggan langsung mengambil jam sekarang\? \(Lanjut ke Tanda Tangan Pengambilan\)/g, '账单已结清！\n\n客户现在直接取表吗？（继续前往取件签名）'],
      [/KLAIM GARANSI\n\nPelanggan:\s*(.+?)\nSisa kuota:\s*(\d+)x\n\nLanjut\?/g, '保修申请\n\n客户：$1\n剩余次数：$2次\n\n是否继续？'],
      [/⚠️ PERINGATAN GARANSI HABIS\n\nGaransi nota\s+(.+?)\s+sudah lewat\s+(\d+)\s+hari\.\nJangan janjikan gratis sebelum disetujui Admin\/Pemilik \(wajib otorisasi saat simpan\)\.\n\nLanjutkan\?/g, '⚠️ 保修已过期提醒\n\n单号 $1 的保修已过期 $2 天。\n未经管理员/店主批准请勿承诺免费（保存时需授权）。\n\n是否继续？'],
      [/Nota ini berisi beberapa barang, pilih yang diklaim:/g, '此单据包含多件商品，请选择需要保修的商品：'],

      // Input Prompt (Stok, Bank, Beban)
      [/^Min Stok:$/g, '最低库存：'],
      [/^Harga Beli:$/g, '进货价：'],
      [/^Harga Jual:$/g, '销售价：'],
      [/^Nama Sparepart:$/g, '配件名称：'],
      [/^Nama beban:$/g, '固定支出名称：'],
      [/^Nominal per bulan \(Rp\):$/g, '每月金额：'],
      [/^Tanggal jatuh tempo \(1-31\):$/g, '每月到期日 (1-31)：'],
      [/Masukkan Saldo Awal baru untuk\s+(.+?)\s*\(Rp\):/g, '请输入 $1 的新期初余额：'],
      [/REKONSILIASI BANK\s+(.+?)\n\nSaldo Sistem:\s*(.+?)\n\nMasukkan Saldo Aktual \(sesuai m-banking\/ATM\):/g, '银行对账 $1\n\n系统余额：$2\n\n请输入实际余额（按网银/ATM）：'],
      [/Selisih:\s*(.+?)\n\nMasukkan alasan penyesuaian \(contoh: Bunga Bank, Biaya Admin, Koreksi Transfer\):/g, '差异：$1\n\n请输入调整原因（例如：银行利息、手续费、转账更正）：']
    ] : [
      // Session & System (EN)
      [/⚠️ Akun ini baru saja login di perangkat lain\.\nAnda akan dikeluarkan demi keamanan\./g, '⚠️ This account was just logged in on another device.\nYou will be signed out for security.'],
      [/Browser tidak mendukung scan kamera\. Gunakan Chrome Android\./g, 'Browser does not support camera scanning. Please use Chrome Android.'],
      [/Tidak bisa akses kamera:\s*/g, 'Cannot access camera: '],
      [/Pop-up diblokir browser\. Izinkan pop-up untuk mencetak barcode\./g, 'Pop-up blocked by browser. Please allow pop-ups to print barcodes.'],
      [/Pilih minimal 1 produk dengan mencentang kotaknya!/g, 'Please select at least 1 product by checking its box!'],
      [/Nomor HP tidak valid\./g, 'Invalid phone number.'],
      [/Nomor HP tidak ada/g, 'No phone number found'],

      // Employees
      [/Nama Tampilan \/ Panggilan \(tampil di Header, Struk & Absensi\):/g, 'Display Name / Nickname (shown in Header, Receipts & Attendance):'],
      [/Aktifkan kembali akun\s+(.+?)\?/g, 'Reactivate account $1?'],
      [/Nonaktifkan akun\s+(.+?)\?/g, 'Deactivate account $1?'],

      // Delete & Clear Confirmations
      [/Hapus produk ini\?/g, 'Delete this product?'],
      [/Kosongkan semua list servis\?/g, 'Clear all items in the service list?'],
      [/Kosongkan list baterai\?/g, 'Clear the battery list?'],
      [/Hapus data riwayat baterai ini\?/g, 'Delete this battery history record?'],
      [/Hapus tipe baterai ini\?/g, 'Delete this battery type?'],
      [/Hapus rekening bank ini\?/g, 'Delete this bank account?'],
      [/Hapus pelanggan ini\?/g, 'Delete this customer?'],
      [/Hapus sparepart ini\?/g, 'Delete this spare part?'],
      [/Hapus supplier ini\?/g, 'Delete this supplier?'],
      [/Hapus logo dari semua nota\?/g, 'Remove logo from all receipts?'],
      [/Hapus servis ini\?\n\nStok part\/baterai akan dikembalikan, catatan kas\/MDR servis ini ikut dibatalkan, dan kuota klaim \(jika ada\) dikembalikan\./g, 'Delete this service?\n\nPart/battery stock will be restored, related cash/MDR records reversed, and warranty claim quota (if any) restored.'],
      [/⚠️ Hapus transaksi penjualan ini\?\n\nStok produk akan dikembalikan, dan catatan kas terkait ikut terhapus\./g, '⚠️ Delete this sales transaction?\n\nProduct stock will be restored and related cash records will be deleted.'],
      [/⚠️ Yakin ingin menghapus riwayat kas ini\?\n\nTindakan ini menghapus data secara permanen dan mempengaruhi total saldo\./g, '⚠️ Permanently delete this cash record?\n\nThis action cannot be undone and will affect the total balance.'],
      [/Hapus beban "(.+?)" dari daftar\?\n\nRiwayat pembayaran yang sudah tercatat di kas TIDAK ikut terhapus\./g, 'Remove fixed expense "$1" from the list?\n\nPast payment history recorded in cash will NOT be deleted.'],
      [/Hapus riwayat audit "(.+?)"\?\n\nCatatan: Ini hanya menghapus baris riwayat audit, tidak mengubah stok barang saat ini\./g, 'Delete audit history "$1"?\n\nNote: This only removes the audit log row and does not change current stock.'],

      // Service & Warranty
      [/Tagihan sudah LUNAS!\n\nApakah pelanggan langsung mengambil jam sekarang\? \(Lanjut ke Tanda Tangan Pengambilan\)/g, 'Invoice is PAID!\n\nIs the customer picking up the watch now? (Proceed to Pickup Signature)'],
      [/KLAIM GARANSI\n\nPelanggan:\s*(.+?)\nSisa kuota:\s*(\d+)x\n\nLanjut\?/g, 'WARRANTY CLAIM\n\nCustomer: $1\nRemaining quota: $2x\n\nContinue?'],
      [/⚠️ PERINGATAN GARANSI HABIS\n\nGaransi nota\s+(.+?)\s+sudah lewat\s+(\d+)\s+hari\.\nJangan janjikan gratis sebelum disetujui Admin\/Pemilik \(wajib otorisasi saat simpan\)\.\n\nLanjutkan\?/g, '⚠️ EXPIRED WARRANTY WARNING\n\nWarranty for receipt $1 expired $2 day(s) ago.\nDo not promise free service before Admin/Owner approval (authorization required on save).\n\nContinue?'],
      [/Nota ini berisi beberapa barang, pilih yang diklaim:/g, 'This receipt contains multiple items, choose the one to claim:'],

      // Input Prompts
      [/^Min Stok:$/g, 'Min Stock:'],
      [/^Harga Beli:$/g, 'Cost Price:'],
      [/^Harga Jual:$/g, 'Selling Price:'],
      [/^Nama Sparepart:$/g, 'Spare Part Name:'],
      [/^Nama beban:$/g, 'Expense Name:'],
      [/^Nominal per bulan \(Rp\):$/g, 'Monthly Amount:'],
      [/^Tanggal jatuh tempo \(1-31\):$/g, 'Due Date (1-31):'],
      [/Masukkan Saldo Awal baru untuk\s+(.+?)\s*\(Rp\):/g, 'Enter new Opening Balance for $1:'],
      [/REKONSILIASI BANK\s+(.+?)\n\nSaldo Sistem:\s*(.+?)\n\nMasukkan Saldo Aktual \(sesuai m-banking\/ATM\):/g, 'BANK RECONCILIATION $1\n\nSystem Balance: $2\n\nEnter Actual Balance (per m-banking/ATM):'],
      [/Selisih:\s*(.+?)\n\nMasukkan alasan penyesuaian \(contoh: Bunga Bank, Biaya Admin, Koreksi Transfer\):/g, 'Difference: $1\n\nEnter adjustment reason (e.g., Bank Interest, Admin Fee, Transfer Correction):']
    ];

    let out = msg;
    for (const [rgx, rep] of map) out = out.replace(rgx, rep);
    return out;
  }

  window.alert = (m) => _alert(trPopup(m));
  window.confirm = (m) => _confirm(trPopup(m));
  window.prompt = (m, d) => _prompt(trPopup(m), d);
})();

// === AUTO-TRANSLATE SEMUA NOTIFIKASI / WARNING (flash) ===
(function () {
  if (typeof window.flash !== 'function') return;

  function trFlash(msg) {
    if (typeof msg !== 'string') return msg;
    const lang = localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id';
    if (lang === 'id') return msg;

    const map = lang === 'zh' ? [
      // Servis & Kas Kecil (dari screenshot)
      [/Lunasi sisa tagihan dulu sebelum jam diambil\./g, '取表前请先结清余款。'],
      [/Nominal harus antara Rp1 - Rp500\.000/g, '金额必须在 1 至 500,000 之间'],

      // Akses & Validasi Umum
      [/Akses ditolak\. Hanya Admin yang bisa mengubah produk\./g, '拒绝访问。仅管理员可修改商品。'],
      [/Akses ditolak\. Hanya Admin\/Pemilik yang bisa menghapus\./g, '拒绝访问。仅管理员/店主可删除。'],
      [/Akses ditolak\.?/g, '拒绝访问。'],
      [/Khusus Pemilik/g, '仅限店主'],
      [/Hanya Pemilik yang bisa menghapus produk/g, '仅店主可删除商品'],
      [/Hanya Pemilik yang bisa menghapus transaksi penjualan/g, '仅店主可删除销售记录'],
      [/Hanya Pemilik yang bisa mengubah pengaturan\./g, '仅店主可修改设置。'],
      [/Hanya Pemilik yang bisa mengubah hak akses\./g, '仅店主可修改权限。'],
      [/Hanya Pemilik yang bisa mengubah logo/g, '仅店主可修改图标'],
      [/Hanya Pemilik yang bisa mengatur daftar beban/g, '仅店主可管理固定支出'],
      [/Hanya Pemilik yang bisa mengubah beban/g, '仅店主可修改固定支出'],
      [/Hanya Pemilik yang bisa menghapus beban/g, '仅店主可删除固定支出'],
      [/Hanya Pemilik yang bisa menghapus riwayat audit/g, '仅店主可删除盘点记录'],
      [/Hanya Pemilik yang bisa mengekspor backup data/g, '仅店主可导出备份数据'],
      [/Hanya Pemilik yang bisa mengunduh backup penuh/g, '仅店主可下载完整备份'],
      [/Hanya Pemilik yang bisa menghapus/g, '仅店主可删除'],
      [/Hanya Admin\/Pemilik yang bisa mengisi saldo kas kecil/g, '仅管理员/店主可充值备用金'],
      [/Lengkapi kolom wajib/g, '请填写必填项'],
      [/Lengkapi Nama dan Produk/g, '请填写客户姓名和商品'],
      [/Lengkapi nominal & keterangan/g, '请填写金额和说明'],
      [/Username dan password wajib diisi/g, '请输入用户名和密码'],
      [/Nama wajib diisi/g, '请填写名称'],
      [/Nama Pelanggan wajib diisi/g, '请填写客户姓名'],
      [/Nama penerima wajib diisi/g, '请填写取件人姓名'],
      [/Nama beban wajib diisi/g, '请填写支出名称'],
      [/Nama bank wajib/g, '请填写银行名称'],
      [/Nama tidak boleh kosong/g, '名称不能为空'],
      [/Keterangan wajib diisi/g, '请填写说明'],
      [/Catatan audit wajib diisi/g, '请填写盘点备注'],
      [/Alasan penyesuaian wajib diisi/g, '请填写调整原因'],
      [/Nominal tidak valid/g, '金额无效'],
      [/Nominal harus lebih dari 0/g, '金额必须大于 0'],
      [/Data tidak valid/g, '数据无效'],
      [/Qty tidak valid/g, '数量无效'],
      [/Harga\/stok tidak boleh negatif/g, '价格/库存不能为负数'],
      [/Pilih rekening bank tujuan terlebih dahulu untuk transaksi non-tunai/g, '非现金交易请先选择收款银行账户'],
      [/Pilih rekening bank terlebih dahulu/g, '请先选择银行账户'],

      // Kasir, Stok, Servis & Baterai
      [/Keranjang kosong/g, '购物车为空'],
      [/Keranjang baterai masih kosong/g, '电池列表为空'],
      [/Uang kurang/g, '收款金额不足'],
      [/Pilih produk/g, '请选择商品'],
      [/Stok tidak cukup/g, '库存不足'],
      [/Stok tidak mencukupi!/g, '库存不足！'],
      [/Stok habis/g, '已售罄'],
      [/Stok baterai habis!/g, '电池库存不足！'],
      [/Stok baterai tidak mencukupi!/g, '电池库存不足！'],
      [/Transaksi sedang diproses, mohon tunggu\.\.\./g, '交易处理中，请稍候...'],
      [/Transaksi berhasil/g, '交易成功'],
      [/List kosong\. Klik "Tambah Jam Ini ke List"\./g, '列表为空，请先点击“添加手表到工单”。'],
      [/Jam berhasil ditambahkan ke list/g, '手表已添加到列表'],
      [/Semua servis berhasil disimpan!/g, '所有维修单已保存！'],
      [/Servis sudah diambil, status tidak bisa diubah kembali\./g, '该维修单已取件，无法再次更改状态。'],
      [/Pelanggan wajib tanda tangan di kotak terlebih dahulu/g, '请先让客户在方框内签名'],
      [/Isi Nama Produk \/ Jam terlebih dahulu!/g, '请先填写商品/手表名称！'],
      [/Pilih Tipe Baterai terlebih dahulu!/g, '请先选择电池型号！'],
      [/Baterai berhasil ditambahkan ke list/g, '电池已添加到列表'],
      [/Kas kecil dicatat/g, '零用现金已记录'],
      [/Kas dicatat/g, '现金记录已保存'],
      [/Produk diperbarui/g, '商品已更新'],
      [/Produk baru ditambahkan/g, '新商品已添加'],
      [/Disimpan/g, '已保存'],
      [/Dihapus/g, '已删除'],
      [/Tipe wajib/gi, '电池型号为必填项'],
      [/Pilih tipe baterai terlebih dahulu!?/gi, '请先选择电池型号！'],
      [/📤 Mengirim pesan WA via API\.\.\./g, '📤 正在通过 API 发送 WhatsApp 消息...'],
      [/✅ Pesan WA terkirim otomatis via API!/g, '✅ WhatsApp 消息已通过 API 自动发送！'],
      [/Membuat kartu digital\.\.\./g, '正在生成电子保修卡...'],
      [/Kartu digital berhasil dibuat!/g, '电子保修卡已生成！'],
      [/Gagal membuat gambar/g, '生成图片失败'],
      [/Garansi servis tidak valid/g, '维修保修无效'],
      [/Servis dihapus & stok\/kas dikembalikan secara atomik/gi, '维修单已删除，库存与现金已自动回滚'],
      [/Data baterai tidak valid/g, '电池数据无效'],
      [/Library html2canvas belum dimuat/g, 'html2canvas 组件未加载'],

      // Absensi & Tampilan
      [/Anda sudah Absen Masuk hari ini!/g, '您今天已经上班打卡了！'],
      [/Anda belum Absen Masuk hari ini!/g, '您今天尚未上班打卡！'],
      [/Anda sudah Absen Pulang hari ini!/g, '您今天已经下班打卡了！'],
      [/✅ Absen Masuk berhasil dicatat!/g, '✅ 上班打卡成功！'],
      [/✅ Absen Pulang berhasil dicatat!/g, '✅ 下班打卡成功！'],
      [/Mode Huruf Besar AKTIF/g, '大字体模式已开启'],
      [/Mode Huruf Normal/g, '标准字体模式'],
      [/Pengaturan MDR disimpan!?/gi, '费率规则已保存！'],
      [/Aturan diskon disimpan!?/gi, '折扣规则已保存！'],
      [/Aturan garansi & baterai disimpan!?/gi, '保修与电池规则已保存！'],
      [/Identitas disimpan!?/gi, '店铺信息已保存！'],
      [/Pengaturan WhatsApp API disimpan & disinkronkan!?/gi, 'WhatsApp API 设置已保存并同步！'],
      [/Pengaturan Telegram Bot disimpan!?/gi, 'Telegram 机器人设置已保存！'],
      [/Logo disimpan, akan tampil di nota/gi, '图标已保存，将显示在小票上'],
      [/Logo dihapus/gi, '图标已删除'],
      [/Mode Bluetooth APK \(RawBT\) diaktifkan! Pastikan aplikasi RawBT sudah terpasang & terhubung ke printer\./g, '蓝牙 APK (RawBT) 模式已开启！请确保已安装 RawBT 并连接打印机。'],
      [/Printer Bluetooth terhubung!/g, '蓝牙打印机已连接！'],
      [/✅ Tes cetak dikirim ke printer!/g, '✅ 测试打印已发送至打印机！'],
      [/Mode Cetak Bluetooth AKTIF/g, '蓝牙打印模式已开启'],
      [/Mode Preview Struk AKTIF/g, '小票预览模式已开启'],
      [/Gagal konek Bluetooth:\s*/g, '蓝牙连接失败：'],
      [/Hubungkan printer Bluetooth dulu/g, '请先连接蓝牙打印机'],
      [/Gagal mencetak:\s*/g, '打印失败：'],
      [/Karakteristik tulis ESC\/POS tidak ditemukan pada printer ini\./g, '未在此打印机上找到 ESC/POS 写入特征。'],
      [/✅ Pesan tes berhasil terkirim ke Telegram!/g, '✅ 测试消息已发送至 Telegram！'],
      [/File Excel \(CSV\)\s+(.+?)\s+berhasil diunduh!/g, '$1 的 Excel (CSV) 文件已下载！'],
      [/Backup penuh \(\.json\) berhasil diunduh!/g, '完整备份 (.json) 已下载！'],
      [/Hak akses menu\s+(\w+)\s+berhasil disimpan!?/gi, '$1 菜单权限已保存！'],
      [/Gagal menyimpan hak akses:\s*/gi, '保存菜单权限失败：'],
      [/Pilih file logo dulu/gi, '请先选择图标文件'],

      // Prefix Error Umum
      [/^Gagal menyimpan:\s*/g, '保存失败：'],
      [/^Gagal menghapus:\s*/g, '删除失败：'],
      [/^Gagal:\s*/g, '失败：'],

      // Master Harga
      [/^Hanya Pemilik yang dapat mengakses Master Harga\.?$/i, '仅店主可访问价格主档。'],
      [/^Hanya Pemilik yang dapat menyimpan Master Harga\.?$/i, '仅店主可保存价格主档。'],
      [/^Hanya Pemilik yang dapat menghapus Master Harga\.?$/i, '仅店主可删除价格主档。'],
      [/^Hanya Pemilik yang dapat menggunakan fitur ini\.?$/i, '仅店主可使用此功能。'],
      [/^Koneksi Supabase belum siap\.?$/i, 'Supabase 连接尚未就绪。'],
      [/^Daftar preview kosong\.?$/i, '预览列表为空。'],
      [/^Item nota tidak terdeteksi\. Silakan isi manual di preview\.?$/i, '未检测到进货单项目，请在预览中手动填写。'],
      [/^Harga Jual untuk "(.+)" belum diisi\.?$/i, '尚未填写“$1”的售价。'],
      [/^Gagal scan nota Gemini:\s*/i, 'Gemini 扫描进货单失败：'],
      [/^Gagal menyimpan sebagian data:\s*/i, '部分数据保存失败：'],
      [/^Gagal menghapus:\s*/i, '删除失败：'],
      [/^Berhasil menyimpan (\d+) item ke Master Harga\.?$/i, '已成功保存 $1 项到价格主档。'],
      [/^Master "(.+)" dihapus!?$/i, '已删除主档“$1”！'],
      [/^Nama barang \/ tipe baterai wajib diisi\.?$/i, '商品名称 / 电池型号为必填项。'],
      [/^Hanya Pemilik yang dapat melihat Batch FIFO\.?$/i, '仅店主可查看 FIFO 批次。'],
      [/^Harga berhasil disimpan\.?$/i, '价格已成功保存。'],

    ] : [
      // Service & Petty Cash (EN)
      [/Lunasi sisa tagihan dulu sebelum jam diambil\./g, 'Please settle the remaining balance before watch pickup.'],
      [/Nominal harus antara Rp1 - Rp500\.000/g, 'Amount must be between 1 and 500,000'],

      // Access & Validation
      [/Akses ditolak\. Hanya Admin yang bisa mengubah produk\./g, 'Access denied. Only Admin can edit products.'],
      [/Akses ditolak\. Hanya Admin\/Pemilik yang bisa menghapus\./g, 'Access denied. Only Admin/Owner can delete.'],
      [/Akses ditolak\.?/g, 'Access denied.'],
      [/Khusus Pemilik/g, 'Owner only'],
      [/Hanya Pemilik yang bisa menghapus produk/g, 'Only Owner can delete products'],
      [/Hanya Pemilik yang bisa menghapus transaksi penjualan/g, 'Only Owner can delete sales transactions'],
      [/Hanya Pemilik yang bisa mengubah pengaturan\./g, 'Only Owner can change settings.'],
      [/Hanya Pemilik yang bisa mengubah hak akses\./g, 'Only Owner can change menu access.'],
      [/Hanya Pemilik yang bisa mengubah logo/g, 'Only Owner can change the logo'],
      [/Hanya Pemilik yang bisa mengatur daftar beban/g, 'Only Owner can manage fixed expenses'],
      [/Hanya Pemilik yang bisa mengubah beban/g, 'Only Owner can edit fixed expenses'],
      [/Hanya Pemilik yang bisa menghapus beban/g, 'Only Owner can delete fixed expenses'],
      [/Hanya Pemilik yang bisa menghapus riwayat audit/g, 'Only Owner can delete audit history'],
      [/Hanya Pemilik yang bisa mengekspor backup data/g, 'Only Owner can export backup data'],
      [/Hanya Pemilik yang bisa mengunduh backup penuh/g, 'Only Owner can download full backup'],
      [/Hanya Pemilik yang bisa menghapus/g, 'Only Owner can delete'],
      [/Hanya Admin\/Pemilik yang bisa mengisi saldo kas kecil/g, 'Only Admin/Owner can top up petty cash'],
      [/Lengkapi kolom wajib/g, 'Please fill in all required fields'],
      [/Lengkapi Nama dan Produk/g, 'Please fill in Customer Name and Product'],
      [/Lengkapi nominal & keterangan/g, 'Please fill in amount & description'],
      [/Username dan password wajib diisi/g, 'Username and password are required'],
      [/Nama wajib diisi/g, 'Name is required'],
      [/Nama Pelanggan wajib diisi/g, 'Customer name is required'],
      [/Nama penerima wajib diisi/g, 'Recipient name is required'],
      [/Nama beban wajib diisi/g, 'Expense name is required'],
      [/Nama bank wajib/g, 'Bank name is required'],
      [/Nama tidak boleh kosong/g, 'Name cannot be empty'],
      [/Keterangan wajib diisi/g, 'Description is required'],
      [/Catatan audit wajib diisi/g, 'Audit note is required'],
      [/Alasan penyesuaian wajib diisi/g, 'Adjustment reason is required'],
      [/Nominal tidak valid/g, 'Invalid amount'],
      [/Nominal harus lebih dari 0/g, 'Amount must be greater than 0'],
      [/Data tidak valid/g, 'Invalid data'],
      [/Qty tidak valid/g, 'Invalid quantity'],
      [/Harga\/stok tidak boleh negatif/g, 'Price/stock cannot be negative'],
      [/Pilih rekening bank tujuan terlebih dahulu untuk transaksi non-tunai/g, 'Please select a destination bank account for non-cash transactions'],
      [/Pilih rekening bank terlebih dahulu/g, 'Please select a bank account first'],

      // POS, Stock, Service & Battery
      [/Keranjang kosong/g, 'Cart is empty'],
      [/Keranjang baterai masih kosong/g, 'Battery list is empty'],
      [/Uang kurang/g, 'Insufficient payment'],
      [/Pilih produk/g, 'Select a product'],
      [/Stok tidak cukup/g, 'Insufficient stock'],
      [/Stok tidak mencukupi!/g, 'Insufficient stock!'],
      [/Stok habis/g, 'Out of stock'],
      [/Stok baterai habis!/g, 'Battery out of stock!'],
      [/Stok baterai tidak mencukupi!/g, 'Insufficient battery stock!'],
      [/Transaksi sedang diproses, mohon tunggu\.\.\./g, 'Processing transaction, please wait...'],
      [/Transaksi berhasil/g, 'Transaction successful'],
      [/List kosong\. Klik "Tambah Jam Ini ke List"\./g, 'List is empty. Click "Add Watch to List".'],
      [/Jam berhasil ditambahkan ke list/g, 'Watch added to list'],
      [/Semua servis berhasil disimpan!/g, 'All services saved!'],
      [/Servis sudah diambil, status tidak bisa diubah kembali\./g, 'Service already picked up, status cannot be changed.'],
      [/Pelanggan wajib tanda tangan di kotak terlebih dahulu/g, 'Customer must sign in the box first'],
      [/Isi Nama Produk \/ Jam terlebih dahulu!/g, 'Please enter Product / Watch Name first!'],
      [/Pilih Tipe Baterai terlebih dahulu!/g, 'Please select Battery Type first!'],
      [/Baterai berhasil ditambahkan ke list/g, 'Battery added to list'],
      [/Kas kecil dicatat/g, 'Petty cash recorded'],
      [/Kas dicatat/g, 'Cash entry recorded'],
      [/Produk diperbarui/g, 'Product updated'],
      [/Produk baru ditambahkan/g, 'New product added'],
      [/Disimpan/g, 'Saved'],
      [/Dihapus/g, 'Deleted'],
      [/Tipe wajib/gi, 'Battery type is required'],
      [/Pilih tipe baterai terlebih dahulu!?/gi, 'Please select a battery type first'],
      [/📤 Mengirim pesan WA via API\.\.\./g, '📤 Sending WA message via API...'],
      [/✅ Pesan WA terkirim otomatis via API!/g, '✅ WA message sent automatically via API!'],
      [/Membuat kartu digital\.\.\./g, 'Generating digital warranty card...'],
      [/Kartu digital berhasil dibuat!/g, 'Digital warranty card created!'],
      [/Gagal membuat gambar/g, 'Failed to generate image'],
      [/Garansi servis tidak valid/g, 'Invalid service warranty'],
      [/Servis dihapus & stok\/kas dikembalikan secara atomik/gi, 'Service deleted & stock/cash atomically restored'],
      [/Data baterai tidak valid/g, 'Invalid battery data'],
      [/Library html2canvas belum dimuat/g, 'html2canvas library not loaded'],

      // Attendance & Display
      [/Anda sudah Absen Masuk hari ini!/g, 'You have already clocked in today!'],
      [/Anda belum Absen Masuk hari ini!/g, 'You have not clocked in today!'],
      [/Anda sudah Absen Pulang hari ini!/g, 'You have already clocked out today!'],
      [/✅ Absen Masuk berhasil dicatat!/g, '✅ Clock-in recorded!'],
      [/✅ Absen Pulang berhasil dicatat!/g, '✅ Clock-out recorded!'],
      [/Mode Huruf Besar AKTIF/g, 'Large Font Mode ON'],
      [/Mode Huruf Normal/g, 'Normal Font Mode'],
      [/Pengaturan MDR disimpan!?/gi, 'MDR settings saved!'],
      [/Aturan diskon disimpan!?/gi, 'Discount rules saved!'],
      [/Aturan garansi & baterai disimpan!?/gi, 'Warranty & battery rules saved!'],
      [/Identitas disimpan!?/gi, 'Store identity saved!'],
      [/Pengaturan WhatsApp API disimpan & disinkronkan!?/gi, 'WhatsApp API settings saved & synced!'],
      [/Pengaturan Telegram Bot disimpan!?/gi, 'Telegram Bot settings saved!'],
      [/Logo disimpan, akan tampil di nota/gi, 'Logo saved, it will appear on receipts'],
      [/Logo dihapus/gi, 'Logo removed'],
      [/Mode Bluetooth APK \(RawBT\) diaktifkan! Pastikan aplikasi RawBT sudah terpasang & terhubung ke printer\./g, 'Bluetooth APK (RawBT) mode enabled! Make sure RawBT is installed & connected to the printer.'],
      [/Printer Bluetooth terhubung!/g, 'Bluetooth printer connected!'],
      [/✅ Tes cetak dikirim ke printer!/g, '✅ Test print sent to printer!'],
      [/Mode Cetak Bluetooth AKTIF/g, 'Bluetooth Print Mode ON'],
      [/Mode Preview Struk AKTIF/g, 'Receipt Preview Mode ON'],
      [/Gagal konek Bluetooth:\s*/g, 'Bluetooth connection failed: '],
      [/Hubungkan printer Bluetooth dulu/g, 'Please connect Bluetooth printer first'],
      [/Gagal mencetak:\s*/g, 'Failed to print: '],
      [/Karakteristik tulis ESC\/POS tidak ditemukan pada printer ini\./g, 'ESC/POS write characteristic not found on this printer.'],
      [/✅ Pesan tes berhasil terkirim ke Telegram!/g, '✅ Test message sent to Telegram!'],
      [/File Excel \(CSV\)\s+(.+?)\s+berhasil diunduh!/g, 'Excel (CSV) file for $1 downloaded!'],
      [/Backup penuh \(\.json\) berhasil diunduh!/g, 'Full backup (.json) downloaded!'],

      [/Hak akses menu\s+(\w+)\s+berhasil disimpan!?/gi, 'Menu access for $1 saved!'],
      [/Gagal menyimpan hak akses:\s*/gi, 'Failed to save menu access: '],
      [/Pilih file logo dulu/gi, 'Please choose a logo file first'],

      
      // General Error Prefixes
      [/^Gagal menyimpan:\s*/g, 'Failed to save: '],
      [/^Gagal menghapus:\s*/g, 'Failed to delete: '],
      [/^Gagal:\s*/g, 'Failed: '],

      // Master Harga 
      [/^Hanya Pemilik yang dapat mengakses Master Harga\.?$/i, 'Only the Owner can access Price Master.'],
      [/^Hanya Pemilik yang dapat menyimpan Master Harga\.?$/i, 'Only the Owner can save Price Master.'],
      [/^Hanya Pemilik yang dapat menghapus Master Harga\.?$/i, 'Only the Owner can delete Price Master.'],
      [/^Hanya Pemilik yang dapat menggunakan fitur ini\.?$/i, 'Only the Owner can use this feature.'],
      [/^Koneksi Supabase belum siap\.?$/i, 'Supabase connection is not ready.'],
      [/^Daftar preview kosong\.?$/i, 'Preview list is empty.'],
      [/^Item nota tidak terdeteksi\. Silakan isi manual di preview\.?$/i, 'No invoice items detected. Please enter manually in the preview.'],
      [/^Harga Jual untuk "(.+)" belum diisi\.?$/i, 'Selling price for "$1" has not been filled.'],
      [/^Gagal scan nota Gemini:\s*/i, 'Gemini invoice scan failed: '],
      [/^Gagal menyimpan sebagian data:\s*/i, 'Failed to save some data: '],
      [/^Gagal menghapus:\s*/i, 'Failed to delete: '],
      [/^Berhasil menyimpan (\d+) item ke Master Harga\.?$/i, 'Successfully saved $1 item(s) to Price Master.'],
      [/^Master "(.+)" dihapus!?$/i, 'Master "$1" deleted!'],
      [/^Nama barang \/ tipe baterai wajib diisi\.?$/i, 'Item name / battery type is required.'],
      [/^Hanya Pemilik yang dapat melihat Batch FIFO\.?$/i, 'Only the Owner can view FIFO Batches.'],
      [/^Harga berhasil disimpan\.?$/i, 'Price saved successfully.'],
    ];

    let out = msg;
    for (const [rgx, rep] of map) out = out.replace(rgx, rep);
    return out;
  }

  // Ekspos ke wrapper flash tunggal di blok bawah agar tidak double-wrap
  window.trFlash = trFlash;
})();

// === AUTO-TRANSLATE MODAL DINAMIS (Top-Up Kas Kecil, dll.) ===
(function () {
  const modalMap = {
    en: [
      [/ISI SALDO \/ TOP-UP KAS KECIL/gi, 'TOP-UP PETTY CASH BALANCE'],
      [/Nominal Isi Kas Kecil/g, 'Petty Cash Top-Up Amount'],
      [/Contoh:\s*1000000/g, 'e.g. 1000000'],
      [/Isi Ulang \/ Saldo Awal Kas Kecil/g, 'Top-Up / Opening Petty Cash Balance'],
      [/^Keterangan$/g, 'Description'],
      [/^Batal$/g, 'Cancel'],
      [/Simpan Saldo/g, 'Save Balance'],
      [/^300rb$/g, '300k'],
      [/^500rb$/g, '500k'],
      [/^1 Juta$/g, '1M'],
      [/^2 Juta$/g, '2M'],
      [/SERAH TERIMA & TTD PENGAMBILAN/gi, 'PICKUP HANDOVER & SIGNATURE'],
      [/No Servis:/g, 'Service No:'],
      [/Pelanggan:/g, 'Customer:'],
      [/Barang:/g, 'Item:'],
      [/\bLUNAS\b/g, 'PAID'],
      [/Nama Penerima Barang/g, 'Recipient Name'],
      [/Nama yang mengambil barang/g, 'Name of person picking up'],
      [/Tanda Tangan Penerima \(Goreskan di kotak bawah\)/g, 'Recipient Signature (Sign in the box below)'],
      [/Setelah disubmit, struk langsung dicetak & WA konfirmasi dikirim\./g, 'Once submitted, receipt will print & WA confirmation will be sent.'],
      [/Ulangi/g, 'Clear'],
      [/Konfirmasi, Cetak & WA/g, 'Confirm, Print & WA'],
      [/Cari cepat(\.\.\.|…)?/gi, 'Quick search...'],
      [/\bSemua \(/g, 'All ('],
      [/\bstok (\d+)/g, 'stock $1'],
      [/Foto Kondisi Unit \(Opsional, Maks\. 3 Foto\)/g, 'Unit Condition Photos (Optional, Max. 3 Photos)'],
      [/Foto 1 \(Depan\)/g, 'Photo 1 (Front)'],
      [/Foto 2 \(Belakang\)/g, 'Photo 2 (Back)'],
      [/Foto 3 \(Detail\)/g, 'Photo 3 (Detail)'],
      [/Mengunggah\.\.\./g, 'Uploading...'],
      [/Foto kondisi (\d+) tersimpan/g, 'Condition photo $1 saved'],
      [/Gagal upload foto:/g, 'Failed to upload photo:'],

    ],
    zh: [
      [/ISI SALDO \/ TOP-UP KAS KECIL/gi, '零用现金充值'],
      [/Nominal Isi Kas Kecil/g, '零用金充值金额'],
      [/Contoh:\s*1000000/g, '例如：1000000'],
      [/Isi Ulang \/ Saldo Awal Kas Kecil/g, '零用金充值 / 期初余额'],
      [/^Keterangan$/g, '说明'],
      [/^Batal$/g, '取消'],
      [/Simpan Saldo/g, '保存余额'],
      [/^300rb$/g, '30万'],
      [/^500rb$/g, '50万'],
      [/^1 Juta$/g, '100万'],
      [/^2 Juta$/g, '200万'],
      [/SERAH TERIMA & TTD PENGAMBILAN/gi, '取件交接与签名'],
      [/No Servis:/g, '工单号：'],
      [/Pelanggan:/g, '客户：'],
      [/Barang:/g, '物品：'],
      [/\bLUNAS\b/g, '已结清'],
      [/Nama Penerima Barang/g, '取件人姓名'],
      [/Nama yang mengambil barang/g, '请输入取件人姓名'],
      [/Tanda Tangan Penerima \(Goreskan di kotak bawah\)/g, '取件人签名（请在下方框内签名）'],
      [/Setelah disubmit, struk langsung dicetak & WA konfirmasi dikirim\./g, '提交后将自动打印小票并发送 WhatsApp 确认通知。'],
      [/Ulangi/g, '重签'],
      [/Konfirmasi, Cetak & WA/g, '确认、打印并发送 WA'],
      [/Cari cepat(\.\.\.|…)?/gi, '快速搜索...'],
      [/\bSemua \(/g, '全部 ('],
      [/\bstok (\d+)/g, '库存 $1'],
      [/Foto Kondisi Unit \(Opsional, Maks\. 3 Foto\)/g, '手表外观照片（可选，最多3张）'],
      [/Foto 1 \(Depan\)/g, '照片 1（正面）'],
      [/Foto 2 \(Belakang\)/g, '照片 2（背面）'],
      [/Foto 3 \(Detail\)/g, '照片 3（细节）'],
      [/Mengunggah\.\.\./g, '上传中...'],
      [/Foto kondisi (\d+) tersimpan/g, '外观照片 $1 已保存'],
      [/Gagal upload foto:/g, '照片上传失败：'],

    ]
  };

  function translateNode(root) {
    const lang = localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id';
    const rules = modalMap[lang];
    if (rules) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      let n;
      while ((n = walker.nextNode())) {
        let t = n.nodeValue;
        const orig = t;
        for (const [rgx, rep] of rules) t = t.replace(rgx, rep);
        if (t !== orig) n.nodeValue = t;
      }
      root.querySelectorAll('input, textarea').forEach(el => {
        if (el.placeholder) {
          let ph = el.placeholder;
          for (const [rgx, rep] of rules) ph = ph.replace(rgx, rep);
          el.placeholder = ph;
        }
        if (el.value) {
          let v = el.value;
          for (const [rgx, rep] of rules) v = v.replace(rgx, rep);
          if (v !== el.value) el.value = v;
        }
      });
    }
    if (typeof terapkanMataUangUI === 'function') terapkanMataUangUI();
  }

  new MutationObserver(muts => {
    for (const m of muts) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1 && node.tagName === 'DIV') {
          translateNode(node);
        }
      }
    }
  }).observe(document.body, { childList: true });
})();

// === AUTO-TRANSLATE QUICK-TEXT KELUHAN & KONDISI FISIK (ID <-> EN <-> ZH) ===
(function () {
  const quickDict = [
    // [Indonesia, English, Mandarin]
    ['Mati total', 'Dead / Not running', '手表停走'],
    ['Servis lengkap', 'Full overhaul', '全面保养'],
    ['Ganti baterai', 'Battery replacement', '更换电池'],
    ['Ganti kaca', 'Crystal replacement', '更换表镜'],
    ['Ganti tali', 'Strap replacement', '更换表带'],
    ['Potong rantai', 'Bracelet resize', '截表带'],
    ['Ganti springbar', 'Springbar replacement', '换生耳'],
    ['Kemasukan air', 'Water damage', '进水'],
    ['Berembun', 'Foggy / Moisture', '起雾'],
    ['Jalan lambat', 'Running slow', '走时偏慢'],
    ['Jalan cepat', 'Running fast', '走时偏快'],
    ['Crown lepas', 'Loose crown', '表冠脱落'],
    ['Jarum lepas', 'Loose hands', '指针脱落'],
    ['Polishing', 'Polishing', '抛光翻新'],

    // Kondisi Fisik
    ['Kaca Baret', 'Scratched Crystal', '表镜划痕'],
    ['Kaca Retak', 'Cracked Crystal', '表镜裂纹'],
    ['Kaca Pecah', 'Broken Crystal', '表镜破碎'],
    ['Casing Baret', 'Scratched Case', '表壳划痕'],
    ['Rantai Baret', 'Scratched Bracelet', '表带划痕'],
    ['Mesin Mati', 'Movement Dead', '机芯停走'],
    ['Mesin Berkarat', 'Rusted Movement', '机芯生锈'],
    ['Crown Hilang', 'Missing Crown', '表冠缺失'],
    ['Tanpa Tali', 'No Strap', '无表带'],
    ['Mulus', 'Good Condition', '外观完好']
  ];

  function trQuickText(root) {
    if (!root) return;
    const lang = localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id';
    const targetIdx = lang === 'en' ? 1 : (lang === 'zh' ? 2 : 0);

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.parentElement || ['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA'].includes(n.parentElement.tagName)) continue;
      let t = n.nodeValue;
      const orig = t;
      for (const row of quickDict) {
        const target = row[targetIdx];
        for (let i = 0; i < 3; i++) {
          if (i === targetIdx) continue;
          const esc = row[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const rgx = new RegExp(esc, 'gi');
          if (rgx.test(t)) t = t.replace(rgx, target);
        }
      }
      if (t !== orig) n.nodeValue = t;
    }
  }

  const area = document.getElementById('listServis') || document.body;
  new MutationObserver(() => trQuickText(area)).observe(area, { childList: true, subtree: true });

  // Ekspos ke wrapper terapkanBahasa tunggal di blok bawah agar tidak double-wrap
  window._trQuickTextServis = function () {
    trQuickText(document.getElementById('listServis') || document.body);
  };
})();

// === AUTO-TRANSLATE KARTU E-WARRANTY SEBELUM RENDER PNG ===
(function () {
  const cardDict = {
    en: [
      [/KARTU GARANSI SERVIS/gi, 'SERVICE E-WARRANTY CARD'],
      [/KARTU GARANSI BATERAI/gi, 'BATTERY E-WARRANTY CARD'],
      [/GARANSI SERVIS/gi, 'SERVICE WARRANTY'],
      [/GARANSI BATERAI/gi, 'BATTERY WARRANTY'],
      [/^Pelanggan$/g, 'Customer'],
      [/^Produk \/ Jam$/g, 'Product / Watch'],
      [/^Tanggal Mulai$/g, 'Start Date'],
      [/^Berlaku Sampai$/g, 'Valid Until']
    ],
    zh: [
      [/KARTU GARANSI SERVIS/gi, '手表维修电子保修卡'],
      [/KARTU GARANSI BATERAI/gi, '电池更换电子保修卡'],
      [/GARANSI SERVIS/gi, '维修保修'],
      [/GARANSI BATERAI/gi, '电池保修'],
      [/^Pelanggan$/g, '客户'],
      [/^Produk \/ Jam$/g, '商品 / 手表'],
      [/^Tanggal Mulai$/g, '开始日期'],
      [/^Berlaku Sampai$/g, '有效期至']
    ]
  };

  function patchHtml2Canvas() {
    if (typeof window.html2canvas !== 'function' || window.html2canvas.__i18nPatched) return;
    const _h2c = window.html2canvas;
    window.html2canvas = function (el, opts) {
      const lang = localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id';
      const rules = cardDict[lang];
      if (el && rules) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
        let n;
        while ((n = walker.nextNode())) {
          let t = n.nodeValue.trim();
          if (!t) continue;
          let out = n.nodeValue;
          for (const [rgx, rep] of rules) out = out.replace(rgx, rep);
          if (out !== n.nodeValue) n.nodeValue = out;
        }
      }
      return _h2c.call(this, el, opts);
    };
    window.html2canvas.__i18nPatched = true;
  }

  patchHtml2Canvas();
  window.addEventListener('load', patchHtml2Canvas);
})();

// === AUTO-TRANSLATE MODAL PELUNASAN & PREVIEW NOTA ===
(function () {
  const MAP_EN = [
    [/PELUNASAN SERVIS/g, 'SERVICE BALANCE PAYMENT'],
    [/\(SISA:/g, '(BALANCE:'],
    [/Metode Pembayaran/g, 'Payment Method'],
    [/^Tunai$/g, 'Cash'],
    [/Debit Bank Lain/g, 'Other Bank Debit'],
    [/Nominal Bayar/g, 'Payment Amount'],
    [/^Lanjutkan$/g, 'Continue'],
    [/Preview Nota \/ Struk/g, 'Receipt / Ticket Preview'],
    [/✕ Kembali/g, '✕ Back'],
    [/\bKlaim\s*\(/g, 'Claim ('],
    [/\bKeluhan:/g, 'Issue:'],
    [/\bBiaya:/g, 'Cost:'],
    [/Hitung Stok Fisik/g, 'Physical Stock Count'],
    [/Hitung barang di rak lalu isi jumlahnya di sini\./g, 'Count items on the shelf and enter the quantities here.'],
    [/Hasil ini hanya draft/g, 'This result is a draft only'],
    [/untuk dicocokkan Admin\/Pemilik — jumlahnya tidak langsung mengubah stok\./g, 'for Admin/Owner verification — quantities do not immediately change stock.'],
    [/^JAM$/g, 'WATCH'],
    [/^BATERAI$/g, 'BATTERY'],
    [/Kirim Hasil Hitung/g, 'Submit Count Result'],
    [/\bRIWAYAT:/gi, 'HISTORY:'],
    [/Belum ada riwayat\./g, 'No history yet.'],
    [/Memproses\.\.\./gi, 'Processing...'],
    [/Menyimpan\.\.\./gi, 'Saving...'],
    [/Status: Gagal menghubungkan/gi, 'Status: Connection failed'],
    [/Pop-up diblokir browser\. Izinkan pop-up untuk mencetak barcode\./gi, 'Pop-up blocked by browser. Allow pop-ups to print barcode.'],
    [/Periode Laba Rugi & Arus Kas:/g, 'Profit & Loss & Cash Flow Period:'],
    [/\(Neraca menampilkan posisi saat ini\)\./g, '(Balance Sheet shows current position).'],
    [/\bJanuari (\d{4})/g, 'January $1'],
    [/\bFebruari (\d{4})/g, 'February $1'],
    [/\bMaret (\d{4})/g, 'March $1'],
    [/\bMei (\d{4})/g, 'May $1'],
    [/\bJuni (\d{4})/g, 'June $1'],
    [/\bJuli (\d{4})/g, 'July $1'],
    [/\bAgustus (\d{4})/g, 'August $1'],
    [/\bOktober (\d{4})/g, 'October $1'],
    [/\bDesember (\d{4})/g, 'December $1'],
    [/Pilih Cepat \(Grid\)/g, 'Quick Select (Grid)'],
    [/Pilih Item/g, 'Select Item'],
    [/⚠️ Tipis/g, '⚠️ Low'],
    [/Tidak ada item cocok/g, 'No matching items'],
    [/Mengunggah foto ke Cloudinary\.\.\./g, 'Uploading photo to Cloudinary...'],
    [/Foto siap disimpan/g, 'Photo ready to save'],
    [/Gagal upload foto:/g, 'Failed to upload photo:'],
    [/Upload gagal/g, 'Upload failed'],
    [/Cari cepat\.\.\./gi, 'Quick search...'],
    [/\bSemua \(/g, 'All ('],
    [/\bstok (\d+)/g, 'stock $1'],
    [/Klaim dibatalkan: Kode klaim wajib diisi/g, 'Claim cancelled: Claim code is required'],
    [/Kode klaim tidak cocok/g, 'Invalid claim code'],
    [/Kuota klaim sudah habis/g, 'Claim quota exhausted'],
    [/Kode klaim valid! Sisa kuota:/g, 'Valid claim code! Remaining quota:'],
    [/Batas pengeluaran kas kecil harian \(Rp500\.000\) terlampaui\. Terpakai hari ini:/g, 'Daily petty cash expense limit (Rp500,000) exceeded. Used today:'],
    [/WA E-Warranty gagal terkirim via Fonnte \(fallback diblokir demi keamanan\)/g, 'E-Warranty WA failed to send via Fonnte (fallback blocked for security)'],
    [/ALERT KLAIM GARANSI \/ Rp 0/g, 'WARRANTY CLAIM / Rp 0 ALERT'],
    [/KLAIM PRODUK/g, 'PRODUCT CLAIM'],
    [/KLAIM SERVIS/g, 'SERVICE CLAIM'],
    [/SERVIS Rp 0/g, 'Rp 0 SERVICE'],
    [/Oleh:/g, 'By:'],
    [/Part\/Bat:/g, 'Parts/Batt:'],
    [/Tidak ada/g, 'None'],
    [/Keluhan:/g, 'Issue:'],
    [/KAS KECIL \(KELUAR\)/g, 'PETTY CASH (OUT)'],
    [/KAS KECIL \(MASUK\)/g, 'PETTY CASH (IN)'],
    [/Total keluar hari ini:/g, 'Total out today:'],
    [/Nominal:/g, 'Amount:'],
    [/Ket:/g, 'Note:'],

  ];

  const MAP_ZH = [
    [/PELUNASAN SERVIS/g, '维修余款结算'],
    [/\(SISA:/g, '（余款：'],
    [/Metode Pembayaran/g, '支付方式'],
    [/^Tunai$/g, '现金'],
    [/Debit Bank Lain/g, '其他银行借记卡'],
    [/Nominal Bayar/g, '支付金额'],
    [/^Lanjutkan$/g, '继续'],
    [/Preview Nota \/ Struk/g, '小票 / 工单预览'],
    [/✕ Kembali/g, '✕ 返回'],
    [/\bKlaim\s*\(/g, '保修索赔 ('],
    [/\bKeluhan:/g, '故障：'],
    [/\bBiaya:/g, '费用：'],
    [/Hitung Stok Fisik/g, '实物库存盘点'],
    [/Hitung barang di rak lalu isi jumlahnya di sini\./g, '清点货架上的商品并在此填入数量。'],
    [/Hasil ini hanya draft/g, '此结果仅为草稿'],
    [/untuk dicocokkan Admin\/Pemilik — jumlahnya tidak langsung mengubah stok\./g, '供管理员/店主核对 — 不会直接更改库存。'],
    [/^JAM$/g, '手表'],
    [/^BATERAI$/g, '电池'],
    [/Kirim Hasil Hitung/g, '提交盘点结果'],
    [/\bRIWAYAT:/gi, '历史记录：'],
    [/Belum ada riwayat\./g, '暂无历史记录。'],
    [/Memproses\.\.\./gi, '处理中...'],
    [/Menyimpan\.\.\./gi, '保存中...'],
    [/Status: Gagal menghubungkan/gi, '状态：连接失败'],
    [/Pop-up diblokir browser\. Izinkan pop-up untuk mencetak barcode\./gi, '浏览器拦截了弹窗。请允许弹窗以打印条形码。'],
    [/Periode Laba Rugi & Arus Kas:/g, '损益表及现金流量表期间：'],
    [/\(Neraca menampilkan posisi saat ini\)\./g, '（资产负债表显示当前累计位置）。'],
    [/\bJanuari (\d{4})/g, '$1年1月'],
    [/\bFebruari (\d{4})/g, '$1年2月'],
    [/\bMaret (\d{4})/g, '$1年3月'],
    [/\bApril (\d{4})/g, '$1年4月'],
    [/\bMei (\d{4})/g, '$1年5月'],
    [/\bJuni (\d{4})/g, '$1年6月'],
    [/\bJuli (\d{4})/g, '$1年7月'],
    [/\bAgustus (\d{4})/g, '$1年8月'],
    [/\bSeptember (\d{4})/g, '$1年9月'],
    [/\bOktober (\d{4})/g, '$1年10月'],
    [/\bNovember (\d{4})/g, '$1年11月'],
    [/\bDesember (\d{4})/g, '$1年12月'],
    [/Pilih Cepat \(Grid\)/g, '快速选择 (网格)'],
    [/Pilih Item/g, '选择项目'],
    [/⚠️ Tipis/g, '⚠️ 库存低'],
    [/Tidak ada item cocok/g, '没有匹配的项目'],
    [/Mengunggah foto ke Cloudinary\.\.\./g, '正在上传照片到 Cloudinary...'],
    [/Foto siap disimpan/g, '照片已准备好保存'],
    [/Gagal upload foto:/g, '照片上传失败：'],
    [/Upload gagal/g, '上传失败'],
    [/Cari cepat\.\.\./gi, '快速搜索...'],
    [/\bSemua \(/g, '全部 ('],
    [/\bstok (\d+)/g, '库存 $1'],
    [/Klaim dibatalkan: Kode klaim wajib diisi/g, '索赔已取消：必须填写索赔码'],
    [/Kode klaim tidak cocok/g, '索赔码不匹配'],
    [/Kuota klaim sudah habis/g, '索赔次数已用完'],
    [/Kode klaim valid! Sisa kuota:/g, '索赔码有效！剩余次数：'],
    [/Batas pengeluaran kas kecil harian \(Rp500\.000\) terlampaui\. Terpakai hari ini:/g, '已超出每日备用金支出限额（Rp500,000）。今日已用：'],
    [/WA E-Warranty gagal terkirim via Fonnte \(fallback diblokir demi keamanan\)/g, '电子保修单通过 Fonnte 发送 WhatsApp 失败（出于安全原因已阻止备用方式）'],
    [/ALERT KLAIM GARANSI \/ Rp 0/g, '保修索赔 / Rp 0 提醒'],
    [/KLAIM PRODUK/g, '产品保修索赔'],
    [/KLAIM SERVIS/g, '维修保修索赔'],
    [/SERVIS Rp 0/g, 'Rp 0 维修'],
    [/Oleh:/g, '操作员：'],
    [/Part\/Bat:/g, '配件/电池：'],
    [/Tidak ada/g, '无'],
    [/Keluhan:/g, '故障描述：'],
    [/KAS KECIL \(KELUAR\)/g, '备用金（支出）'],
    [/KAS KECIL \(MASUK\)/g, '备用金（收入）'],
    [/Total keluar hari ini:/g, '今日累计支出：'],
    [/Nominal:/g, '金额：'],
    [/Ket:/g, '备注：'],

  ];

    function applyRules(node, rules) {
    const orig = node.nodeValue;
    if (!orig || !/[a-zA-Z]/.test(orig)) return; // Lewati angka, spasi, & teks Mandarin
    let next = orig;
    for (let i = 0; i < rules.length; i++) {
      next = next.replace(rules[i][0], rules[i][1]);
    }
    if (next !== orig) node.nodeValue = next;
  }

  function translateNodes(root, rules) {
    if (!root) return;
    if (root.nodeType === 3) {
      applyRules(root, rules);
      return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const tag = n.parentNode && n.parentNode.nodeName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let node;
    while ((node = walker.nextNode())) applyRules(node, rules);
  }

  let queue = new Set();
  let scheduled = false;

  function flushQueue() {
    scheduled = false;
    const lang = localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || 'id';
    if (lang === 'id') { queue.clear(); return; }
    const rules = lang === 'zh' ? MAP_ZH : MAP_EN;

    const nodes = Array.from(queue);
    queue.clear();
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].isConnected) translateNodes(nodes[i], rules);
    }
  }

  const obs = new MutationObserver(muts => {
    for (let i = 0; i < muts.length; i++) {
      const added = muts[i].addedNodes;
      for (let j = 0; j < added.length; j++) {
        const n = added[j];
        if (n.nodeType === 1 || n.nodeType === 3) queue.add(n);
      }
    }
    if (queue.size && !scheduled) {
      scheduled = true;
      requestAnimationFrame(flushQueue);
    }
  });

  obs.observe(document.body, { childList: true, subtree: true });
  queue.add(document.body);
  flushQueue();
})();

  // === KAMUS LENGKAP POP-UP FLASH (EN & ZH) ===
(function () {
  const _prevTrFlash = typeof window.trFlash === 'function' ? window.trFlash : (s => s);

  const EXACT = {
    'Pilih rekening bank tujuan terlebih dahulu untuk transaksi non-tunai': ['Select a destination bank account first for non-cash transactions', '非现金交易请先选择收款银行账户'],
    'Pilih rekening bank terlebih dahulu': ['Select a bank account first', '请先选择银行账户'],
    'Nominal harus lebih dari 0': ['Amount must be greater than 0', '金额必须大于 0'],
    'Username dan password wajib diisi': ['Username and password are required', '用户名和密码为必填项'],
    'Akses ditolak.': ['Access denied.', '访问被拒绝。'],
    'Akses ditolak': ['Access denied', '访问被拒绝'],
    'Akses ditolak. Hanya Admin yang bisa mengubah produk.': ['Access denied. Only Admin can edit products.', '访问被拒绝。仅管理员可修改产品。'],
    'Akses ditolak. Hanya Admin/Pemilik yang bisa menghapus.': ['Access denied. Only Admin/Owner can delete.', '访问被拒绝。仅管理员/店主可删除。'],
    'Lengkapi kolom wajib': ['Please fill in all required fields', '请填写所有必填项'],
    'Harga/stok tidak boleh negatif': ['Price/stock cannot be negative', '价格/库存不能为负数'],
    'Barcode sudah dipakai produk lain': ['Barcode is already used by another product', '该条形码已被其他产品使用'],
    'Produk diperbarui': ['Product updated', '产品已更新'],
    'Produk baru ditambahkan': ['New product added', '已添加新产品'],
    'Hanya Pemilik yang bisa menghapus produk': ['Only Owner can delete products', '仅店主可删除产品'],
    'Dihapus': ['Deleted', '已删除'],
    'Data tidak valid': ['Invalid data', '数据无效'],
    'Item tidak ditemukan': ['Item not found', '未找到项目'],
    'Hutang tidak ditemukan / sudah lunas': ['Debt not found / already paid', '未找到欠款或已结清'],
    'Hutang dilunasi': ['Debt paid off', '欠款已结清'],
    'Pilih produk': ['Select a product', '请选择产品'],
    'Qty tidak valid': ['Invalid quantity', '数量无效'],
    'Stok tidak cukup': ['Insufficient stock', '库存不足'],
    'Stok tidak mencukupi!': ['Insufficient stock!', '库存不足！'],
    'Stok habis': ['Out of stock', '已售罄'],
    'Transaksi sedang diproses, mohon tunggu...': ['Processing transaction, please wait...', '正在处理交易，请稍候...'],
    'Keranjang kosong': ['Cart is empty', '购物车为空'],
    'Uang kurang': ['Insufficient payment', '支付金额不足'],
    'Transaksi berhasil': ['Transaction successful', '交易成功'],
    'Lengkapi Nama dan Produk': ['Please fill in Name and Product', '请填写姓名和产品'],
    'Kuota klaim garansi untuk nota ini sudah habis': ['Warranty claim quota for this ticket has been used up', '该维修单的保修索赔次数已用完'],
    'Kuota klaim garansi produk untuk nota ini sudah habis': ['Product warranty claim quota for this receipt has been used up', '该小票的产品保修索赔次数已用完'],
    'Jam berhasil ditambahkan ke list': ['Watch added to list', '手表已添加到列表'],
    'List kosong. Klik "Tambah Jam Ini ke List".': ['List is empty. Click "Add Watch to Ticket List".', '列表为空。请点击“添加此手表到列表”。'],
    'Semua servis berhasil disimpan!': ['All service tickets saved!', '所有维修单已保存！'],
    'Jalankan migrasi_perbaikan_keamanan.sql di Supabase terlebih dahulu.': ['Run migrasi_perbaikan_keamanan.sql in Supabase first.', '请先在 Supabase 运行安全迁移 SQL。'],
    'Servis sudah diambil, status tidak bisa diubah kembali.': ['Service already picked up, status cannot be changed.', '维修手表已取走，状态无法更改。'],
    'Lunasi sisa tagihan dulu sebelum jam diambil.': ['Please pay the remaining balance before pickup.', '取件前请先结清余款。'],
    'Servis dihapus & stok/kas dikembalikan secara atomik': ['Service deleted & stock/cash atomically restored', '维修单已删除，库存与现金已自动回滚'],
    'Tidak bisa diklaim': ['Cannot be claimed', '无法申请保修'],
    'Klaim dibatalkan': ['Claim cancelled', '索赔已取消'],
    'Tipe wajib': ['Type is required', '类型为必填项'],
    'Stok baterai berhasil ditambahkan': ['Battery stock added', '电池库存已添加'],
    'Data klaim terisi otomatis. Pastikan tipe baterai lalu klik tambah ke list.': ['Claim data auto-filled. Verify battery type then click Add to List.', '索赔信息已自动填充。请确认电池型号后点击添加到列表。'],
    'Isi Nama Produk / Jam terlebih dahulu!': ['Enter Product / Watch Name first!', '请先填写产品/手表名称！'],
    'Pilih Tipe Baterai terlebih dahulu!': ['Select Battery Type first!', '请先选择电池型号！'],
    'Pilih tipe baterai terlebih dahulu': ['Select battery type first', '请先选择电池型号'],
    'Data baterai tidak ditemukan!': ['Battery data not found!', '未找到电池数据！'],
    'Data baterai tidak ditemukan': ['Battery data not found', '未找到电池数据'],
    'Stok baterai habis!': ['Battery out of stock!', '电池已售罄！'],
    'Stok baterai tidak mencukupi!': ['Insufficient battery stock!', '电池库存不足！'],
    'Baterai berhasil ditambahkan ke list': ['Battery added to list', '电池已添加到列表'],
    'Nama Pelanggan wajib diisi': ['Customer Name is required', '客户姓名为必填项'],
    'Keranjang baterai masih kosong': ['Battery cart is empty', '电池购物车为空'],
    'Hanya Pemilik yang bisa menghapus': ['Only Owner can delete', '仅店主可删除'],
    'Data baterai diperbarui': ['Battery data updated', '电池数据已更新'],
    'Tipe baterai dihapus': ['Battery type deleted', '电池型号已删除'],
    'Lengkapi nominal & keterangan': ['Please fill in amount & description', '请填写金额和说明'],
    'Nominal tidak valid': ['Invalid amount', '金额无效'],
    'Kas dicatat': ['Cash entry recorded', '现金记录已保存'],
    'Nama bank wajib': ['Bank name is required', '银行名称为必填项'],
    'Rekening ditambahkan': ['Bank account added', '银行账户已添加'],
    'Saldo Awal berhasil diperbarui': ['Opening balance updated', '期初余额已更新'],
    'Rekening berhasil dihapus': ['Bank account deleted', '银行账户已删除'],
    'Rekonsiliasi selesai. Saldo sudah sesuai 100%.': ['Reconciliation complete. Balance matches 100%.', '对账完成。余额 100% 一致。'],
    'Alasan penyesuaian wajib diisi': ['Adjustment reason is required', '调整原因为必填项'],
    'Nominal harus antara Rp1 - Rp500.000': ['Amount must be between Rp1 - Rp500,000', '金额必须在 Rp1 - Rp500,000 之间'],
    'Keterangan wajib diisi': ['Description is required', '说明为必填项'],
    'Kas kecil dicatat': ['Petty cash recorded', '零用现金已记录'],
    'Hanya Pemilik yang bisa menghapus transaksi penjualan': ['Only Owner can delete sales transactions', '仅店主可删除销售记录'],
    'Transaksi penjualan dihapus, stok dikembalikan': ['Sales transaction deleted, stock restored', '销售记录已删除，库存已恢复'],
    'Transaksi kas berhasil dihapus': ['Cash transaction deleted', '现金记录已删除'],
    'Hanya Pemilik yang bisa mengubah pengaturan.': ['Only Owner can change settings.', '仅店主可修改设置。'],
    '🖨️ Mengirim struk ke Printer Bluetooth (RawBT)...': ['🖨️ Sending receipt to Bluetooth Printer (RawBT)...', '🖨️ 正在发送小票至蓝牙打印机 (RawBT)...'],
    '🖨️ Struk dicetak via Bluetooth': ['🖨️ Receipt printed via Bluetooth', '🖨️ 小票已通过蓝牙打印'],
    'Print sistem tidak tersedia di perangkat ini. Gunakan tombol Bluetooth (RawBT).': ['System print unavailable on this device. Use Bluetooth (RawBT).', '此设备不支持系统打印，请使用蓝牙 (RawBT)。'],
    'Catatan audit wajib diisi': ['Audit notes are required', '盘点备注为必填项'],
    'Belum ada stok fisik yang diisi': ['No physical stock entered yet', '尚未填写实际库存'],
    'Pilih foto produk terlebih dahulu': ['Select a product photo first', '请先选择产品照片'],
    'Library OCR belum dimuat': ['OCR library not loaded yet', 'OCR 组件尚未加载'],
    'Memproses gambar dengan AI...': ['Processing image with AI...', '正在使用 AI 处理图片...'],
    'AI tidak menemukan teks.': ['AI found no text.', 'AI 未识别到文字。'],
    'AI berhasil membaca teks!': ['AI read text successfully!', 'AI 文字识别成功！'],
    'Gagal memproses gambar': ['Failed to process image', '图片处理失败'],
    'Library html2canvas belum dimuat': ['html2canvas library not loaded yet', 'html2canvas 组件尚未加载'],
    'Garansi servis tidak valid': ['Invalid service warranty', '维修保修无效'],
    'Data baterai tidak valid': ['Invalid battery data', '电池数据无效'],
    'Membuat kartu digital...': ['Generating digital card...', '正在生成电子保修卡...'],
    'Kartu digital berhasil dibuat!': ['Digital card created!', '电子保修卡生成成功！'],
    'Gagal membuat gambar': ['Failed to generate image', '生成图片失败'],
    '📤 Mengirim pesan WA via API...': ['📤 Sending WhatsApp message via API...', '📤 正在通过 API 发送 WhatsApp 消息...'],
    '✅ Pesan WA terkirim otomatis via API!': ['✅ WhatsApp message sent automatically via API!', '✅ WhatsApp 消息已通过 API 自动发送！'],
    'Isi No WA Toko di menu Setting terlebih dahulu': ['Set Store WhatsApp number in Settings first', '请先在设置中填写店铺 WhatsApp 号码'],
    'Belum ada garansi': ['No warranty yet', '暂无保修'],
    'Pelanggan dihapus': ['Customer deleted', '客户已删除'],
    'Sparepart baru ditambahkan': ['New spare part added', '已添加新配件'],
    'Sparepart diperbarui': ['Spare part updated', '配件已更新'],
    'Sparepart dihapus': ['Spare part deleted', '配件已删除'],
    'Gagal menghapus! Sparepart ini mungkin sudah dipakai di transaksi servis.': ['Delete failed! This spare part may be used in a service ticket.', '删除失败！该配件可能已在维修单中使用。'],
    'Nama wajib diisi': ['Name is required', '名称为必填项'],
    'Disimpan': ['Saved', '已保存'],
    'Nota ini tidak bisa diklaim (kuota habis atau tidak ada garansi)': ['This ticket cannot be claimed (quota used up or no warranty)', '此单据无法索赔（次数已用完或无保修）'],
    'Mode klaim garansi produk aktif. Isi keluhan lalu "Tambah Jam Ini ke List".': ['Product warranty claim mode active. Enter issue then click "Add Watch to Ticket List".', '产品保修索赔模式已开启。请填写故障后点击“添加此手表到列表”。'],
    'Isi dulu minimal 1 jumlah barang': ['Enter at least 1 item quantity first', '请先填写至少 1 件商品数量'],
    'Tambahkan supplier dulu di bagian atas halaman ini': ['Add a supplier at the top of this page first', '请先在页面顶部添加供应商'],
    'Pilih minimal 1 barang': ['Select at least 1 item', '请至少选择 1 件商品'],
    'Qty harus minimal 1': ['Quantity must be at least 1', '数量至少为 1'],
    'Hanya Pemilik yang bisa mengatur daftar beban': ['Only Owner can manage expenses', '仅店主可管理费用列表'],
    'Nama beban wajib diisi': ['Expense name is required', '费用名称为必填项'],
    'Tanggal jatuh tempo harus 1-31': ['Due date must be between 1-31', '到期日必须在 1-31 之间'],
    'Beban tetap ditambahkan': ['Fixed expense added', '已添加固定费用'],
    'Hanya Pemilik yang bisa mengubah beban': ['Only Owner can edit expenses', '仅店主可修改费用'],
    'Nominal / tanggal tidak valid': ['Invalid amount / date', '金额或日期无效'],
    'Beban diperbarui': ['Expense updated', '费用已更新'],
    'Hanya Pemilik yang bisa menghapus beban': ['Only Owner can delete expenses', '仅店主可删除费用'],
    'Beban dihapus dari daftar': ['Expense removed from list', '费用已从列表中删除'],
    'Hanya Pemilik yang bisa mengubah logo': ['Only Owner can change logo', '仅店主可更改标志'],
    'File logo tidak valid (harus PNG/JPEG/WEBP)': ['Invalid logo file (must be PNG/JPEG/WEBP)', '标志文件无效（须为 PNG/JPEG/WEBP）'],
    'Logo terlalu besar, gunakan gambar yang lebih sederhana': ['Logo is too large, use a simpler image', '标志文件过大，请使用更简洁的图片'],
    'Pilih file logo dulu': ['Select a logo file first', '请先选择标志文件'],
    'Khusus Pemilik': ['Owner only', '仅限店主'],
    'Sedang mode klaim garansi (jasa otomatis Rp 0)': ['Warranty claim mode active (service fee auto Rp 0)', '保修索赔模式（维修费自动为 0）'],
    'Hanya Pemilik yang bisa menghapus riwayat audit': ['Only Owner can delete audit history', '仅店主可删除盘点记录'],
    'Riwayat audit berhasil dihapus': ['Audit history deleted', '盘点记录已删除'],
    'Produk tidak ditemukan': ['Product not found', '未找到产品'],
    'Hanya Admin/Pemilik yang bisa mengisi saldo kas kecil': ['Only Admin/Owner can top up petty cash', '仅管理员/店主可充值零用现金'],
    'Masukkan jumlah uang tunai fisik di laci': ['Enter physical cash amount in drawer', '请输入抽屉内的实际现金金额'],
    'Laporan Tutup Kasir berhasil dicatat!': ['Shift closing report recorded!', '收银交班报表已记录！'],
    'Isi No WA Toko di Setting dulu untuk kirim laporan WA': ['Set Store WhatsApp number in Settings first to send report', '请先在设置中填写店铺 WhatsApp 号码以发送报表'],
    'Hanya Pemilik yang bisa mengekspor backup data': ['Only Owner can export backup data', '仅店主可导出备份数据'],
    'Hanya Pemilik yang bisa mengunduh backup penuh': ['Only Owner can download full backup', '仅店主可下载完整备份'],
    'Backup penuh (.json) berhasil diunduh!': ['Full backup (.json) downloaded!', '完整备份 (.json) 已下载！'],
    'Mode Bluetooth APK (RawBT) diaktifkan! Pastikan aplikasi RawBT sudah terpasang & terhubung ke printer.': ['Bluetooth APK (RawBT) mode enabled! Ensure RawBT app is installed & connected.', '蓝牙 APK (RawBT) 模式已开启！请确保已安装并连接 RawBT 打印机。'],
    'Printer Bluetooth terhubung!': ['Bluetooth printer connected!', '蓝牙打印机已连接！'],
    'Hubungkan printer Bluetooth dulu': ['Connect Bluetooth printer first', '请先连接蓝牙打印机'],
    '✅ Tes cetak dikirim ke printer!': ['✅ Test print sent to printer!', '✅ 测试打印已发送至打印机！'],
    'Pengaturan WhatsApp API disimpan & disinkronkan!': ['WhatsApp API settings saved & synced!', 'WhatsApp API 设置已保存并同步！'],
    'Isi No WA Toko di Identitas Toko dulu': ['Fill in Store WhatsApp in Store Identity first', '请先在店铺信息中填写 WhatsApp 号码'],
    'Nama penerima wajib diisi': ['Recipient name is required', '领取人姓名为必填项'],
    'Pelanggan wajib tanda tangan di kotak terlebih dahulu': ['Customer must sign in the box first', '客户必须先在签名框内签名'],
    '✅ Servis resmi diambil! Mencetak struk & mengirim WA...': ['✅ Service picked up! Printing receipt & sending WA...', '✅ 维修已取件！正在打印小票并发送 WhatsApp...'],
    'Pengaturan Telegram Bot disimpan!': ['Telegram Bot settings saved!', 'Telegram 机器人设置已保存！'],
    'Isi Bot Token dan Chat ID terlebih dahulu': ['Enter Bot Token and Chat ID first', '请先填写 Bot Token 和 Chat ID'],
    '✅ Pesan tes berhasil terkirim ke Telegram!': ['✅ Test message sent to Telegram!', '✅ 测试消息已发送至 Telegram！'],
    'Gagal kirim Telegram. Cek Bot Token & Chat ID.': ['Failed to send Telegram. Check Bot Token & Chat ID.', '发送 Telegram 失败，请检查 Bot Token 和 Chat ID。'],
    'Anda sudah Absen Masuk hari ini!': ['You have already clocked in today!', '您今天已经打过上班卡了！'],
    '✅ Absen Masuk berhasil dicatat!': ['✅ Clock-in recorded!', '✅ 上班打卡成功！'],
    'Anda belum Absen Masuk hari ini!': ['You have not clocked in today!', '您今天尚未打上班卡！'],
    'Anda sudah Absen Pulang hari ini!': ['You have already clocked out today!', '您今天已经打过下班卡了！'],
    '✅ Absen Pulang berhasil dicatat!': ['✅ Clock-out recorded!', '✅ 下班打卡成功！'],
    'Nama tidak boleh kosong': ['Name cannot be empty', '名称不能为空'],
    'Hanya Pemilik yang bisa mengubah hak akses.': ['Only Owner can change access permissions.', '仅店主可修改权限。'],
    '📷 Foto Produk': ['📷 Product Photo', '📷 产品图片'],
    'Fitur simpan PDF tidak didukung langsung di perangkat ini. Gunakan tautan Nota Digital via WA.': ['Direct PDF save is not supported on this device. Use the Digital Receipt link via WA.', '此设备不支持直接保存 PDF。请通过 WhatsApp 使用电子收据链接。'],
    'Mode klaim garansi produk aktif. Isi keluhan lalu "Tambah Jam Ini ke List".': ['Product warranty claim mode active. Fill in the issue then click "Add Watch to List".', '产品保修索赔模式已开启。请填写故障说明，然后点击“添加此手表到列表”。'],
    'Produk ini sudah ada di Master Harga': ['This product already exists in Master Price', '该产品已存在于主价格表中'],
    'Spare Part ini sudah ada di Master Harga': ['This spare part already exists in Master Price', '该配件已存在于主价格表中'],
    'Isi nama aset dan harga beli.': ['Please fill in asset name and purchase price.', '请填写资产名称和采购价格。'],
    'Aset tetap disimpan.': ['Fixed asset saved.', '固定资产已保存。'],
    'Isi nominal lebih dari 0.': ['Please enter an amount greater than 0.', '请输入大于 0 的金额。'],
    'Transaksi ekuitas disimpan.': ['Equity transaction saved.', '权益交易已保存。'],
    'Scan Teks AI pada foto produk dinonaktifkan.': ['AI text scan on product photos is disabled.', '产品照片的 AI 文字扫描已禁用。'],
    'Isi Merek/Tipe Jam untuk baterai bergaransi': ['Fill in Watch Brand/Model for warranty battery', '请填写保修电池的手表品牌/型号']
  };

  const REGEX_RULES = [
    // Prefix error / status dinamis
    [/^Gagal menyimpan produk:\s*/i, 'Failed to save product: ', '保存产品失败：'],
    [/^Gagal menghapus \(produk mungkin sudah ada di transaksi\):\s*/i, 'Delete failed (product may exist in transactions): ', '删除失败（产品可能已关联交易）：'],
    [/^Gagal menghapus \(mungkin sudah dipakai di transaksi\):\s*/i, 'Delete failed (may be used in transactions): ', '删除失败（可能已关联交易）：'],
    [/^Gagal restock:\s*/i, 'Restock failed: ', '补货失败：'],
    [/^Gagal melunasi hutang:\s*/i, 'Failed to pay debt: ', '结清欠款失败：'],
    [/^Transaksi tersimpan, tapi baterai gratis gagal dicatat:\s*/i, 'Transaction saved, but free battery failed to record: ', '交易已保存，但免费电池记录失败：'],
    [/^Transaksi tersimpan, tetapi struk gagal dicetak:\s*/i, 'Transaction saved, but receipt print failed: ', '交易已保存，但打印小票失败：'],
    [/^Gagal scan AI:\s*/i, 'AI scan failed: ', 'AI 扫描失败：'],
    [/^Gagal scan nota Gemini:\s*/i, 'Gemini receipt scan failed: ', 'Gemini 单据扫描失败：'],
    [/^Gagal upload foto:\s*/i, 'Photo upload failed: ', '照片上传失败：'],
    [/^Gagal menambah master:\s*/i, 'Failed to add master item: ', '添加主数据失败：'],
    [/^Gagal update harga:\s*/i, 'Failed to update price: ', '更新价格失败：'],
    [/^Gagal menyimpan sebagian data:\s*/i, 'Failed to save some data: ', '部分数据保存失败：'],
    [/^Servis tersimpan, tetapi nota gagal dicetak:\s*/i, 'Service saved, but ticket print failed: ', '维修单已保存，但打印失败：'],
    [/^Data tersimpan, tetapi struk gagal dicetak:\s*/i, 'Data saved, but receipt print failed: ', '数据已保存，但打印小票失败：'],
    [/^Gagal melunasi:\s*/i, 'Payment failed: ', '结算失败：'],
    [/^Gagal ubah status:\s*/i, 'Failed to update status: ', '更新状态失败：'],
    [/^Gagal menghapus:\s*/i, 'Delete failed: ', '删除失败：'],
    [/^Gagal menyimpan:\s*/i, 'Save failed: ', '保存失败：'],
    [/^Gagal mengirim ke RawBT:\s*/i, 'Failed to send to RawBT: ', '发送至 RawBT 失败：'],
    [/^Gagal audit:\s*/i, 'Audit failed: ', '盘点失败：'],
    [/^Gagal menyimpan barcode untuk (.+?):\s*/i, 'Failed to save barcode for $1: ', '保存 $1 的条形码失败：'],
    [/^Gagal menyimpan barcode:\s*/i, 'Failed to save barcode: ', '保存条形码失败：'],
    [/^Gagal mengirim:\s*/i, 'Failed to send: ', '发送失败：'],
    [/^Gagal menyimpan pembelian:\s*/i, 'Failed to save purchase: ', '保存采购记录失败：'],
    [/^Gagal menyimpan logo:\s*/i, 'Failed to save logo: ', '保存标志失败：'],
    [/^Gagal menghapus riwayat audit:\s*/i, 'Failed to delete audit history: ', '删除盘点记录失败：'],
    [/^Gagal menjual baterai eceran:\s*/i, 'Failed to sell retail battery: ', '零售电池销售失败：'],
    [/^Gagal mengisi kas kecil:\s*/i, 'Failed to top up petty cash: ', '充值零用现金失败：'],
    [/^Gagal menyimpan tutup kasir:\s*/i, 'Failed to save shift closing: ', '保存交班报表失败：'],
    [/^Gagal konek Bluetooth:\s*/i, 'Bluetooth connection failed: ', '蓝牙连接失败：'],
    [/^Gagal mencetak:\s*/i, 'Print failed: ', '打印失败：'],
    [/^Gagal menyimpan bukti pengambilan:\s*/i, 'Failed to save pickup proof: ', '保存取件凭证失败：'],
    [/^Error Telegram:\s*/i, 'Telegram Error: ', 'Telegram 错误：'],
    [/^Gagal absen masuk \(pastikan SQL migrasi karyawan sudah dijalankan\):\s*/i, 'Clock-in failed (ensure employee migration SQL is run): ', '上班打卡失败（请确保已运行员工迁移 SQL）：'],
    [/^Gagal absen pulang:\s*/i, 'Clock-out failed: ', '下班打卡失败：'],
    [/^Gagal mengubah status:\s*/i, 'Failed to change status: ', '更改状态失败：'],
    [/^Gagal menyimpan hak akses:\s*/i, 'Failed to save permissions: ', '保存权限失败：'],
    [/^Gagal:\s*/i, 'Failed: ', '失败：'],

    // Pesan dengan variabel di tengah
    [/^Stok (.+?) berhasil ditambahkan \(Total: (.+?)\)$/i, 'Stock for $1 added (Total: $2)', '已添加 $1 库存（总计：$2）'],
    [/^Stok (.+?) ditambahkan \(Total: (.+?)\)$/i, 'Stock for $1 added (Total: $2)', '已添加 $1 库存（总计：$2）'],
    [/^Berhasil restock (\d+) (.+)$/i, 'Restocked $1 $2', '成功补货 $1 件 $2'],
    [/^Poin melebihi batas \(maksimal (.+?) poin\)$/i, 'Points exceed limit (max $1 pts)', '积分超出上限（最多 $1 分）'],
    [/^Status menjadi (.+)$/i, 'Status updated to $1', '状态已更新为 $1'],
    [/^Rekonsiliasi berhasil\. Saldo disesuaikan (.+)$/i, 'Reconciliation complete. Balance adjusted by $1', '对账完成。余额已调整 $1'],
    [/^Audit selesai\. (\d+) barang disesuaikan\.$/i, 'Audit complete. $1 item(s) adjusted.', '盘点完成。已调整 $1 件商品。'],
    [/^❌ Produk dengan barcode \[(.+?)\] tidak terdaftar!$/i, '❌ Product with barcode [$1] is not registered!', '❌ 条形码 [$1] 未登记！'],
    [/^❌ Stok (.+?) habis!$/i, '❌ $1 is out of stock!', '❌ $1 已售罄！'],
    [/^✅ (.+?) dimasukkan ke keranjang$/i, '✅ $1 added to cart', '✅ $1 已加入购物车'],
    [/^✅ (.+?) ditambahkan$/i, '✅ $1 added', '✅ 已添加 $1'],
    [/^Hasil hitung (\d+) barang terkirim ke Admin\/Pemilik$/i, 'Count result for $1 item(s) sent to Admin/Owner', '已将 $1 件商品的盘点结果发送给管理员/店主'],
    [/^Pembelian (.+?) dari (.+?) tersimpan \((.+?)\)$/i, 'Purchase $1 from $2 saved ($3)', '从 $2 采购 $1 已保存（$3）'],
    [/^(.+?) bulan ini dibayar (.+)$/i, '$1 paid this month: $2', '本月已支付 $1：$2'],
    [/^Terisi: (.+?) \((.+?)\)\. Tinggal klik Simpan Kas Kecil\.$/i, 'Filled: $1 ($2). Click Save Petty Cash.', '已填入：$1（$2）。请点击保存零用现金。'],
    [/^Stok baterai (.+?) tidak cukup \(sisa (.+?)\)$/i, 'Battery $1 stock insufficient (left: $2)', '电池 $1 库存不足（剩余 $2）'],
    [/^Baterai eceran (.+?) x(\d+) terjual \((.+?)\)$/i, 'Retail battery $1 x$2 sold ($3)', '零售电池 $1 x$2 已售出（$3）'],
    [/^Stok (.+?) tidak mencukupi \(maks (.+?)\)$/i, 'Insufficient stock for $1 (max $2)', '$1 库存不足（最多 $2）'],
    [/^Stok (.+?) hanya (.+)$/i, 'Only $2 left in stock for $1', '$1 仅剩 $2 件库存'],
    [/^Saldo kas kecil berhasil ditambah (.+)$/i, 'Petty cash topped up by $1', '零用现金已充值 $1'],
    [/^File Excel \(CSV\) (.+?) berhasil diunduh!$/i, 'Excel (CSV) file $1 downloaded!', 'Excel (CSV) 文件 $1 已下载！'],
    [/^Status (.+?) diubah menjadi (AKTIF|NONAKTIF)$/i, 'Status of $1 changed to $2', '$1 的状态已更改为 $2'],
    [/^Hak akses menu (.+?) berhasil disimpan!$/i, 'Menu permissions for $1 saved!', '$1 的菜单权限已保存！'],
    [/^✅ Kode klaim valid! Sisa kuota: (.+)$/i, '✅ Claim code valid! Remaining quota: $1', '✅ 兑换码有效！剩余额度：$1'],
    [/^Batas pengeluaran kas kecil harian \(Rp500\.000\) terlampaui\. Terpakai hari ini: (.+)$/i, 'Daily petty cash limit (Rp500,000) exceeded. Used today: $1', '已超过每日零用现金限额（Rp500,000）。今日已用：$1'],
    [/^Hasil hitung (\d+) barang terkirim ke Pemilik$/i, 'Count result for $1 item(s) sent to Owner', '已将 $1 件商品的盘点结果发送给店主'],
    [/^Master "(.+?)" berhasil ditambahkan!$/i, 'Master "$1" added successfully!', '主数据“$1”添加成功！'],
    [/^Master "(.+?)" dihapus!$/i, 'Master "$1" deleted!', '主数据“$1”已删除！'],
    [/^Harga Jual untuk "(.+?)" belum diisi\.$/i, 'Selling price for "$1" is not filled in.', '“$1”的售价尚未填写。'],
    [/^Berhasil menyimpan (\d+) item ke Master Harga\.$/i, 'Successfully saved $1 item(s) to Master Price.', '成功保存 $1 项到主价格表。'],
    [/^Stok tidak cukup \(sisa (.+?)\)$/i, 'Insufficient stock (remaining $1)', '库存不足（剩余 $1）'],
    [/^Stok spare part tidak cukup \(sisa (.+?)\)$/i, 'Insufficient spare part stock (remaining $1)', '配件库存不足（剩余 $1）'],
    [/^Foto kondisi (\d+) tersimpan$/i, 'Condition photo $1 saved', '状态照片 $1 已保存']
  ];

  window.trFlash = function (msg) {
    if (typeof msg !== 'string') return msg;
    let lang = (localStorage.getItem('ta_lang') || localStorage.getItem('horopos_lang') || '').toLowerCase();
    if (lang !== 'en' && lang !== 'zh' && lang !== 'id') {
      lang = '';
      for (const k of Object.keys(localStorage)) {
        if (/lang|bahasa/i.test(k)) {
          const v = (localStorage.getItem(k) || '').toLowerCase();
          if (v === 'en' || v === 'zh' || v === 'id') { lang = v; break; }
        }
      }
    }
    if (!lang) {
      const txt = document.body ? document.body.innerText : '';
      if (txt.includes('Main Menu') || txt.includes('Large Text')) lang = 'en';
      else if (/[\u4e00-\u9fff]{2,}/.test(txt)) lang = 'zh';
      else lang = 'id';
    }
    if (lang === 'id') return msg;
    const idx = lang === 'zh' ? 1 : 0;

    if (EXACT[msg]) return EXACT[msg][idx];

    for (const [rgx, enRep, zhRep] of REGEX_RULES) {
      if (rgx.test(msg)) return msg.replace(rgx, idx === 1 ? zhRep : enRep);
    }

    return _prevTrFlash(msg);
  };

  if (typeof window.flash === 'function' && !window.flash.__trWrapped) {
    const _origFlash = window.flash;
    const wrappedFlash = function (msg, ...rest) {
      return _origFlash.call(this, window.trFlash(msg), ...rest);
    };
    wrappedFlash.__trWrapped = true;
    window.flash = wrappedFlash;
  }
})();

// === PATCH KAMUS TAMBAHAN UI & AUDIT LOG (ID / EN / ZH) ===
(function () {
  if (window._i18nExtraPatchInit) return;
  window._i18nExtraPatchInit = true;

  const EXACT_MAP = [
    ['No. Faktur / Nota Supplier', 'Supplier Invoice / Receipt No.', '供应商发票/单据号'],
    ['Lunas (bayar sekarang)', 'Paid (pay now)', '已付清（立即付款）'],
    ['Hutang (bayar nanti)', 'Credit / Debt (pay later)', '赊账（稍后付款）'],
    ['Metode bayar', 'Payment Method', '支付方式'],
    ['+ Tambah Barang', '+ Add Item', '+ 添加商品'],
    ['Simpan Pembelian', 'Save Purchase', '保存采购单'],
    ['Biaya Bank (MDR)', 'Bank Fees (MDR)', '银行手续费 (MDR)'],
    ['Total Biaya Servis', 'Total Service Cost', '维修总费用'],
    ['TOTAL BAYAR', 'TOTAL DUE', '应付总额'],
    ['PRODUK', 'PRODUCT', '商品'],
    ['👤 Kasir', '👤 Cashier', '👤 收银员'],
    ['Harga Modal', 'Cost Price', '成本价'],
    ['Harga Jual', 'Selling Price', '售价'],
    ['Simpan', 'Save', '保存'],
    ['Barang yang dibeli', 'Purchased Items', '采购商品'],
    [
      'Barang yang belum terdaftar harus dibuat dulu di menu Produk / Sparepart / Baterai (stock 0). Stok & harga modal rata-rata diperbarui otomatis.',
      'Unregistered items must first be created in the Products / Spare Parts / Batteries menu (stock 0). Stock & average cost price are updated automatically.',
      '未登记的商品需先在商品 / 配件 / 电池菜单中创建（库存为 0）。库存与平均成本价将自动更新。'
    ]
  ];

  const REGEX_EN = [
    [/(Harga)\s*:/gi, 'Price:'],
    [/—\s*sisa\b/gi, '— remaining'],
    [/\(pemilik\/admin\/kasir\)\./gi, '(owner/admin/cashier).'],
    [/Update stok_baterai/gi, 'Updated battery stock'],
    [/\bModal\s+Rp/gi, 'Cost Rp'],
    [/Deleted master produk:/gi, 'Deleted master product:'],
    [/Entry keluar\s*-/gi, 'Cash out -'],
    [/Entry masuk\s*-/gi, 'Cash in -'],
    [/\(masuk\s+Rp/gi, '(in Rp'],
    [/\(keluar\s+Rp/gi, '(out Rp'],
    [/Ganti Baterai\s*\((\d+)\s*item\)/gi, 'Battery Replacement ($1 item)'],
    [/DP Servis\s*\((\d+)\s*Jam\)/gi, 'Service Deposit ($1 watch)'],
    [/Mengubah aturan garansi servis & baterai/gi, 'Updated service & battery warranty rules'],
    [/Mengubah pengaturan MDR/gi, 'Updated MDR settings'],
    [/Pelunasan\s+(\S+)\s+sebesar\s+(Rp\s*[\d.,]+)\s+via\s+tunai\s*\(sisa:\s*(Rp\s*[\d.,]+)\)/gi, 'Settled $1 of $2 via cash (remaining: $3)'],
    [/Pelunasan\s+(\S+)\s+sebesar\s+(Rp\s*[\d.,]+)\s+via\s+([^\s(]+)\s*\(sisa:\s*(Rp\s*[\d.,]+)\)/gi, 'Settled $1 of $2 via $3 (remaining: $4)'],
    [/Menghapus servis\s+([^\s]+)\s+\((.+?)\)/gi, 'Deleted service $1 ($2)'],
    
    // Quote Approval & Role Pelanggan
    [/\(pelanggan\)/gi, '(customer)'],
    [/Buat estimasi servis\s+(\S+)\s+\((.+?)\)\s+sebesar\s+(Rp\s*[\d.,]+)/gi, 'Created service quote $1 ($2) for $3'],
    [/Pelanggan menyetujui estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, 'Customer approved quote $1 ($2) $3'],
    [/Pelanggan menolak estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, 'Customer declined quote $1 ($2) $3'],
    [/ACC langsung di toko untuk estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, 'Approved quote in-store for $1 ($2) $3'],
    [/\|\s*Catatan:\s*/gi, '| Note: '],
    [/Menghapus servis\s+([^\s]+)\s+\((.+?)\)/gi, 'Deleted service $1 ($2)'],
     // Setting & Aturan Toko (Tambahan)
    [/Mengubah aturan diskon/gi, 'Updated discount rules'],
    [/Mengubah pengaturan MDR/gi, 'Updated MDR settings'],
    [/Mengubah aturan garansi/gi, 'Updated warranty rules'],
    [/Mengubah syarat\s*(&|dan)\s*ketentuan/gi, 'Updated terms & conditions'],
    [/Mengubah pengaturan WhatsApp/gi, 'Updated WhatsApp settings'],
    [/Mengubah pengaturan Telegram/gi, 'Updated Telegram settings'],
    [/Mengubah pengaturan nota/gi, 'Updated receipt settings'],
    [/Mengubah pengaturan poin/gi, 'Updated loyalty point rules'],
    [/Menghapus log audit/gi, 'Cleared audit trail logs'],
    [/\bSetor Tunai:/gi, 'Cash Deposit:'],
    [/\bTarik Tunai:/gi, 'Cash Withdrawal:'],
    [/\bRekonsiliasi:/gi, 'Reconciliation:'],
  ];

  const REGEX_ZH = [
    [/(Harga)\s*:/gi, '单价:'],
    [/(Subtotal)\s*:/gi, '小计:'],
    [/—\s*sisa\b/gi, '— 剩余'],
    [/\(pemilik\/admin\/kasir\)\./gi, '（店主/管理员/收银员）。'],
    [/Update stok_baterai/gi, '更新电池库存'],
    [/\bModal\s+Rp/gi, '成本 Rp'],
    [/Sell\s+Rp/gi, '售价 Rp'],
    [/Deleted master produk:/gi, '删除主商品：'],
    [/Entry keluar\s*-/gi, '支出录入 -'],
    [/Entry masuk\s*-/gi, '收入录入 -'],
    [/\(masuk\s+Rp/gi, '（收入 Rp'],
    [/\(keluar\s+Rp/gi, '（支出 Rp'],
    [/Ganti Baterai\s*\((\d+)\s*item\)/gi, '更换电池（$1 件）'],
    [/DP Servis\s*\((\d+)\s*Jam\)/gi, '维修定金（$1 块表）'],
    [/Mengubah aturan garansi servis & baterai/gi, '修改了维修与电池保修规则'],
    [/Mengubah pengaturan MDR/gi, '修改了手续费 (MDR) 设置'],
    [/Pelunasan\s+(\S+)\s+sebesar\s+(Rp\s*[\d.,]+)\s+via\s+tunai\s*\(sisa:\s*(Rp\s*[\d.,]+)\)/gi, '结清维修单 $1，金额 $2，现金支付（剩余：$3）'],
    [/Pelunasan\s+(\S+)\s+sebesar\s+(Rp\s*[\d.,]+)\s+via\s+([^\s(]+)\s*\(sisa:\s*(Rp\s*[\d.,]+)\)/gi, '结清维修单 $1，金额 $2，支付方式：$3（剩余：$4）'],
    [/Menghapus servis\s+([^\s]+)\s+\((.+?)\)/gi, '删除了维修单 $1（$2）'],
    
    // Quote Approval & Role Pelanggan
    [/\(pelanggan\)/gi, '(客户)'],
    [/Buat estimasi servis\s+(\S+)\s+\((.+?)\)\s+sebesar\s+(Rp\s*[\d.,]+)/gi, '创建维修报价 $1（$2）金额 $3'],
    [/Pelanggan menyetujui estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, '客户同意报价 $1（$2）$3'],
    [/Pelanggan menolak estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, '客户拒绝报价 $1（$2）$3'],
    [/ACC langsung di toko untuk estimasi\s+(\S+)\s+\((.+?)\)\s+(Rp\s*[\d.,]+)/gi, '到店直接确认报价 $1（$2）$3'],
    [/\|\s*Catatan:\s*/gi, '| 备注：'],
    [/Menghapus servis\s+([^\s]+)\s+\((.+?)\)/gi, '删除了维修单 $1（$2）'],
      // Setting & Aturan Toko (Tambahan)
    [/Mengubah aturan diskon/gi, '修改了折扣规则'],
    [/Mengubah pengaturan MDR/gi, '修改了刷卡手续费 (MDR) 设置'],
    [/Mengubah aturan garansi/gi, '修改了保修规则'],
    [/Mengubah syarat\s*(&|dan)\s*ketentuan/gi, '修改了条款与条件'],
    [/Mengubah pengaturan WhatsApp/gi, '修改了 WhatsApp 设置'],
    [/Mengubah pengaturan Telegram/gi, '修改了 Telegram 设置'],
    [/Mengubah pengaturan nota/gi, '修改了小票/收据设置'],
    [/Mengubah pengaturan poin/gi, '修改了积分规则'],
    [/Menghapus log audit/gi, '清空了审计日志'],
    [/\bSetor Tunai:/gi, '现金存入：'],
    [/\bTarik Tunai:/gi, '现金提取：'],  
    [/\bRekonsiliasi:/gi, '银行对账：'],
  ];

  function terapkanPatchBahasa() {
    const rawLang = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    const lang = rawLang.startsWith('zh') ? 'zh' : (rawLang.startsWith('en') ? 'en' : 'id');
    const idx = lang === 'zh' ? 2 : (lang === 'en' ? 1 : 0);
    const rules = lang === 'zh' ? REGEX_ZH : (lang === 'en' ? REGEX_EN : []);

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      const p = node.parentElement;
      if (!p || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(p.tagName)) continue;

      if (node._i18nBase === undefined) {
        node._i18nBase = node.nodeValue;
      }

      if (lang === 'id') {
        if (node.nodeValue !== node._i18nBase) node.nodeValue = node._i18nBase;
        continue;
      }

      const base = node._i18nBase;
      const trimmed = base.trim();
      if (!trimmed) continue;

      let out = base;
      const exact = EXACT_MAP.find(row => row[0] === trimmed);
      if (exact) {
        out = base.replace(trimmed, exact[idx]);
      } else {
        for (const [rgx, rep] of rules) {
          if (rgx.test(out)) out = out.replace(rgx, rep);
        }
      }

      if (out !== node.nodeValue) node.nodeValue = out;
    }
  }

  // Sambungkan ke terapkanBahasa bawaan secara sinkron (1 wrapper tunggal, tanpa kedip 50ms)
  if (typeof window.terapkanBahasa === 'function' && !window._terapkanBahasaPatched) {
    window._terapkanBahasaPatched = true;
    const _origTB = window.terapkanBahasa;
    window.terapkanBahasa = function () {
      const r = _origTB.apply(this, arguments);
      if (typeof window._trQuickTextServis === 'function') window._trQuickTextServis();
      terapkanPatchBahasa();
      return r;
    };
  }

  setTimeout(terapkanPatchBahasa, 700);
  document.addEventListener('click', e => {
    if (e.target && e.target.closest('button, .nav-item, [id^="btnLang_"]')) {
      setTimeout(terapkanPatchBahasa, 120);
    }
  });
})();

window._horoposAutoTranslateLoaded = true;
