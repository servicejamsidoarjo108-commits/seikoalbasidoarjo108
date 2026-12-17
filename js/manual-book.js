// ============================================================
// MODUL BUKU PANDUAN / SOP IN-APP (KASIR & ADMIN) — ID/EN/ZH
// Updated: Standar HPos 5-Digit, Nota Terpadu, Harga Servis & Keamanan
// ============================================================
(function initHoroposManualBook() {
  if (window._horoposManualBookLoaded) return;

  function getLang() {
    const raw = (localStorage.getItem('ta_lang') || 'id').toLowerCase();
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('en')) return 'en';
    return 'id';
  }

  const UI = {
    id: {
      tile: 'Buku Panduan (SOP)',
      judul: '📖 Buku Panduan Operasional HoroPOS',
      tutup: 'Tutup',
      cetak: '🖨️ Cetak',
      tabKasir: '🏪 Panduan Kasir',
      tabAdmin: '🗂️ Panduan Admin',
      tabAturan: '⚠️ Aturan & Checklist'
    },
    en: {
      tile: 'User Manual (SOP)',
      judul: '📖 HoroPOS Operational Manual',
      tutup: 'Close',
      cetak: '🖨️ Print',
      tabKasir: '🏪 Cashier Guide',
      tabAdmin: '🗂️ Admin Guide',
      tabAturan: '⚠️ Rules & Checklist'
    },
    zh: {
      tile: '操作手册 (SOP)',
      judul: '📖 HoroPOS 门店操作手册',
      tutup: '关闭',
      cetak: '🖨️ 打印',
      tabKasir: '🏪 收银员指南',
      tabAdmin: '🗂️ 管理员指南',
      tabAturan: '⚠️ 规范与清单'
    }
  };

  function getKonten(tab, lang) {
    if (lang === 'en') {
      if (tab === 'kasir') return `
        <div class="mb-box mb-info"><b>Daily Start:</b> Login with your own account &rarr; open <b>Staff &amp; Attendance</b> &rarr; click <b>Clock In</b>. Always <b>Clock Out</b> before Logout.</div>
        <h4>1. POS / Cashier Sales</h4>
        <ol>
          <li>Select item from catalog or use <b>Barcode Scanner</b> (new barcode format: <code>HPos00001</code>).</li>
          <li>Enter Customer Name &amp; WhatsApp (loyalty points calculate automatically).</li>
          <li>Apply discount if needed (discounts above cashier limit require <b>Admin/Owner password</b>).</li>
          <li>Choose payment method (<b>Cash, Transfer, QRIS, EDC</b>) and bank account for non-cash (MDR auto-calculated).</li>
          <li>Click <b>Pay</b>, print receipt, or send the unified digital receipt link (<code>horopos.com/nota/</code> — supports ID/EN/ZH &amp; PDF) via WhatsApp.</li>
        </ol>
        <h4>2. Watch Service Intake &amp; Pickup</h4>
        <ol>
          <li>Check <b>Online Booking</b> panel at the top first &rarr; click <b>Refresh</b> &rarr; <b>Receive Item</b> to auto-fill customer data.</li>
          <li>Fill customer info, watch brand/model, issue, and check physical condition chips.</li>
          <li><b>MANDATORY 3 Condition Photos:</b> Take <b>Front</b>, <b>Back</b>, and <b>Detail</b> photos before opening the watch.</li>
          <li><b>Spare Parts &amp; Battery in Service:</b> Spare parts and batteries added in Service Form automatically use their <b>Service Price</b> (if set in Price Master). Only check <b>Free (Included in Service)</b> when bundled with paid service (<b>Service Fee &gt; Rp 0</b> or warranty claim). If Service Fee is Rp 0, Admin/Owner authorization is required. All free parts/batteries still deduct FIFO stock and are recorded in the <b>Audit Log</b>.</li>
          <li>Click <b>+ Add Watch to Ticket List</b>, input DP (if any), and save.</li>
          <li><b>Quote Approval &amp; Timegrapher:</b> Wait for customer quote approval before moving status. For mechanical watches, click <b>📈 Timegrapher</b> on the ticket to record Before/After Rate, Amplitude, and Beat Error, then send to WA.</li>
          <li><b>Pickup:</b> Settle remaining balance first, collect <b>Digital Signature</b>, and send the unified <code>horopos.com/nota/</code> E-Warranty link via WA. (H+1 follow-up sends automatically at 10:00 WIB).</li>
        </ol>
        <h4>3. Battery Replacement &amp; Retail</h4>
        <ul>
          <li><b>Replace Battery:</b> Select battery type, watch brand, warranty period, and payment method.</li>
          <li><b>Special Price (<code>#</code>):</b> Type <code>#</code> prefix in the watch field when applying store special battery pricing for budget watches.</li>
          <li><b>Warranty Claim Verification:</b> The store WA Bot is locked for security. Customers <b>must show their E-Warranty Claim Code</b> directly from their own phone when claiming battery warranty.</li>
          <li><b>Retail Battery:</b> Use Retail Battery menu for loose battery sales (no installation warranty).</li>
        </ul>
        <h4>4. Blind Stock Count &amp; Shift Closing</h4>
        <div class="mb-box mb-warn"><b>Blind Count Rule:</b> System stock &amp; expected cash are hidden for Cashiers. Count physical items/cash honestly and submit the actual number.</div>
      `;
      if (tab === 'admin') return `
        <h4>1. Supplier Purchase &amp; Restock (FIFO)</h4>
        <ol>
          <li>Open <b>Supplier</b> &rarr; <b>Purchase / Restock</b>, select supplier &amp; invoice number.</li>
          <li>Choose item type (<b>Product, Sparepart, Battery</b>), enter Qty &amp; Unit Cost.</li>
          <li>Choose <b>Paid</b> (select bank/cash) or <b>Debt</b> (set due date). Saving automatically creates a <b>FIFO Batch</b>.</li>
        </ol>
        <h4>2. Inventory, Barcodes &amp; Stock Audit Cross-Check</h4>
        <ul>
          <li><b>Standard Barcode:</b> New products automatically generate 5-digit barcodes in <code>HPos00001</code> format (replacing legacy <code>sas</code> codes).</li>
          <li>Monitor red <b>Low Stock</b> cards for restocking. Upload product photos &amp; print barcodes as needed.</li>
          <li>Open Cashier's <b>Stock Count Draft</b>, compare System vs Physical stock, verify differences, add clear audit notes, and save.</li>
          <li><b>Price Master (Owner Only):</b> Spare parts support <i>Normal Retail Price</i> and <i>Service Price</i>; Batteries have 3 tiers: <i>Normal Retail Price</i>, <i>Special Price</i> (for <code>#</code> retail), and <i>Service Price</i> (auto-applied in Service Form). Every change is recorded in the <b>Audit Log</b>.</li>
        </ul>
        <h4>3. Cash, Petty Cash &amp; Monthly Expenses</h4>
        <ul>
          <li>Use <b>Top-Up Petty Cash</b> when handing change/operational cash to the register.</li>
          <li>Record all daily expenses (bags, stationery, shipping) in <b>Cash</b> and fixed bills (electricity, rent, internet) in <b>Monthly Expenses</b>.</li>
        </ul>
        <h4>4. Authorizations, Audit Log &amp; Cancellations</h4>
        <ul>
          <li>Verify before entering Admin password for special discounts, <b>Free Spare Part / Battery with Rp 0 Service Fee</b>, or expired warranty claims.</li>
          <li><b>Delete Wrong Service Ticket:</b> Allowed for Admin (parts, FIFO batch, points, and cash reverse automatically, and the deletion is recorded in Audit Log).</li>
          <li><b>Delete POS Sale:</b> Restricted to <b>Owner only</b>. Report transaction ID (<code>TRX...</code>) to Owner if a sale needs cancellation.</li>
        </ul>
      `;
      return `
        <div class="mb-box mb-danger">
          <b>6 Golden Security &amp; Operational Rules:</b>
          <ol style="margin:4px 0 0 16px;padding:0;">
            <li>Never share accounts/passwords — every action (including Free Batteries &amp; Price changes) is tracked in the <b>Audit Log</b>.</li>
            <li>Always take <b>3 Condition Photos</b> before opening any customer watch.</li>
            <li>Never bypass Battery Warranty Claim Codes; customers must show the code from their own phone.</li>
            <li>Do not double-click Save buttons; wait for the green confirmation.</li>
            <li>Every cash-in and cash-out must be recorded in the Cash menu.</li>
            <li>Always Logout when leaving the counter.</li>
          </ol>
        </div>
        <h4>Quick Troubleshooting</h4>
        <ul>
          <li><b>Layout looks odd / new feature missing:</b> Hard Refresh (PC: <code>Ctrl+Shift+R</code>; Phone/Tablet: close Chrome tab &amp; reopen <code>horopos.com</code>).</li>
          <li><b>Login session error (<code>Invalid Refresh Token</code>):</b> Click <b>Logout</b>, refresh the page, and login again.</li>
          <li><b>Text too small on phone:</b> Tap yellow <b>Large Font</b> button on top right.</li>
          <li><b>Photo upload failed:</b> Check Wi-Fi/internet and retry clicking the photo box.</li>
          <li><b>Red error message:</b> Take a screenshot and send it to Owner/IT.</li>
        </ul>
        <h4>Daily Routine Checklist</h4>
        <ul>
          <li><b>Opening:</b> Login &amp; Clock In &bull; Check Petty Cash &bull; Check Online Bookings &amp; Low Stock.</li>
          <li><b>During Shift:</b> Record all sales/services &bull; 3 Photos per service &bull; Verify battery service pricing &bull; Update Timegrapher &amp; digital signatures.</li>
          <li><b>Closing:</b> Blind Stock Count (scheduled) &bull; Blind Shift Closing &bull; Verify EDC/QRIS &bull; Clock Out &amp; Logout.</li>
        </ul>
      `;
    }

    if (lang === 'zh') {
      if (tab === 'kasir') return `
        <div class="mb-box mb-info"><b>每日必做：</b>使用个人账号登录 &rarr; 打开<b>员工与考勤</b> &rarr; 点击<b>上班打卡</b>。交班退出前务必点击<b>下班打卡</b>。</div>
        <h4>1. 收银销售 (POS)</h4>
        <ol>
          <li>在目录选择商品或点击相机图标<b>扫描条码</b>（新条码标准为 <code>HPos00001</code> 5位编号）。</li>
          <li>输入客户姓名和 WhatsApp（积分自动累计）。</li>
          <li>超出收银员权限的折扣需输入<b>管理员/店主密码</b>授权。</li>
          <li>选择支付方式（<b>现金、转账、QRIS、刷卡</b>），非现金需选择收款银行（系统自动计算手续费）。</li>
          <li>点击<b>结账</b>，打印小票或发送统一电子小票链接（<code>horopos.com/nota/</code>，支持中/英/印尼三语及 PDF）。</li>
        </ol>
        <h4>2. 手表维修接单与取件</h4>
        <ol>
          <li>先查看顶部<b>在线预约</b>面板 &rarr; 点击<b>刷新</b> &rarr; 点击<b>接收手表</b>自动填入资料。</li>
          <li>填写客户信息、品牌型号、故障描述并勾选外观状态。</li>
          <li><b>必拍 3 张外观照：</b>拆表前必须拍摄<b>正面、背面、细节</b> 3 张照片存档。</li>
          <li><b>维修配件与电池计价及免费规则：</b>维修单中选择的配件与电池自动采用价格主档中的<b>维修特价</b>。仅当包含在付费维修内（<b>维修费 &gt; Rp 0</b> 或保修返修）时，才可勾选<b>免费（含在维修费内）</b>；若维修费为 0，必须经管理员/店主授权。免费配件与电池仍会正常扣减 FIFO 库存并记入<b>审计日志</b>。</li>
          <li>点击<b>+ 添加到维修单</b>，录入定金（如有）后保存。</li>
          <li><b>报价确认 &amp; 校表仪：</b>报价需客户确认后再推进状态；机械表点击工单上的<b>📈 校表仪记录</b>填写维修前后数据并发送 WA。</li>
          <li><b>取件交接：</b>结清尾款 &rarr; 客户<b>电子签名</b> &rarr; 发送 <code>horopos.com/nota/</code> 电子保修卡（次日 10:00 自动发送回访 WA）。</li>
        </ol>
        <h4>3. 更换电池与零售</h4>
        <ul>
          <li><b>更换电池：</b>选择电池型号、手表品牌、保修期及支付方式（库存自动扣减）。</li>
          <li><b>特殊价格 (<code>#</code>)：</b>符合门店低价表特价规则的款式在名称前输入 <code>#</code>。</li>
          <li><b>保修核销安全规则：</b>门店 WA 机器人已锁定权限，客户申请电池保修时<b>必须当面出示手机上的电子保修码</b>。</li>
          <li><b>零售电池：</b>仅买电池不安装请使用零售入口（不含安装保修）。</li>
        </ul>
        <h4>4. 盲盘库存与结班收银</h4>
        <div class="mb-box mb-warn"><b>盲盘规则：</b>收银员界面自动隐藏系统库存与预期现金，请如实清点实物与抽屉现金后录入。</div>
      `;
      if (tab === 'admin') return `
        <h4>1. 供应商进货与补货 (FIFO)</h4>
        <ol>
          <li>进入<b>供应商</b> &rarr; <b>进货/补货</b>，选择供应商并填写单号。</li>
          <li>选择类别（<b>商品、配件、电池</b>），填写数量与进价。</li>
          <li>选择<b>已结清</b>或<b>赊账</b>（填写到期日），保存后自动生成 <b>FIFO 批次</b>。</li>
        </ol>
        <h4>2. 库存、条码标准与盘点复核</h4>
        <ul>
          <li><b>条码标准：</b>新增商品自动生成 5 位条码 <code>HPos00001</code>（已全面替代旧版 <code>sas</code> 编码）。</li>
          <li>关注红色<b>低库存</b>提醒及时补货；可上传商品图及打印条码。</li>
          <li>核对收银员提交的<b>盲盘草稿</b>，对比系统与实盘数量，填写盘点备注后保存。</li>
          <li><b>价格主档（仅限店主）：</b>配件支持<i>正常零售价</i>与<i>维修特价</i>；电池设 3 档价格——<i>正常零售价</i>、<i>特价</i>（用于 <code>#</code> 零售）及<i>维修特价</i>（维修单自动套用），所有修改均记入<b>审计日志</b>。</li>
        </ul>
        <h4>3. 现金、备用金与月度固定支出</h4>
        <ul>
          <li>向收银台补充零钱时使用<b>充值备用金</b>。</li>
          <li>日常杂费记入<b>现金管理</b>，水电房租等记入<b>月度支出</b>。</li>
        </ul>
        <h4>4. 授权、审计日志与撤销权限</h4>
        <ul>
          <li>核实无误后再为收银员输入特殊折扣、<b>0 维修费免费配件/电池</b>或超期保修授权密码。</li>
          <li><b>删除误录维修单：</b>管理员可删除（配件、FIFO 批次、积分与现金自动退回，并记入审计日志）。</li>
          <li><b>删除销售单：</b>仅限<b>店主</b>操作，如有误单请上报单号 (<code>TRX...</code>)。</li>
        </ul>
      `;
      return `
        <div class="mb-box mb-danger">
          <b>6 条安全与运营黄金准则：</b>
          <ol style="margin:4px 0 0 16px;padding:0;">
            <li>严禁共用账号密码（免费电池、改价、删单等所有操作均记入<b>审计日志</b>）。</li>
            <li>拆表前必须拍齐 <b>3 张外观照片</b>。</li>
            <li>电池保修必须核验客户手机出示的电子保修码，严禁跳过核验。</li>
            <li>保存按钮勿连续多次点击，等待绿色成功提示。</li>
            <li>抽屉每一笔现金收支都必须在系统中登记。</li>
            <li>离开柜台务必退出登录（尤其是管理员账号）。</li>
          </ol>
        </div>
        <h4>常见问题快速处理</h4>
        <ul>
          <li><b>界面异常或新功能未显示：</b>强制刷新（电脑按 <code>Ctrl+Shift+R</code>；手机/平板关闭标签页重开 <code>horopos.com</code>）。</li>
          <li><b>登录过期报错 (<code>Invalid Refresh Token</code>)：</b>点击<b>退出登录 (Logout)</b>，刷新页面后重新登录即可。</li>
          <li><b>手机字体太小：</b>点击右上角黄色<b>大字体</b>按钮。</li>
          <li><b>照片上传失败：</b>检查网络后重新点击拍照框。</li>
          <li><b>出现红色报错：</b>截图发送给店主/IT，切勿随意删数据。</li>
        </ul>
        <h4>每日工作清单</h4>
        <ul>
          <li><b>开店：</b>登录打卡 &bull; 检查备用金 &bull; 查看在线预约与低库存。</li>
          <li><b>营业中：</b>及时录单 &bull; 维修必拍 3 照 &bull; 核对维修电池价格 &bull; 填写校表仪与取件电子签名。</li>
          <li><b>闭店：</b>按计划盲盘 &bull; 盲盘结班 &bull; 核对刷卡/QRIS &bull; 下班打卡并退出。</li>
        </ul>
      `;
    }

    // Default: Bahasa Indonesia
    if (tab === 'kasir') return `
      <div class="mb-box mb-info"><b>Wajib Awal &amp; Akhir Shift:</b> Login pakai akun sendiri &rarr; buka <b>Karyawan &amp; Absensi</b> &rarr; klik <b>Absen Masuk</b>. Sebelum Logout wajib klik <b>Absen Pulang</b>.</div>
      <h4>1. Transaksi Penjualan Produk (Menu: Kasir / POS)</h4>
      <ol>
        <li>Pilih produk dari katalog atau klik ikon kamera untuk <b>Scan Barcode</b> (format barcode standar baru: <code>HPos00001</code>).</li>
        <li>Isi Nama &amp; No HP/WA pelanggan (poin loyalitas terhitung otomatis).</li>
        <li>Isi diskon bila ada. Jika melebihi batas kasir, minta <b>Otorisasi Password Admin/Pemilik</b>.</li>
        <li>Pilih metode bayar (<b>Tunai, Transfer, QRIS, EDC</b>) dan rekening bank untuk non-tunai (MDR otomatis terhitung).</li>
        <li>Klik <b>Proses Bayar</b>, cetak nota, atau kirim link Nota Digital terpadu (<code>horopos.com/nota/</code> — mendukung 3 bahasa &amp; unduh PDF) via WA.</li>
      </ol>
      <h4>2. Penerimaan &amp; Pengambilan Servis (Menu: Servis)</h4>
      <ol>
        <li><b>Cek Booking Online dulu:</b> Di bagian atas form Servis, klik <b>Refresh</b> lalu <b>Terima Unit</b> agar data pelanggan otomatis terisi.</li>
        <li>Isi data pelanggan, merek/jenis jam, keluhan, dan klik chip kondisi fisik.</li>
        <li><b>WAJIB Ambil 3 Foto Kondisi:</b> Jepret <b>Foto 1 (Depan)</b>, <b>Foto 2 (Belakang)</b>, dan <b>Foto 3 (Detail)</b> sebelum jam dibuka/dibongkar.</li>
        <li><b>Pemakaian Spare Part &amp; Baterai Servis:</b> Spare part dan baterai di Form Servis otomatis memakai <b>Harga Servis</b> dari Master Harga (jika diatur Pemilik). Centang <b>Gratis (Termasuk Jasa)</b> hanya jika masuk paket servis berbayar (<b>Biaya Jasa &gt; Rp 0</b> atau klaim garansi). Jika Biaya Jasa Rp 0, wajib otorisasi Admin/Pemilik. Spare part &amp; baterai gratis tetap memotong stok FIFO dan tercatat otomatis di <b>Audit Log</b>.</li>
        <li>Klik <b>+ Tambah Jam Ini ke Daftar Nota</b>, isi DP (jika ada), lalu <b>Simpan Semua Servis</b>.</li>
        <li><b>Quote Approval &amp; Timegrapher:</b> Pastikan estimasi biaya disetujui pelanggan sebelum ubah status. Untuk jam mekanis, klik <b>📈 Timegrapher</b> pada kartu tiket untuk catat <i>Before/After</i> dan kirim hasil ke WA.</li>
        <li><b>Pengambilan:</b> Lunasi sisa biaya terlebih dahulu, minta <b>Tanda Tangan Digital</b> di modal Ambil Servis, lalu kirim link E-Warranty <code>horopos.com/nota/</code> via WA. <i>(Follow-up H+1 terkirim otomatis pukul 10.00 WIB).</i></li>
      </ol>
      <h4>3. Ganti Baterai &amp; Baterai Eceran (Menu: Baterai)</h4>
      <ul>
        <li><b>Ganti Baterai (Pasang + Garansi):</b> Pilih tipe baterai, merek jam, lama garansi, &amp; metode bayar. Stok terpotong otomatis.</li>
        <li><b>Harga Khusus (Awalan <code>#</code>):</b> Ketik tanda <code>#</code> di awal kolom produk/jam untuk jam murah sesuai kebijakan Harga Khusus Pemilik.</li>
        <li><b>Aturan Kode Klaim &amp; WA Bot:</b> WA Bot toko dikunci demi keamanan. Saat klaim garansi baterai, pelanggan <b>wajib menunjukkan Kode Klaim E-Warranty</b> langsung dari HP-nya sendiri.</li>
        <li><b>Baterai Eceran:</b> Gunakan menu Jual Baterai Eceran bila pelanggan beli lepas tanpa pasang (tanpa garansi).</li>
      </ul>
      <h4>4. Hitung Stok Buta &amp; Tutup Kasir (Blind Count)</h4>
      <div class="mb-box mb-warn"><b>Aturan Blind Count:</b> Angka stok sistem &amp; saldo kas sengaja disembunyikan untuk Kasir. Hitung fisik barang/uang tunai di laci dengan teliti apa adanya lalu masukkan angka riil.</div>
    `;

    if (tab === 'admin') return `
      <h4>1. Pembelian Supplier &amp; Restock Barang (FIFO)</h4>
      <ol>
        <li>Buka menu <b>Supplier</b> &rarr; <b>Pembelian / Restock</b>, pilih supplier &amp; isi nomor faktur.</li>
        <li>Pilih tipe barang (<b>Produk, Sparepart, atau Stok Baterai</b>), isi Qty masuk &amp; Harga Beli satuan.</li>
        <li>Pilih <b>Lunas</b> (pilih metode/bank) atau <b>Hutang</b> (wajib isi jatuh tempo). Klik Simpan — stok &amp; antrean <b>Batch FIFO</b> otomatis terbentuk di server.</li>
      </ol>
      <h4>2. Katalog, Standar Barcode &amp; Cross-Check Audit Stok</h4>
      <ul>
        <li><b>Standar Barcode Baru:</b> Produk baru otomatis dibuatkan barcode 5 digit berawalan <code>HPos</code> (contoh: <code>HPos00001</code>), menggantikan format lama <code>sas</code>.</li>
        <li>Pantau kartu bergaris merah (<b>Low Stock</b>) untuk jadwal restock. Admin bisa tambah item, upload foto produk, dan cetak barcode.</li>
        <li>Buka draft <b>Hitung Stok</b> dari Kasir, bandingkan <b>Stok Sistem vs Fisik</b>, cek ulang bila ada selisih, tulis catatan audit yang jelas, lalu simpan.</li>
        <li><b>Master Harga (Khusus Pemilik):</b> Spare part memiliki <i>Harga Jual Normal</i> &amp; <i>Harga Servis</i>; Baterai memiliki 3 level harga: <i>Harga Jual Normal</i>, <i>Harga Khusus</i> (eceran awalan <code>#</code>), dan <i>Harga Servis</i> (otomatis di Form Servis). Seluruh perubahan terekam di <b>Audit Log</b>.</li>
      </ul>
      <h4>3. Kas Harian, Kas Kecil, &amp; Beban Bulanan (Menu: Kas)</h4>
      <ul>
        <li><b>Isi Kas Kecil:</b> Catat setiap penambahan dana operasional/uang kembalian ke laci kasir.</li>
        <li><b>Kas Masuk/Keluar:</b> Catat semua pengeluaran kecil (plastik, ATK, konsumsi, ongkir).</li>
        <li><b>Beban Bulanan:</b> Catat pos rutin (listrik, air, internet, sewa) di fitur Beban Bulanan.</li>
      </ul>
      <h4>4. Otorisasi, Audit Log &amp; Pembatalan Transaksi</h4>
      <ul>
        <li>Periksa kelayakan transaksi sebelum mengetikkan password otorisasi di layar kasir (diskon khusus, <b>Spare Part / Baterai Gratis dengan Jasa Rp 0</b>, atau klaim garansi lewat masa).</li>
        <li><b>Hapus Tiket Servis Salah Input:</b> Admin boleh menghapus tiket servis dobel/salah input (part, batch FIFO, poin, &amp; kas otomatis diretur dan tercatat di Audit Log).</li>
        <li><b>Hapus Penjualan (POS):</b> Khusus <b>Pemilik</b>. Laporkan Nomor Nota (<code>TRX...</code>) ke Pemilik jika ada kesalahan penjualan.</li>
      </ul>
    `;

    return `
      <div class="mb-box mb-danger">
        <b>6 Aturan Emas Keamanan &amp; Operasional:</b>
        <ol style="margin:4px 0 0 16px;padding:0;">
          <li><b>Dilarang berbagi akun/password</b> — seluruh aktivitas (termasuk Baterai Gratis, ubah harga, &amp; hapus servis) tercatat di <b>Audit Log</b>.</li>
          <li><b>Wajib 3 Foto Kondisi</b> sebelum menerima atau membongkar jam servis.</li>
          <li><b>Wajib verifikasi Kode Klaim</b> langsung dari HP pelanggan saat klaim garansi baterai.</li>
          <li><b>Jangan klik Simpan berulang kali</b> — tunggu notifikasi hijau berhasil.</li>
          <li><b>Semua uang masuk/keluar wajib tercatat</b> di menu Kas.</li>
          <li><b>Wajib Logout</b> saat meninggalkan meja (terutama akun Admin).</li>
        </ol>
      </div>
      <h4>Penanganan Cepat Masalah Teknis</h4>
      <ul>
        <li><b>Tampilan aneh / fitur baru belum muncul:</b> Lakukan <b>Hard Refresh</b> (PC: <code>Ctrl + Shift + R</code>; HP/Tablet: tutup tab Chrome lalu buka ulang <code>horopos.com</code>).</li>
        <li><b>Error sesi login (<code>Invalid Refresh Token</code>):</b> Klik <b>Logout</b>, muat ulang halaman, lalu login kembali.</li>
        <li><b>Teks layar terlalu kecil di HP:</b> Klik tombol kuning <b>Huruf Besar</b> di pojok kanan atas.</li>
        <li><b>Foto gagal diunggah:</b> Cek koneksi Wi-Fi/kuota, lalu klik ulang kotak foto.</li>
        <li><b>Booking Online belum tampil:</b> Klik tombol <b>Refresh</b> pada panel Booking Online.</li>
        <li><b>Muncul error merah:</b> Screenshot lalu kirim ke Pemilik/IT.</li>
      </ul>
      <h4>Checklist Rutin Harian</h4>
      <ul>
        <li><b>Buka Toko:</b> Login &amp; Absen Masuk &bull; Cek Kas Kecil &bull; Cek Booking Online &amp; Low Stock &bull; Tes printer struk.</li>
        <li><b>Operasional:</b> Input semua transaksi &bull; Ambil 3 Foto tiap servis &bull; Cek harga baterai servis &bull; Update Timegrapher &amp; TTD digital saat ambil.</li>
        <li><b>Tutup Toko:</b> Hitung Stok Buta (sesuai jadwal) &bull; Tutup Kasir (Blind) &bull; Cocokkan bukti EDC/QRIS &bull; Absen Pulang &amp; Logout.</li>
      </ul>
    `;
  }

  function ensureStyle() {
    if (document.getElementById('styleManualBook')) return;
    const st = document.createElement('style');
    st.id = 'styleManualBook';
    st.textContent = `
      #modalManualBook h4 { margin: 12px 0 6px; color: #0f1f3d; font-size: 14.5px; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px; }
      #modalManualBook ul, #modalManualBook ol { margin: 4px 0 10px; padding-left: 20px; font-size: 13.5px; line-height: 1.55; color: #1e293b; }
      #modalManualBook li { margin-bottom: 4px; }
      .mb-box { padding: 9px 11px; border-radius: 8px; font-size: 13px; margin: 6px 0 10px; line-height: 1.45; }
      .mb-info { background: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #1d4ed8; color: #1e3a8a; }
      .mb-warn { background: #fffbeb; border: 1px solid #fcd34d; border-left: 4px solid #d97706; color: #78350f; }
      .mb-danger { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #b91c1c; color: #7f1d1d; }
      .mb-tabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
      .mb-tab-btn { flex: 1; min-width: 110px; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; background: #f8fafc; color: #0f1f3d; font-weight: 700; font-size: 13px; cursor: pointer; }
      .mb-tab-btn.active { background: #0f1f3d; color: #fbbf24; border-color: #0f1f3d; }
      body.font-xl #modalManualBook ul, body.font-xl #modalManualBook ol, body.font-xl .mb-box { font-size: 16px; }
      body.font-xl #modalManualBook h4 { font-size: 17px; }
    `;
    document.head.appendChild(st);
  }

  function ensureModal() {
    ensureStyle();
    if (document.getElementById('modalManualBook')) return;
    const div = document.createElement('div');
    div.id = 'modalManualBook';
    div.className = 'modal-overlay';
    div.style.cssText = 'display:none;align-items:flex-start;justify-content:center;z-index:9960;padding:12px;';
    div.innerHTML = `
      <div class="modal-content" style="max-width:680px;margin:2vh auto;max-height:92vh;display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-bottom:8px;border-bottom:2px solid #f59e0b;margin-bottom:10px;">
          <h3 id="mbJudul" style="margin:0;border:none;padding:0;font-size:15.5px;">📖 Buku Panduan</h3>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-sm blue" id="mbBtnCetak" onclick="cetakManualBook()">🖨️ Cetak</button>
            <button type="button" class="btn-sm ghost" id="mbBtnTutup" onclick="tutupManualBook()">Tutup</button>
          </div>
        </div>
        <div class="mb-tabs">
          <button type="button" class="mb-tab-btn" id="mbTab_kasir" onclick="pilihTabManualBook('kasir')">🏪 Kasir</button>
          <button type="button" class="mb-tab-btn" id="mbTab_admin" onclick="pilihTabManualBook('admin')">🗂️ Admin</button>
          <button type="button" class="mb-tab-btn" id="mbTab_aturan" onclick="pilihTabManualBook('aturan')">⚠️ Aturan</button>
        </div>
        <div id="mbBody" style="overflow-y:auto;padding-right:4px;flex:1;"></div>
      </div>
    `;
    document.body.appendChild(div);
  }

  window.pilihTabManualBook = function (tab) {
    const lang = getLang();
    ['kasir', 'admin', 'aturan'].forEach(t => {
      const b = document.getElementById('mbTab_' + t);
      if (b) b.classList.toggle('active', t === tab);
    });
    const body = document.getElementById('mbBody');
    if (body) {
      body.innerHTML = getKonten(tab, lang);
      body.scrollTop = 0;
    }
    window._activeManualTab = tab;
  };

  window.bukaManualBook = function (defaultTab) {
    ensureModal();
    const lang = getLang();
    const t = UI[lang] || UI.id;
    document.getElementById('mbJudul').textContent = t.judul;
    document.getElementById('mbBtnCetak').textContent = t.cetak;
    document.getElementById('mbBtnTutup').textContent = t.tutup;
    document.getElementById('mbTab_kasir').textContent = t.tabKasir;
    document.getElementById('mbTab_admin').textContent = t.tabAdmin;
    document.getElementById('mbTab_aturan').textContent = t.tabAturan;

    let tabAwal = defaultTab;
    if (!tabAwal) {
      const isAdm = (typeof isAdmin === 'function' && isAdmin()) && !(typeof isKasir === 'function' && isKasir());
      tabAwal = isAdm ? 'admin' : 'kasir';
    }
    window.pilihTabManualBook(tabAwal);
    document.getElementById('modalManualBook').style.display = 'flex';
  };

  window.tutupManualBook = function () {
    const m = document.getElementById('modalManualBook');
    if (m) m.style.display = 'none';
  };

  window.cetakManualBook = function () {
    const lang = getLang();
    const t = UI[lang] || UI.id;
    const w = window.open('', '_blank', 'width=820,height=900');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${t.judul}</title>
      <style>
        body{font-family:system-ui,Arial,sans-serif;padding:24px;color:#0f172a;line-height:1.5;font-size:13px;}
        h2{color:#0f1f3d;border-bottom:3px solid #f59e0b;padding-bottom:6px;}
        h3{color:#0f1f3d;background:#f1f5f9;padding:6px 10px;border-left:4px solid #f59e0b;margin-top:20px;}
        h4{color:#1e3a6d;margin:12px 0 4px;}
        .mb-box{padding:8px 10px;border-radius:6px;margin:8px 0;border:1px solid #cbd5e1;background:#f8fafc;}
      </style></head><body>
      <h2>${t.judul}</h2>
      <h3>${t.tabKasir}</h3>${getKonten('kasir', lang)}
      <h3>${t.tabAdmin}</h3>${getKonten('admin', lang)}
      <h3>${t.tabAturan}</h3>${getKonten('aturan', lang)}
      <script>window.onload=function(){window.print();};</script>
    </body></html>`);
    w.document.close();
  };

  function pasangTombolMenuPanduan() {
    const home = document.getElementById('home');
    if (!home) return;
    const grids = home.querySelectorAll('.menu-grid');
    if (!grids.length) return;

    const lang = getLang();
    const label = (UI[lang] || UI.id).tile;

    let btn = document.getElementById('btnMenuPanduanSop');
    if (!btn) {
      const targetGrid = grids[1] || grids[0];
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btnMenuPanduanSop';
      btn.className = 'menu-tile tile-amber';
      btn.style.gridColumn = '1 / -1';
      btn.style.minHeight = '64px';
      btn.onclick = () => window.bukaManualBook();
      targetGrid.appendChild(btn);
    }
    btn.innerHTML = `<span style="font-size:15px;">📖 ${label}</span>`;
  }

  setInterval(pasangTombolMenuPanduan, 1000);
  window._horoposManualBookLoaded = true;
})();
