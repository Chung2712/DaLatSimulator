// Danh sách điểm và lịch gốc của chuyến Đà Lạt 12–15.
// Sửa file này khi muốn thêm điểm vào kho hoặc đổi lịch ban đầu.
//
// Mỗi điểm:
//   n tên, k loại (an, cf, di, toi, o), at [vĩ độ, kinh độ]
//   o giờ mở cửa "7:00-17:00" (bỏ trống một đầu nếu không rõ)
//   c tiền mỗi người (đ), để trống nếu chưa rõ giá; m nên ở lại bao nhiêu phút
//   g nhóm giống nhau, web sẽ nhắc khi chọn hai điểm cùng nhóm
//   best khung giờ đẹp, bn câu nhắc khi đi ngoài khung giờ đó
//   w lưu ý, tel điện thoại, id mã Google Maps, pin 1 = nhóm đã ghim trên Google Maps
window.DL_TRIP = {
  kinds: {
    an: 'Ăn uống',
    cf: 'Cà phê, đồ ngọt',
    di: 'Tham quan',
    toi: 'Nhậu, buổi tối',
    o: 'Chỗ ở',
  },

  places: {
    v:    { n: 'Villa Tường Vy', k: 'o', at: [11.924689, 108.4252894], m: 60, tel: '0986 993 422', w: '20 An Sơn. Nhận phòng 14:00, trả phòng 12:00.', pin: 1 },

    // Ăn uống
    bs:   { n: 'Bún bò Bà Sồi', k: 'an', at: [11.9429143, 108.4336823], o: '6:30-11:00', c: 45000, m: 45 },
    th:   { n: 'Bánh ướt lòng gà Thảo', k: 'an', at: [11.9289544, 108.4316675], o: '7:00-16:00', c: 45000, m: 45, id: 'ChIJKVVLDvETcTEREbHG8YNGzaI' },
    tn:   { n: 'Lẩu gà lá é Tao Ngộ', k: 'an', at: [11.9314322, 108.445396], o: '8:00-22:00', c: 110000, m: 75, id: 'ChIJabM3WNoTcTERGTBYxKHiZRw' },
    xa:   { n: 'Bánh canh Xuân An', k: 'an', at: [11.9351865, 108.4383762], o: '7:30-20:00', c: 55000, m: 45, id: 'ChIJOwrX_I4TcTERe_HGhv8KshA' },
    bh:   { n: 'Nem nướng Bà Hùng', k: 'an', at: [11.9370667, 108.4431401], o: '8:00-21:00', c: 100000, m: 45, id: 'ChIJrZyFRwATcTERGXEsmIqufgo' },
    bhu:  { n: 'Bánh bèo Bà Hường', k: 'an', at: [11.9541174, 108.4321136], o: '9:30-21:00', c: 45000, m: 45, id: 'ChIJMwc9bdQScTER54q7m8nKYNc' },
    le:   { n: 'Bánh căn Lệ', k: 'an', at: [11.9422711, 108.4506067], o: '6:30-15:30', c: 40000, m: 45, id: 'ChIJgzlWiFsTcTER_QOgSR5Bh5I' },
    bl:   { n: 'Xíu mại Bé Linh', k: 'an', at: [11.9426448, 108.4285264], o: '5:30-12:00', c: 40000, m: 40, id: 'ChIJ8fmXMZ4TcTEROlKX0uAho7U' },

    // Cà phê, đồ ngọt
    gd:   { n: 'Xuân Hương Garden', k: 'cf', at: [11.9438705, 108.4496602], o: '7:00-22:00', c: 45000, m: 90 },
    db:   { n: 'Sữa đậu nành Dung Béo', k: 'cf', at: [11.9393009, 108.4344909], o: '12:00-1:00', c: 40000, m: 45, id: 'ChIJs36GrNUTcTERKlg3Gh_YL1E' },
    ch:   { n: 'Chè Hé', k: 'cf', at: [11.9427897, 108.4351573], o: '16:30-23:00', c: 35000, m: 45, g: 'đồ ngọt', id: 'ChIJe4zlRXQTcTER9GLiNOvVM80' },
    tt:   { n: 'Kem bơ Thanh Thảo', k: 'cf', at: [11.9473301, 108.4370843], o: '8:00-22:30', c: 30000, m: 30, g: 'đồ ngọt', id: 'ChIJQ0qUITITcTER4wWBI8S6H50' },
    tg:   { n: 'Cafe Tùng', k: 'cf', at: [11.944171, 108.4358881], o: '-21:30', c: 35000, m: 60, id: 'ChIJB0LfrxUTcTERHyzyimpgQlg' },
    ac:   { n: 'An Cafe', k: 'cf', at: [11.9416988, 108.4338265], o: '7:00-22:00', c: 35000, m: 60, id: 'ChIJf7GAgS4TcTERwlOjuixZwTE' },
    an:   { n: 'An Tuyền Lâm', k: 'cf', at: [11.8988988, 108.4377292], o: '8:00-19:00', c: 50000, m: 75, id: 'ChIJZxah-zAVcTERnE4iuHXGvSM' },
    bc:   { n: 'Bích Câu', k: 'cf', at: [11.9367678, 108.429618], o: '10:00-23:00', m: 75, id: 'ChIJ60XWdCATcTERv2tjXcMwaYI' },
    mo:   { n: 'Tiệm cà phê Túi Mơ To', k: 'cf', at: [11.9409956, 108.4836846], o: '7:30-21:30', c: 55000, m: 75, id: 'ChIJITZmC34TcTERvSGZ7bPair0' },

    // Tham quan
    lake: { n: 'Hồ Xuân Hương', k: 'di', at: [11.9401, 108.4445], c: 0, m: 60 },
    qt:   { n: 'Quảng trường Lâm Viên', k: 'di', at: [11.9393622, 108.445203], c: 0, m: 30 },
    nt:   { n: 'Nhà thờ Con Gà', k: 'di', at: [11.9360895, 108.4377113], c: 0, m: 20, w: 'Lễ sáng 5:15, lễ chiều 17:15. Ngoài giờ lễ thì chụp ảnh bên ngoài.', id: 'ChIJO2W6kDETcTERSsw0agDhJzg' },
    ga:   { n: 'Ga Đà Lạt', k: 'di', at: [11.9416174, 108.4544647], o: '7:00-17:00', c: 50000, m: 45 },
    vh:   { n: 'Vườn hoa thành phố', k: 'di', at: [11.9502479, 108.4498289], o: '6:30-18:00', c: 40000, m: 60 },
    cz:   { n: 'Crazy House', k: 'di', at: [11.9346681, 108.430808], o: '8:30-18:00', c: 80000, m: 60, w: 'Nhiều cầu thang hẹp, cao, ai sợ độ cao nên cân nhắc.' },
    d3:   { n: 'Dinh 3 Bảo Đại', k: 'di', at: [11.9314523, 108.4268471], o: '7:00-17:30', c: 30000, m: 50, g: 'dinh Bảo Đại', pin: 1 },
    d1:   { n: 'Dinh 1 Bảo Đại', k: 'di', at: [11.9443357, 108.4697101], o: '7:00-', m: 50, g: 'dinh Bảo Đại', pin: 1 },
    lp:   { n: 'Chùa Linh Phước', k: 'di', at: [11.9446332, 108.4993224], c: 5000, m: 35, w: '5.000 đ là tiền gửi xe.', id: 'ChIJ24TIxRsTcTERG9_-OgIyiSA' },
    hs:   { n: 'Cửa hầm hỏa xa số 5', k: 'di', at: [11.9128299, 108.5299126], c: 0, m: 40, w: 'Lối vào nhỏ, đậu xe bên ngoài rồi đi bộ.', pin: 1 },
    cd:   { n: 'Đồi chè Cầu Đất', k: 'di', at: [11.8790807, 108.5605075], o: '6:00-18:00', soft: 1, c: 30000, m: 115, g: 'săn mây', best: '5:00-6:30', bn: 'Mây đẹp nhất quanh lúc mặt trời mọc, tới trễ là dễ tan', w: 'Google Maps ghi mở từ 6:00, tới sớm thì ngắm từ ngoài đường.', id: 'ChIJw3brp90WcTERTv8rLO16P2U', pin: 1 },
    bm:   { n: 'Biển Mây Chill', k: 'cf', at: [11.8912493, 108.5720674], o: '4:00-22:00', c: 40000, m: 90, g: 'săn mây', best: '4:00-6:30', bn: 'Mây đẹp nhất quanh lúc mặt trời mọc', id: 'ChIJ42mtMgAXcTERC-69rSv9Uiw' },
    hh:   { n: 'Tiệm cà phê Hoàng Hôn Chiều', k: 'cf', at: [11.9402089, 108.5079402], o: '5:00-', m: 75, g: 'săn mây', pin: 1 },
    tm:   { n: 'Thác mây & chill', k: 'cf', at: [11.9387607, 108.5077592], o: '5:00-', m: 75, g: 'săn mây', w: 'Chỗ đậu xe rộng.', pin: 1 },
    tp:   { n: 'Đồi Thiên Phúc Đức', k: 'di', at: [11.9946058, 108.4285696], c: 0, m: 90, g: 'săn mây', best: '5:00-6:30', bn: 'Mây đẹp nhất quanh lúc mặt trời mọc', w: 'Gửi xe dưới chân đồi rồi leo bộ lên.', pin: 1 },
    dp:   { n: 'Đồi Đa Phú', k: 'di', at: [11.9820625, 108.4038125], c: 0, m: 75, g: 'săn mây', w: 'Đường đất dốc, xe hơi khó lên.', pin: 1 },
    ml:   { n: 'Đồi cỏ hồng Măng Lin', k: 'di', at: [11.9846912, 108.3915807], c: 0, m: 45, g: 'cỏ hồng', w: 'Cỏ hồng rộ khoảng cuối tháng 10 đến tháng 11, tháng 1 là hết mùa.', pin: 1 },
    co:   { n: 'Cây thông cô đơn', k: 'di', at: [12.0203409, 108.3840885], c: 0, m: 40, w: 'Đồi cỏ hồng ngay cạnh, tháng 1 là hết mùa cỏ.', pin: 1 },
    tc:   { n: 'Tuyệt Tình Cốc', k: 'di', at: [12.0462908, 108.3385525], c: 20000, m: 90, w: 'Hồ đá cũ, xe hơi không vào tận nơi. Tính từ con đường gần nhất trên bản đồ còn khoảng 1,7 km, gặp mưa thì khó đi.', pin: 1 },
    cl:   { n: 'Làng Cù Lần', k: 'di', at: [12.0260122, 108.3636996], o: '7:30-17:00', c: 100000, m: 90, w: 'Dọc đường ít cây xăng, đổ đầy từ trong phố.', pin: 1 },
    ak:   { n: 'Đập Ankroet', k: 'di', at: [11.9921301, 108.3708251], c: 0, m: 25, pin: 1 },
    pf:   { n: 'Puppy Farm', k: 'di', at: [11.9631074, 108.388944], o: '7:30-17:30', c: 100000, m: 80, best: '8:30-11:30,13:30-16:30', bn: 'Cún ra chơi 8:30–11:30 và 13:30–16:30', pin: 1 },
    mg:   { n: 'Mongo Land', k: 'di', at: [11.9157314, 108.3392217], o: '7:00-17:00', c: 120000, m: 75, g: 'du mục', pin: 1 },
    dm:   { n: 'Miền Du Mục', k: 'di', at: [11.9380207, 108.4934006], o: '5:00-', m: 75, g: 'du mục', pin: 1 },
    dk:   { n: 'Đường hầm Điêu Khắc', k: 'di', at: [11.8825052, 108.4115694], o: '7:00-17:00', c: 90000, m: 75, pin: 1 },
    hl:   { n: 'Hồ Tuyền Lâm', k: 'di', at: [11.9003, 108.4343], c: 0, m: 40 },
    tl:   { n: 'Thiền viện Trúc Lâm', k: 'di', at: [11.9036292, 108.4357112], o: '7:00-17:00', c: 5000, m: 50, id: 'ChIJkXq2pDgVcTERV-WGDk9NtRQ' },
    dl:   { n: 'Thác Datanla', k: 'di', at: [11.9034324, 108.4496999], o: '7:30-16:30', c: 50000, m: 90, w: 'Máng trượt mua vé riêng, hỏi giá tại quầy.' },
    pr:   { n: 'Nhà ma đèo Prenn', k: 'di', at: [11.9119, 108.4487], c: 0, m: 15, w: 'Nhà có chủ, chỉ nhìn từ ngoài đường. Vị trí ghim là ước chừng.' },
    lb:   { n: 'Khu du lịch Langbiang', k: 'di', at: [12.0193208, 108.4243879], o: '7:30-17:00', c: 50000, m: 120, w: 'Xe jeep lên đỉnh Radar khoảng 120.000 đ/người, tính riêng.' },

    // Nhậu, buổi tối
    ss:   { n: '420 Sunset', k: 'toi', at: [11.9230839, 108.44083], o: '16:20-0:00', c: 120000, m: 30, best: '16:20-17:40', bn: 'Mặt trời lặn khoảng 17:39', bar: 1, w: 'Giá ước tính.', pin: 1 },
    nc:   { n: 'Nướng Chill', k: 'toi', at: [11.9309209, 108.4511945], o: '16:00-22:00', c: 200000, m: 240, bar: 1, tel: '0888 947 947', id: 'ChIJ9U2rnvwTcTERZkgvggh2nGE' },
    dn:   { n: 'Quán nhậu đêm Đức Nhất', k: 'toi', at: [11.948708, 108.4393535], o: '11:00-4:00', m: 120, bar: 1, id: 'ChIJs6_aGicTcTER5ivAkWw48KI' },
    cm:   { n: 'Chợ đêm Đà Lạt', k: 'toi', at: [11.9414015, 108.4372912], o: '17:30-', c: 0, m: 60, id: 'ChIJw-dBTv8TcTERPCSnIa35zyE' },
  },

  // Lịch gốc. d ngày thứ mấy (0 là ngày đầu), o thứ tự, t việc làm, p điểm, m số phút,
  // at giờ hẹn cố định (phút tính từ 0:00), c tiền mỗi người, by xe (car, taxi, walk), n ghi chú,
  // k tính tiền vào nhóm khác với loại của điểm.
  plan: {
    main: {
      start: '2027-01-12',
      days: [
        { t: 'Tới nơi, ăn quanh hồ', s: 480 },
        { t: 'Săn mây rồi nhậu', s: 270 },
        { t: 'Vòng Cù Lần, Mongo Land', s: 480 },
        { t: 'Ăn sáng rồi về', s: 435 },
      ],
      ppl: 0, l100: 7, gas: 19000, buf: 5,
    },
    stops: {
      a01: { d: 0, o: 10, t: 'Ăn sáng bún bò', p: 'bs', m: 45, c: 45000 },
      a02: { d: 0, o: 20, t: 'Dạo Hồ Xuân Hương', p: 'lake', m: 60, c: 0, n: 'Hành lý để trong cốp xe, giấy tờ mang theo người.' },
      a03: { d: 0, o: 30, t: 'Ngồi cà phê tới trưa', p: 'gd', m: 160, c: 45000 },
      a04: { d: 0, o: 40, t: 'Ăn trưa bánh ướt lòng gà', p: 'th', m: 45, c: 45000 },
      a05: { d: 0, o: 50, t: 'Nhận phòng', p: 'v', m: 60, at: 840, c: 600000, n: '200.000 đ mỗi đêm, 3 đêm.' },
      a06: { d: 0, o: 60, t: 'Nghỉ, tắm', p: 'v', m: 120, c: 0 },
      a07: { d: 0, o: 70, t: 'Đổ đầy xăng', p: '', m: 15, c: 0, n: 'Đổ từ tối nay để sáng mai 5:00 đi luôn. Tiền xăng xem ở phần Chi phí.' },
      a08: { d: 0, o: 80, t: 'Ăn tối lẩu gà lá é', p: 'tn', m: 75, c: 110000 },
      a09: { d: 0, o: 90, t: 'Uống sữa đậu nành', p: 'db', m: 45, c: 40000 },
      a10: { d: 0, o: 100, t: 'Mua bánh mì, về soạn đồ', p: 'v', m: 60, c: 20000, k: 'an', n: 'Để sẵn áo ấm, đặt báo thức 4:30.' },

      b01: { d: 1, o: 10, t: 'Dậy, mặc ấm', p: 'v', m: 30, c: 0 },
      b02: { d: 1, o: 20, t: 'Săn mây, ăn nhẹ', p: 'cd', m: 115, c: 30000, n: 'Mang theo bánh mì mua tối qua.' },
      b03: { d: 1, o: 30, t: 'Chụp ảnh cửa hầm', p: 'hs', m: 40, c: 0 },
      b04: { d: 1, o: 40, t: 'Thăm chùa Ve Chai', p: 'lp', m: 35, c: 5000 },
      b05: { d: 1, o: 50, t: 'Ăn trưa sớm nem nướng', p: 'bh', m: 45, c: 100000 },
      b06: { d: 1, o: 60, t: 'Tắm, ngủ bù', p: 'v', m: 215, c: 0 },
      b07: { d: 1, o: 70, t: 'Xem điêu khắc đất sét', p: 'dk', m: 75, c: 90000 },
      b08: { d: 1, o: 80, t: 'Cất xe, thay đồ', p: 'v', m: 20, c: 0, n: 'Từ đây gọi Grab hoặc taxi, xe để ở villa.' },
      b09: { d: 1, o: 90, t: 'Ngắm hoàng hôn', p: 'ss', m: 30, c: 120000, by: 'taxi' },
      b10: { d: 1, o: 100, t: 'Nhậu', p: 'nc', m: 240, at: 1080, c: 200000, by: 'taxi', n: 'Gọi giữ bàn trước.' },
      b11: { d: 1, o: 110, t: 'Về villa ngủ', p: 'v', m: 0, c: 0, by: 'taxi' },

      c01: { d: 2, o: 10, t: 'Dậy, uống nước ấm', p: 'v', m: 45, c: 0, n: 'Còn choáng thì khoan lái, lùi giờ xuất phát.' },
      c02: { d: 2, o: 20, t: 'Ăn sáng bánh canh', p: 'xa', m: 45, c: 55000 },
      c03: { d: 2, o: 30, t: 'Chơi ở Làng Cù Lần', p: 'cl', m: 90, c: 100000 },
      c04: { d: 2, o: 40, t: 'Ăn trưa trong làng', p: 'cl', m: 50, c: 80000, k: 'an', n: 'Tiền ăn ước tính.' },
      c05: { d: 2, o: 50, t: 'Ngắm đập nước', p: 'ak', m: 25, c: 0, n: 'Trễ giờ thì bỏ điểm này trước.' },
      c06: { d: 2, o: 60, t: 'Chơi với cún', p: 'pf', m: 80, c: 100000 },
      c07: { d: 2, o: 70, t: 'Chơi thảo nguyên', p: 'mg', m: 75, c: 120000 },
      c08: { d: 2, o: 80, t: 'Về villa tắm', p: 'v', m: 65, c: 0 },
      c09: { d: 2, o: 90, t: 'Ăn tối bánh bèo', p: 'bhu', m: 45, c: 45000 },
      c10: { d: 2, o: 100, t: 'Ăn chè', p: 'ch', m: 45, c: 35000 },
      c11: { d: 2, o: 110, t: 'Dạo chợ đêm', p: 'cm', m: 60, c: 0 },
      c12: { d: 2, o: 120, t: 'Gom đồ, ngủ', p: 'v', m: 20, c: 0 },

      d01: { d: 3, o: 10, t: 'Dậy, thay đồ', p: 'v', m: 30, c: 0 },
      d02: { d: 3, o: 20, t: 'Ăn sáng bánh căn', p: 'le', m: 50, c: 40000 },
      d03: { d: 3, o: 30, t: 'Tham quan dinh', p: 'd3', m: 50, c: 30000 },
      d04: { d: 3, o: 40, t: 'Dọn đồ, trả phòng', p: 'v', m: 60, c: 0 },
    },
  },
};
