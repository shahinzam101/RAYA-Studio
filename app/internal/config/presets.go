package config

import "strings"

const (
	SamplePortrait  = "behrad-ghasemi"
	KashefPortrait  = "sadra-kashef"
	ZenouziPortrait = "jafar-zenouzi"
)

func WorkshopPreset() Slate {
	enter, exit := 1200, 1300
	return Slate{
		Heading: "Prompt 2 Product", Subtitle: "از ایده تا اولین محصول با هوش مصنوعی",
		Logo: true, Countdown: true, ReturnSeconds: 600, Theme: "light", Mood: "promo", Look: SceneLook{Enter: &enter, Exit: &exit},
		Promo: &Promo{
			Speaker: "مهندس بهراد قاسمی", Role: "متخصص هوش مصنوعی و برنامه‌نویس", Portrait: SamplePortrait, Cutout: true,
			OrgLabel: "جشنوارهٔ ایده تا محصول", Date: "دوشنبه ۲۳ آذر", Time: "۱۹:۰۰", Venue: "آنلاین در آپارات",
			URL: "https://www.aparat.com/uni_urumia", QR: "https://www.aparat.com/uni_urumia",
			Highlights:  []string{"مدیر اجرایی جبل القمر", "هم‌بنیان‌گذار CS50xURMIA"},
			Description: "همراه با ارائهٔ گواهی از پردیس علم و فناوری",
		},
	}
}

func WebinarPresets() []Slate {
	const stream = "https://www.aparat.com/uni_urumia/live"
	enter, exit := 1200, 1300
	newWebinar := func(heading, subtitle string, promo Promo) Slate {
		promo.Format = "webinar"
		promo.Cutout = true
		promo.OrgLabel = "جشنوارهٔ ایده تا محصول"
		promo.Time, promo.Venue = "۱۹:۰۰", "آنلاین در آپارات"
		promo.URL, promo.QR = stream, stream
		promo.Description = "همراه با ارائهٔ گواهی از پردیس علم و فناوری"
		return Slate{
			Heading: heading, Subtitle: subtitle, Logo: true, Countdown: true, ReturnSeconds: 600, Theme: "light", Mood: "promo",
			Look: SceneLook{Enter: &enter, Exit: &exit}, Promo: &promo,
		}
	}
	return []Slate{
		newWebinar("هنر اقناع در ارائه ایده", "از شناخت معیارهای داوری تا دفاع مؤثر", Promo{
			Speaker: "دکتر سید صدرا کاشف", Role: "عضو هیئت علمی گروه مخابرات مهندسی برق دانشگاه ارومیه",
			Portrait: KashefPortrait, Date: "چهارشنبه ۲۵ آذر",
			Highlights: []string{"دبیر علمی رویداد از ایده تا محصول دانشگاه ارومیه"},
		}),
		newWebinar("از ایده تا بیزینس", "طراحی مدل کسب‌وکار برای ایده‌های نوآورانه", Promo{
			Speaker: "سیدجعفر زنوزی", Role: "عضو هیئت علمی دانشکدهٔ اقتصاد و مدیریت دانشگاه ارومیه",
			Portrait: ZenouziPortrait, Date: "پنجشنبه ۲۶ آذر",
			Highlights: []string{"عضو هیئت مدیره منطقهٔ آزاد تجاری و صنعتی ماکو", "رئیس هیئت مدیرهٔ شرکت پگاه آذربایجان غربی"},
		}),
	}
}

func MessageDefaults() []Message {
	fixtures := []struct{ name, category, text, icon string }{
		{"وب‌سایت جشنواره", "راهنما", "برای اطلاعات بیشتر به i2p.urmia.ac.ir مراجعه کنید.", "website"},
		{"اینستاگرام", "شبکه‌های اجتماعی", "برای اطلاع از برنامه‌ها ما را در اینستاگرام دنبال کنید.", "instagram"},
		{"تلگرام", "شبکه‌های اجتماعی", "ما را در تلگرام دنبال کنید.", "telegram"},
		{"برنامهٔ کارگاه‌ها", "کارگاه", "برای مشاهدهٔ برنامه‌ها QR Code را اسکن کنید.", "qr"},
		{"ادامهٔ برنامه", "برنامه", "تا دقایقی دیگر بخش بعدی برنامه آغاز می‌شود.", "info"},
		{"سپاسگزاری", "برنامه", "از همراهی شما سپاسگزاریم.", ""},
	}
	presets := make([]Message, 0, len(fixtures))
	for _, item := range fixtures {
		presets = append(presets, Message{
			Name: item.name, Category: item.category, Text: item.text, Mode: "bar",
			Theme: "dark", Lines: 2, Hold: 10, Label: "اطلاعیه", Icon: item.icon, Speed: 105,
		})
	}
	presets = append(presets, JudgingMessagePresets()...)
	return presets
}

func JudgingMessagePresets() []Message {
	items := []struct {
		name, category, label, text string
		lines, hold                 int
	}{
		{"اسلاید ۱ · راهنمای داوری", "اسلاید ۱ · راهنمای داوری", "راهنمای داوری", "هر پرسش با سه گزینه ارزیابی می‌شود: بله / تاحدی / خیر · فروش، نمونه و رقم مالی الزامی نیست.", 2, 20},

		{"اسلاید ۲ · پرسش‌های ۱ و ۲ (با هم)", "اسلاید ۲ · پرسش‌های ۱ و ۲", "پرسش‌های داوری ۱ و ۲", "۱. آیا تیم با بیان یک موقعیت مشخص توضیح داد چه مشکلی وجود دارد؟\n۲. آیا با اشاره به شدت، تکرار یا پیامدهای مشکل نشان داد که حل آن ارزشمند است؟", 4, 25},
		{"پرسش ۱ · بیان موقعیت و مشکل", "اسلاید ۲ · پرسش‌های ۱ و ۲", "پرسش داوری ۱", "آیا تیم با بیان یک موقعیت مشخص توضیح داد چه مشکلی وجود دارد؟", 2, 20},
		{"پرسش ۲ · اهمیت و پیامد مشکل", "اسلاید ۲ · پرسش‌های ۱ و ۲", "پرسش داوری ۲", "آیا با اشاره به شدت، تکرار یا پیامدهای مشکل نشان داد که حل آن ارزشمند است؟", 2, 20},

		{"اسلاید ۳ · پرسش‌های ۳ و ۴ (با هم)", "اسلاید ۳ · پرسش‌های ۳ و ۴", "پرسش‌های داوری ۳ و ۴", "۳. آیا تیم به‌روشنی مشخص کرد چه ابزار، خدمت، روش یا تغییری پیشنهاد می‌کند، نه فقط چه هدفی دارد؟\n۴. آیا توضیح داد راه‌حل پیشنهادی چگونه و از چه طریقی مشکل را کاهش می‌دهد؟", 4, 25},
		{"پرسش ۳ · ماهیت دقیق پیشنهاد", "اسلاید ۳ · پرسش‌های ۳ و ۴", "پرسش داوری ۳", "آیا تیم به‌روشنی مشخص کرد چه ابزار، خدمت، روش یا تغییری پیشنهاد می‌کند، نه فقط چه هدفی دارد؟", 2, 20},
		{"پرسش ۴ · سازوکار کاهش مشکل", "اسلاید ۳ · پرسش‌های ۳ و ۴", "پرسش داوری ۴", "آیا توضیح داد راه‌حل پیشنهادی چگونه و از چه طریقی مشکل را کاهش می‌دهد؟", 2, 20},

		{"اسلاید ۴ · پرسش‌های ۵ و ۶ (با هم)", "اسلاید ۴ · پرسش‌های ۵ و ۶", "پرسش‌های داوری ۵ و ۶", "۵. آیا تیم توضیح داد اکنون برای حل این مشکل چه کاری انجام می‌شود و روش موجود چه کمبودی دارد؟\n۶. آیا ایده، راهی تازه یا بهبودی مشخص و ارزشمند نسبت به وضعیت موجود ارائه می‌کند؟", 4, 25},
		{"پرسش ۵ · روش فعلی و کمبود آن", "اسلاید ۴ · پرسش‌های ۵ و ۶", "پرسش داوری ۵", "آیا تیم توضیح داد اکنون برای حل این مشکل چه کاری انجام می‌شود و روش موجود چه کمبودی دارد؟", 2, 20},
		{"پرسش ۶ · بهبود نسبت به وضع موجود", "اسلاید ۴ · پرسش‌های ۵ و ۶", "پرسش داوری ۶", "آیا ایده، راهی تازه یا بهبودی مشخص و ارزشمند نسبت به وضعیت موجود ارائه می‌کند؟", 2, 20},

		{"اسلاید ۵ · پرسش‌های ۷ و ۸ (با هم)", "اسلاید ۵ · پرسش‌های ۷ و ۸", "پرسش‌های داوری ۷ و ۸", "۷. آیا نخستین گروه استفاده‌کنندگان یا بهره‌مندان ایده با یک ویژگی مرتبط مشخص شده‌اند؟\n۸. آیا تیم برای وجود این نیاز، نشانه‌ای مشخص یا روشی مناسب برای بررسی آن ارائه کرد؟", 4, 25},
		{"پرسش ۷ · نخستین گروه مخاطب", "اسلاید ۵ · پرسش‌های ۷ و ۸", "پرسش داوری ۷", "آیا نخستین گروه استفاده‌کنندگان یا بهره‌مندان ایده با یک ویژگی مرتبط مشخص شده‌اند؟", 2, 20},
		{"پرسش ۸ · شاهد یا نشانهٔ نیاز", "اسلاید ۵ · پرسش‌های ۷ و ۸", "پرسش داوری ۸", "آیا تیم برای وجود این نیاز، نشانه‌ای مشخص یا روشی مناسب برای بررسی آن ارائه کرد؟", 2, 20},

		{"اسلاید ۶ · پرسش‌های ۹، ۱۰ و ۱۱ (با هم)", "اسلاید ۶ · پرسش‌های ۹ تا ۱۱", "پرسش‌های ۹، ۱۰ و ۱۱", "۹. آیا تیم راهی عملی برای معرفی ایده به نخستین مخاطبان یا دریافت نظر آن‌ها پیشنهاد داد؟\n۱۰. آیا تیم یک دلیل واقعی برای استقبال نکردن مخاطبان یا دشواری پذیرش ایده بیان کرد؟\n۱۱. آیا مشخص کرد چه فرد یا نهادی ممکن است به دلیل منافع ایده، هزینه یا امکانات لازم را تأمین کند؟", 6, 30},
		{"پرسش ۹ · معرفی به نخستین مخاطبان", "اسلاید ۶ · پرسش‌های ۹ تا ۱۱", "پرسش داوری ۹", "آیا تیم راهی عملی برای معرفی ایده به نخستین مخاطبان یا دریافت نظر آن‌ها پیشنهاد داد؟", 2, 20},
		{"پرسش ۱۰ · مانع پذیرش مخاطبان", "اسلاید ۶ · پرسش‌های ۹ تا ۱۱", "پرسش داوری ۱۰", "آیا تیم یک دلیل واقعی برای استقبال نکردن مخاطبان یا دشواری پذیرش ایده بیان کرد؟", 2, 20},
		{"پرسش ۱۱ · حامی و تأمین امکانات", "اسلاید ۶ · پرسش‌های ۹ تا ۱۱", "پرسش داوری ۱۱", "آیا مشخص کرد چه فرد یا نهادی ممکن است به دلیل منافع ایده، هزینه یا امکانات لازم را تأمین کند؟", 2, 20},
		{"اسلاید ۶ · نکتهٔ طرح غیرتجاری", "اسلاید ۶ · پرسش‌های ۹ تا ۱۱", "نکتهٔ طرح غیرتجاری", "در طرح غیرتجاری از «مخاطب و حامی» استفاده شود، نه «مشتری و خریدار».", 2, 18},

		{"اسلاید ۷ · پرسش‌های ۱۲، ۱۳ و ۱۴ (با هم)", "اسلاید ۷ · پرسش‌های ۱۲ تا ۱۴", "پرسش‌های ۱۲، ۱۳ و ۱۴", "۱۲. آیا تیم توضیح داد برای عملی شدن ایده، در قدم اول چه کاری باید انجام شود؟\n۱۳. آیا تیم یکی از نیازها یا محدودیت‌های مهم اجرا را شناخت و راهی قابل تصور برای تأمین یا مدیریت آن ارائه کرد؟\n۱۴. آیا تیم یک بررسی یا آزمون کوچک و مرتبط برای سنجش اولیه درستی یا کارکرد ایده پیشنهاد داد؟", 6, 30},
		{"پرسش ۱۲ · قدم اول اجرا", "اسلاید ۷ · پرسش‌های ۱۲ تا ۱۴", "پرسش داوری ۱۲", "آیا تیم توضیح داد برای عملی شدن ایده، در قدم اول چه کاری باید انجام شود؟", 2, 20},
		{"پرسش ۱۳ · نیاز یا محدودیت اجرا", "اسلاید ۷ · پرسش‌های ۱۲ تا ۱۴", "پرسش داوری ۱۳", "آیا تیم یکی از نیازها یا محدودیت‌های مهم اجرا را شناخت و راهی قابل تصور برای تأمین یا مدیریت آن ارائه کرد؟", 2, 20},
		{"پرسش ۱۴ · آزمون کوچک اولیه", "اسلاید ۷ · پرسش‌های ۱۲ تا ۱۴", "پرسش داوری ۱۴", "آیا تیم یک بررسی یا آزمون کوچک و مرتبط برای سنجش اولیه درستی یا کارکرد ایده پیشنهاد داد؟", 2, 20},

		{"اسلاید ۸ · پرسش ۱۵ (مقیاس‌پذیری)", "اسلاید ۸ · پرسش ۱۵", "پرسش داوری ۱۵", "موضوع مقیاس‌پذیری ایده: آیا ایده قابل توسعه به گروه‌های بیشتری است یا صرفاً برای این مسئله؟", 2, 22},

		{"اسلاید ۹ · پرسش‌های ۱۶، ۱۷ و ۱۸ (با هم)", "اسلاید ۹ · پرسش‌های ۱۶ تا ۱۸", "پرسش‌های ۱۶، ۱۷ و ۱۸", "۱۶. آیا حداقل یک مهارت، دانش یا تجربه مرتبط با پیشبرد ایده در میان اعضای تیم معرفی شد؟\n۱۷. آیا تیم مشخص کرد برای ادامه مسیر به چه تخصص یا کمکی نیاز دارد و چگونه می‌تواند آن را تأمین کند؟\n۱۸. آیا برای قدم بعدی، یک کار مشخص، مسئول انجام آن و نتیجه مورد انتظار تعیین شده است؟", 6, 30},
		{"پرسش ۱۶ · مهارت و تجربهٔ تیم", "اسلاید ۹ · پرسش‌های ۱۶ تا ۱۸", "پرسش داوری ۱۶", "آیا حداقل یک مهارت، دانش یا تجربه مرتبط با پیشبرد ایده در میان اعضای تیم معرفی شد؟", 2, 20},
		{"پرسش ۱۷ · تخصص یا کمک مورد نیاز", "اسلاید ۹ · پرسش‌های ۱۶ تا ۱۸", "پرسش داوری ۱۷", "آیا تیم مشخص کرد برای ادامه مسیر به چه تخصص یا کمک مورد نیاز دارد و چگونه می‌تواند آن را تأمین کند؟", 2, 20},
		{"پرسش ۱۸ · کار مشخص و مسئول قدم بعدی", "اسلاید ۹ · پرسش‌های ۱۶ تا ۱۸", "پرسش داوری ۱۸", "آیا برای قدم بعدی، یک کار مشخص، مسئول انجام آن و نتیجه مورد انتظار تعیین شده است؟", 2, 20},

		{"اسلاید ۱۰ · پرسش‌های ۱۹ و ۲۰ (با هم)", "اسلاید ۱۰ · پرسش‌های ۱۹ و ۲۰", "پرسش‌های داوری ۱۹ و ۲۰", "۱۹. آیا ارائه به‌گونه‌ای بود که مسئله، راه‌حل و فایده اصلی ایده به‌روشنی قابل درک باشد؟\n۲۰. آیا تیم در پاسخ به سؤال «چه چیزی درباره ایده شما هنوز قطعی نیست؟» یک مورد مهم و مشخص را بیان کرد؟", 4, 25},
		{"پرسش ۱۹ · وضوح مسئله، راه‌حل و فایده", "اسلاید ۱۰ · پرسش‌های ۱۹ و ۲۰", "پرسش داوری ۱۹", "آیا ارائه به‌گونه‌ای بود که مسئله، راه‌حل و فایده اصلی ایده به‌روشنی قابل درک باشد؟", 2, 20},
		{"پرسش ۲۰ · فرض یا عدم قطعیت اصلی", "اسلاید ۱۰ · پرسش‌های ۱۹ و ۲۰", "پرسش داوری ۲۰", "آیا تیم در پاسخ به سؤال «چه چیزی درباره ایده شما هنوز قطعی نیست؟» یک مورد مهم و مشخص را بیان کرد؟", 2, 20},
	}
	presets := make([]Message, 0, len(items))
	for _, item := range items {
		presets = append(presets, Message{
			Name: item.name, Category: item.category, Text: item.text, Mode: "bar",
			Theme: "dark", Lines: item.lines, Hold: item.hold, Label: item.label, Icon: "info", Speed: 105,
		})
	}
	return presets
}

func defaultStylesMap() map[string]Style {
	style := func(position string, hold int) Style {
		return Style{Position: position, Scale: 1, FontSize: 46, Hold: hold, Enter: 700, Exit: 600}
	}
	fullExitStyle := func(position string) Style {
		s := style(position, 0)
		s.Exit = 900
		return s
	}
	return map[string]Style{
		"lower": style("bottom-right", 8), "social": style("bottom-right", 8),
		"event": style("top-right", 0), "university": style("top-left", 0), "sponsor": style("top-left", 8),
		"countdown": fullExitStyle("top-center"), "ticker": style("bottom-center", 12), "message": style("bottom-center", 0),
		"qr": style("bottom-left", 12), "segment": style("top-center", 7), "screen": fullExitStyle("center"), "results": fullExitStyle("center"),
	}
}

func defaultKeysMap() map[string]string {
	return map[string]string{
		"presenter": "F1", "guest": "F2", "website": "F3", "instagram": "F4",
		"sponsor": "F5", "ticker": "F6", "qr": "F7", "clear": "Escape",
	}
}

// Defaults returns the legacy I2P Festival configuration defaults.
func Defaults() Config {
	return NewI2PConfig()
}

// isUntouchedSampleResults checks whether persisted boards still hold only the legacy
// placeholder "(نمونه)" strings so untouched boards can upgrade cleanly to realistic demo teams.
func isUntouchedSampleResults(boards []ResultBoard) bool {
	if len(boards) == 0 {
		return false
	}
	for _, b := range boards {
		if len(b.Rows) == 0 {
			return false
		}
		for _, r := range b.Rows {
			team := r.Values["team"]
			if !strings.Contains(team, "عنوان ایده یا تیم") || !strings.Contains(team, "(نمونه)") {
				return false
			}
		}
	}
	return true
}

// FacultyResultPresets returns the 11 customizable faculty result tables for Urmia University / I2P Stage 1,
// populated with realistic, clearly-fictional demo teams (varying counts, multi-winners, layouts & pagination).
func FacultyResultPresets() []ResultBoard {
	type teamSeed struct {
		rank, team, members, status, badge string
		winner                             bool
	}
	type facSeed struct {
		id, name, layout, theme, accent string
		pageSize                        int
		autoCycle                       bool
		teams                           []teamSeed
	}
	makeRow := func(t teamSeed) ResultRow {
		return ResultRow{
			Values: map[string]string{
				"rank":    t.rank,
				"team":    t.team,
				"members": t.members,
				"status":  t.status,
			},
			Badge:  t.badge,
			Winner: t.winner,
		}
	}
	faculties := []facSeed{
		{
			id: "fac-literature", name: "دانشکدهٔ ادبیات و علوم انسانی", layout: "podium", theme: "dark", accent: "#f59e5b",
			teams: []teamSeed{
				{"۱", "آوای بوم — پلتفرم گردشگری فرهنگی آذربایجان", "سارا موسوی، نگین رضایی", "راه‌یافته به فینال", "برگزیده اول", true},
				{"۲", "گنجینهٔ دیجیتال نسخ خطی ارومیه", "امیرحسین مرادی، زهرا کاظمی", "راه‌یافته به فینال", "برگزیده دوم", true},
				{"۳", "پادکست‌ساز هوشمند محتوای ادبی فارسی", "مهدی قاسمی، فاطمه رحیمی", "راه‌یافته به فینال", "برگزیده سوم", true},
				{"۴", "سامانهٔ ویراستاری و تحلیل متون تاریخی", "نرگس احمدی", "راه‌یافته", "", false},
				{"۵", "بازی روایی آموزش تاریخ محلی", "حسین اکبری، مریم نوری", "شایسته تقدیر", "", false},
				{"۶", "اپلیکیشن قصه‌گویی دوزبانهٔ کودک", "الهام شریفی", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-economics", name: "دانشکدهٔ اقتصاد و مدیریت", layout: "cards", theme: "dark", accent: "#3b82f6",
			teams: []teamSeed{
				{"۱", "همیار مالی — مدیریت نقدینگی کسب‌وکارهای خرد", "علیرضا حسینی، مهسا کریمی", "راه‌یافته به فینال", "رتبه برتر", true},
				{"۲", "اکوچین — زنجیرهٔ تأمین شفاف محصولات بومی", "رضا جعفری، پویا امینی", "راه‌یافته به فینال", "برگزیده", true},
				{"۳", "فین‌یار دانشجویی — پس‌انداز خرد گروهی", "زینب طاهری، محمد صادقی", "راه‌یافته به فینال", "برگزیده", true},
				{"۴", "داشبورد هوشمند پیش‌بینی تقاضای اصناف", "سینا محمودی", "راه‌یافته", "", false},
				{"۵", "بازارچهٔ B2B صنایع دستی استان", "فاطمه صالحی، هانیه فرهادی", "راه‌یافته", "", false},
				{"۶", "ارزش‌سنجی استارتاپ‌های نوپا با هوش مصنوعی", "نیما باقری", "شایسته تقدیر", "", false},
				{"۷", "تعاونی آنلاین خرید مستقیم روستایی", "مینا رستمی", "شایسته تقدیر", "", false},
				{"۸", "مربی دیجیتال مهارت‌های مذاکره", "پارسا علیزاده", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-ece", name: "دانشکدهٔ برق، کامپیوتر و فناوری‌های پیشرفته", layout: "podium", theme: "dark", accent: "#ff7849", pageSize: 8, autoCycle: true,
			teams: []teamSeed{
				{"۱", "بینایار — تشخیص هوشمند آفات باغات سیب", "محمدمهدی رضایی، زهرا خانی", "راه‌یافته به فینال", "برگزیده طلایی", true},
				{"۲", "گریدپالس — پایش لحظه‌ای مصرف شبکهٔ برق", "امیرعلی کریمی، سجاد موسوی", "راه‌یافته به فینال", "برگزیده نقره‌ای", true},
				{"۳", "آواک — دستیار صوتی فارسی برای ناشنوایان", "مریم صادقی، نسترن حسنی", "راه‌یافته به فینال", "برگزیده برنزی", true},
				{"۴", "دژامن — سپر کشف نفوذ شبکه‌های صنعتی", "علی محمدی، حسین قربانی", "راه‌یافته به فینال", "برگزیده ویژه", true},
				{"۵", "نوروا — سیستم ترافیک هوشمند چهارراه‌ها", "پویا نجفی، آرش فتحی", "راه‌یافته", "", false},
				{"۶", "رادار خاک — گرهٔ اینترنت اشیای کم‌مصرف", "ابوالفضل اکبری", "راه‌یافته", "", false},
				{"۷", "مدی‌سنس — ساعت هوشمند تشخیص آریتمی", "فاطمه جلیلی، سحر رحمانی", "راه‌یافته", "", false},
				{"۸", "کدیار — پلتفرم ارزیابی خودکار الگوریتم", "ماهان عباسی", "شایسته تقدیر", "", false},
				{"۹", "سایه‌بان خورشیدی ردیاب دو‌محوره", "مصطفی زمانی", "شایسته تقدیر", "", false},
				{"۱۰", "دوقلوی دیجیتال خط تولید لبنیات", "کیان حسینی، رضا یوسفی", "شایسته تقدیر", "", false},
				{"۱۱", "ترجمهٔ زندهٔ زبان اشاره با دوربین موبایل", "هدی مرادی", "شایسته تقدیر", "", false},
				{"۱۲", "پایش هوشمند کیفیت هوا با پهپاد کوچک", "عرفان شیری", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-veterinary", name: "دانشکدهٔ دامپزشکی", layout: "cards", theme: "dark", accent: "#10b981",
			teams: []teamSeed{
				{"۱", "وت‌کیت — تشخیص سریع تب مالت در دامداری", "دکتر بهار احمدی، سینا قادری", "راه‌یافته به فینال", "برگزیده اول", true},
				{"۲", "بایولاکت — مکمل پروبیوتیک بومی دام سبک", "رضا نوروزی، مهدیه طالبی", "راه‌یافته به فینال", "برگزیده دوم", true},
				{"۳", "دام‌یار — گردنبند پایش فحلی و سلامت گاو", "امیر فتح‌الهی، زهرا کرمی", "راه‌یافته به فینال", "برگزیده سوم", true},
				{"۴", "ژل گیاهی ترمیم‌کنندهٔ زخم دام", "نگار محمدپور", "راه‌یافته", "", false},
				{"۵", "بانک دادهٔ تصویری انگل‌های دامپزشکی", "سعید رحمانی", "راه‌یافته", "", false},
				{"۶", "پلتفرم تله‌وت برای مناطق عشایری", "محدثه شمس، امیر اسدی", "شایسته تقدیر", "", false},
				{"۷", "بسته‌بندی ضدمیکروبی تخم‌مرغ‌های ارگانیک", "فائزه امیری", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-chemistry", name: "دانشکدهٔ شیمی", layout: "table", theme: "dark", accent: "#06b6d4",
			teams: []teamSeed{
				{"۱", "نانوکلین — جاذب زیستی حذف فلزات سنگین پساب", "فاطمه حیدری، مجتبی صالحی", "راه‌یافته به فینال", "برگزیده", true},
				{"۲", "گرین‌فیلم — پوشش زیست‌تخریب‌پذیر بستهٔ میوه", "سارا صفری، آیدا حسینی", "راه‌یافته به فینال", "برگزیده", true},
				{"۳", "سنسور کاغذی تشخیص سریع تقلب لبنیات", "مهدی مرادی، حدیث رضایی", "راه‌یافته به فینال", "برگزیده", true},
				{"۴", "کاتالیست سبز تولید بیودیزل از پسماند روغن", "آرش جعفری", "راه‌یافته", "", false},
				{"۵", "رنگ‌دانهٔ طبیعی مقاوم برای نساجی سنتی", "پریا اکبری", "راه‌یافته", "", false},
				{"۶", "ژل جاذب رطوبت هوشمند برای سردخانه", "میلاد کریمی", "شایسته تقدیر", "", false},
				{"۷", "فرمولاسیون ضدعفونی‌کنندهٔ گیاهی بی‌بو", "ملیکا نجفی", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-science", name: "دانشکدهٔ علوم پایه", layout: "cards", theme: "atmosphere", accent: "#8b5cf6",
			teams: []teamSeed{
				{"۱", "لیک‌واتچ — پیش‌بینی تراز دریاچه ارومیه با دادهٔ ماهواره", "نیلوفر قاسمی، محمدحسین زمانی", "راه‌یافته به فینال", "برگزیده اول", true},
				{"۲", "فوتولب — کیت آزمایشگاه فیزیک جیبی مدارس", "احسان رحیمی، سپیده علوی", "راه‌یافته به فینال", "برگزیده دوم", true},
				{"۳", "بایواپ — آنالیز سریع ژن‌های مقاوم به شوری", "رها محمودی، مهرداد ناصری", "راه‌یافته به فینال", "برگزیده سوم", true},
				{"۴", "اپتیک‌اسکن — طیف‌سنج ارزان‌قیمت زعفران", "کیارش طاهری", "راه‌یافته", "", false},
				{"۵", "شبیه‌ساز تعاملی ریاضی برای دبیرستان", "نازنین صادقی", "راه‌یافته", "", false},
				{"۶", "نشانگر فلورسنت تشخیص آلودگی آب", "رضا اسماعیل‌زاده", "شایسته تقدیر", "", false},
				{"۷", "دستیار آمار زیستی برای پایان‌نامه‌ها", "معصومه حسنی", "شایسته تقدیر", "", false},
				{"۸", "تبدیل پسماند گیاهی به کربن فعال", "دانیال خلیلی", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-sport", name: "دانشکدهٔ علوم ورزشی", layout: "podium", theme: "dark", accent: "#14b8a6",
			teams: []teamSeed{
				{"۱", "کین‌اسمارت — تحلیل آنلاین فرم دویدن با موبایل", "امیر رضاپور، هستی محمدی", "راه‌یافته به فینال", "برگزیده اول", true},
				{"۲", "کمپ‌یار — برنامهٔ تمرین شخصی‌سازی‌شدهٔ تیمی", "محمدرضا جلیلی، پرهام کریمی", "راه‌یافته به فینال", "برگزیده دوم", true},
				{"۳", "کفی هوشمند پیشگیری از آسیب زانو", "سارا شریعتی", "راه‌یافته", "", false},
				{"۴", "باشگاه سلامت آنلاین ویژهٔ سالمندان", "مرتضی احمدی", "راه‌یافته", "", false},
				{"۵", "نرم‌افزار پایش تغذیهٔ ورزشکاران نوجوان", "مهسا نوری", "شایسته تقدیر", "", false},
				{"۶", "پلتفرم رزرو هوشمند سالن‌های ورزشی شهر", "سامان امینی", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-engineering", name: "دانشکدهٔ فنی و مهندسی", layout: "cards", theme: "dark", accent: "#f59e0b", pageSize: 8, autoCycle: true,
			teams: []teamSeed{
				{"۱", "توربوآب — شیر هوشمند کاهش ۴۰٪ مصرف آب", "مهدی حسینی، سعید باقری", "راه‌یافته به فینال", "برگزیده اول", true},
				{"۲", "آجرسبز — بلوک ساختمانی از پسماند معدنی", "زهرا اکبری، حمیدرضایی", "راه‌یافته به فینال", "برگزیده دوم", true},
				{"۳", "روبوپک — ربات سورتینگ سریع سیب در سردخانه", "پارسا فتحی، میلاد شمس", "راه‌یافته به فینال", "برگزیده سوم", true},
				{"۴", "سازهٔ سبک ضدزلزله برای مناطق روستایی", "رضا طاهری، مریم عباسی", "راه‌یافته به فینال", "برگزیده ویژه", true},
				{"۵", "فلوگارد — پایش نشتی خطوط آب شهری", "امیرمحمد نوری", "راه‌یافته به فینال", "برگزیده ویژه", true},
				{"۶", "مبدل حرارتی فشرده برای گلخانه‌ها", "علیرضا کاظمی", "راه‌یافته", "", false},
				{"۷", "چاپگر سه‌بعدی قطعات پلیمری مقاوم", "فاطمه مرادی", "راه‌یافته", "", false},
				{"۸", "آسفالت خودترمیم‌شونده با الیاف بازیافتی", "حامد قربانی", "راه‌یافته", "", false},
				{"۹", "سیستم بازیافت حرارت دودکش نانوایی", "نسترن صالحی", "راه‌یافته", "", false},
				{"۱۰", "پایهٔ خورشیدی پارکینگ هوشمند", "سینا موسوی", "شایسته تقدیر", "", false},
				{"۱۱", "حسگر خوردگی لوله‌های نفت و گاز", "مهرداد رحیمی", "شایسته تقدیر", "", false},
				{"۱۲", "خشک‌کن میوه با پمپ حرارتی کم‌مصرف", "بهنام جعفری", "شایسته تقدیر", "", false},
				{"۱۳", "کیت بازوی رباتیک آموزشی بومی", "آتنا یوسفی", "شایسته تقدیر", "", false},
				{"۱۴", "سیمان کم‌کربن با سربارهٔ بومی", "یاسین امیری", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-agriculture", name: "دانشکدهٔ کشاورزی", layout: "podium", theme: "dark", accent: "#22c55e", pageSize: 7, autoCycle: true,
			teams: []teamSeed{
				{"۱", "باغ‌هوش — آبیاری قطره‌ای خودکار با حسگر خاک", "محمد کریمی، زینب رضایی", "راه‌یافته به فینال", "برگزیده طلایی", true},
				{"۲", "سیب‌یار — انبار هوشمند کنترل رطوبت میوه", "علی اکبری، نگین صادقی", "راه‌یافته به فینال", "برگزیده نقره‌ای", true},
				{"۳", "بایواگری — کود زیستی مقاوم به خشکی", "فاطمه جعفری، مهدی رحمانی", "راه‌یافته به فینال", "برگزیده برنزی", true},
				{"۴", "تک‌درخت — شناسنامهٔ دیجیتال صادرات سیب ارومیه", "رضا صالحی", "راه‌یافته به فینال", "برگزیده ویژه", true},
				{"۵", "پهپاد سم‌پاش دقیق با مصرف کمتر سم", "امیرحسین نجفی", "راه‌یافته", "", false},
				{"۶", "گلخانهٔ عمودی شهری با نور LED هوشمند", "سحر محمدی", "راه‌یافته", "", false},
				{"۷", "بذرهای پوشش‌دار مناسب خاک‌های شور", "مرتضی خانی", "راه‌یافته", "", false},
				{"۸", "خوراک دام فرآوری‌شده از تفالهٔ سیب", "هدی مرادی", "شایسته تقدیر", "", false},
				{"۹", "بازار فروش مستقیم محصولات ارگانیک", "سهیل فرهادی", "شایسته تقدیر", "", false},
				{"۱۰", "دستگاه کوچک روغن‌کشی سرد بذر انگور", "مینا اسدی", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-architecture", name: "دانشکدهٔ معماری، شهرسازی و هنر", layout: "cards", theme: "dark", accent: "#ec4899",
			teams: []teamSeed{
				{"۱", "نوربوم — پنل نمای متحرک اقلیمی", "پریسا طاهری، آرمان موسوی", "راه‌یافته به فینال", "برگزیده اول", true},
				{"۲", "کوچه‌شهر — نقشهٔ پیاده‌مدار بافت تاریخی ارومیه", "نازنین باقری، مهدی حسنی", "راه‌یافته به فینال", "برگزیده دوم", true},
				{"۳", "مبلمان شهری خورشیدی با شارژر بی‌سیم", "سهند کریمی، ملیکا اکبری", "راه‌یافته به فینال", "برگزیده سوم", true},
				{"۴", "واقعیت افزودهٔ مرمت بناهای تاریخی", "رویا شمس", "راه‌یافته", "", false},
				{"۵", "ماژول زیست‌بام سبک برای آپارتمان‌ها", "کیان رحیمی", "راه‌یافته", "", false},
				{"۶", "بسته‌بندی هنری با الهام از نقوش قره کلیسا", "غزاله نوری", "شایسته تقدیر", "", false},
				{"۷", "پلتفرم اجارهٔ موقت غرفه‌های نمایشگاهی", "فرهاد امینی", "شایسته تقدیر", "", false},
			},
		},
		{
			id: "fac-natural-resources", name: "دانشکدهٔ منابع طبیعی", layout: "table", theme: "dark", accent: "#34d399",
			teams: []teamSeed{
				{"۱", "جنگل‌بان هوشمند — هشدار زودهنگام آتش‌سوزی", "میلاد رضایی، زهرا فرهادی", "راه‌یافته به فینال", "برگزیده اول", true},
				{"۲", "تله‌اکو — پایش تنوع زیستی تالاب‌های آذربایجان", "سارا قاسمی، حسین امیری", "راه‌یافته به فینال", "برگزیده دوم", true},
				{"۳", "آب‌خیز — مدل‌سازی هوشمند جلوگیری از فرسایش", "محمد صادقی", "راه‌یافته به فینال", "برگزیده سوم", true},
				{"۴", "بسته‌بندی نهال‌های بیابان‌زدایی با الیاف طبیعی", "الهام کاظمی", "راه‌یافته", "", false},
				{"۵", "سامانهٔ هوشمند رصد گردوغبار منطقه‌ای", "رضا رحمانی", "شایسته تقدیر", "", false},
				{"۶", "اکوتور — اپلیکیشن راهنمای طبیعت‌گردی مسئولانه", "مریم زمانی", "شایسته تقدیر", "", false},
			},
		},
	}

	boards := make([]ResultBoard, 0, len(faculties))
	for _, fac := range faculties {
		enter, exit := 900, 900
		rows := make([]ResultRow, 0, len(fac.teams))
		for _, t := range fac.teams {
			rows = append(rows, makeRow(t))
		}
		boards = append(boards, ResultBoard{
			ID:           fac.id,
			Name:         fac.name,
			Eyebrow:      "نتایج مرحلهٔ اول • بخش دانشکده‌ای",
			Subtitle:     "برگزیدگان راه‌یافته به مرحلهٔ نهایی جشنوارهٔ ایده تا محصول",
			Footnote:     "داده‌های نمایشی پیش‌فرض — پیش از پخش رسمی با فهرست نهایی داوری جایگزین شود.",
			Theme:        fac.theme,
			Accent:       fac.accent,
			Layout:       fac.layout,
			PageSize:     fac.pageSize,
			AutoCycle:    fac.autoCycle,
			CycleSeconds: 8,
			Logo:         true,
			Look:         SceneLook{Enter: &enter, Exit: &exit},
			Columns: []ResultColumn{
				{Key: "rank", Label: "رتبه"},
				{Key: "team", Label: "نام تیم / طرح"},
				{Key: "members", Label: "سرگروه / اعضا"},
				{Key: "status", Label: "وضعیت"},
			},
			Rows: rows,
		})
	}
	return boards
}

// NewI2PConfig returns the built-in I2P Festival profile configuration.
func NewI2PConfig() Config {
	cfg := Config{
		Messages:    MessageDefaults(),
		MessageLook: MessageLook{Padding: 20, Margin: 18, Radius: 19, Font: 38, Opacity: .94, Accent: "#d69267", Align: "right", Border: "edge"},
		Version:     1, WorkshopPresetAdded: true, WebinarPresetsAdded: true, JudgingPresetsAdded: true, PromoCountdownAdded: true, ApologyPresetAdded: true, ResultsTeaserAdded: true, ResultsPresetsAdded: true,
		Results: FacultyResultPresets(),
		Theme:   "dark", LowerThird: "editorial",
		Presenter: Guest{Name: "نام نمونهٔ مجری", Title: "مجری برنامه", Category: "I2P"},
		Guests: []Guest{
			{Name: "نام نمونهٔ مهمان", Title: "سخنران", Organization: "جشنوارهٔ ایده تا محصول"},
			{Name: "Sample Guest", Title: "Panelist", Organization: "I2P Festival"},
		},
		Links: []Link{
			{Platform: "website", Label: "وب‌سایت", Value: "i2p.urmia.ac.ir"},
			{Platform: "instagram", Label: "اینستاگرام"},
			{Platform: "telegram", Label: "تلگرام"},
			{Platform: "linkedin", Label: "لینکدین"},
			{Platform: "custom", Label: "سایر"},
		},
		SocialMode: "together", SocialPlatforms: []string{"website", "instagram"}, SocialInterval: 300,
		Sponsors: []Sponsor{}, SponsorInterval: 15,
		Countdown: CountdownConfig{Heading: "تا آغاز پخش زنده I2P", Seconds: 300, Mode: "duration", AutoHide: true, Theme: "light", Logo: true},
		Ticker:    TickerConfig{Messages: []string{"به جشنوارهٔ ایده تا محصول خوش آمدید"}, Speed: 95},
		QR:        QRConfig{URL: "https://i2p.urmia.ac.ir", Title: "وب‌سایت جشنواره", Size: 280},
		Segments:  []string{"افتتاحیه", "گفت‌وگو با مهمان", "رقابت", "ارائه", "اهدای جوایز", "اختتامیه"},
		Slates: []Slate{
			{Heading: "تا آغاز پخش زنده", Subtitle: "جشنوارهٔ ایده تا محصول", Logo: true, Theme: "light", Mood: "soon", Countdown: true},
			{Heading: "میان‌برنامه", Subtitle: "تا دقایقی دیگر همراهتان هستیم", Logo: true, Theme: "light", Mood: "interval"},
			{Heading: "وقفهٔ فنی", Subtitle: "در حال بررسی ارتباط هستیم", Logo: true, Theme: "light", Mood: "technical"},
			{Heading: "پایان برنامه", Subtitle: "جشنوارهٔ ایده تا محصول", Logo: true, Theme: "light", Mood: "ending"},
			{Heading: "از همراهی شما سپاسگزاریم", Logo: true, Theme: "light", Mood: "thanks"},
			{Heading: "زمان استراحت", Subtitle: "تا ادامهٔ برنامه", Logo: true, Theme: "light", Mood: "break", Countdown: true, ReturnSeconds: 300},
			WorkshopPreset(),
		},
		Styles: defaultStylesMap(),
		Brand: Branding{
			BuiltInBrand: "i2p", OrgLabel: "جشنوارهٔ ایده تا محصول", ThanksEyebrow: "جشنوارهٔ ایده تا محصول",
			Navy: "#101D32", Orange: "#FF7828", White: "#F5F5F5", Ink: "#0B1220",
			Safe: 64, Opacity: 1, Animate: true, UniversityOpacity: 1, UniversityScale: 1,
		},
		Keys: defaultKeysMap(),
	}
	cfg.Slates = append(cfg.Slates, WebinarPresets()...)
	cfg.Slates = append(cfg.Slates, ResultsTeaserPreset(true))
	cfg.Slates = append(cfg.Slates, ApologyPreset(true))
	return cfg
}

// ResultsTeaserPreset returns the live countdown teaser slate for the Stage 1 results broadcast.
// It sets expectations for the host-led opening segment before revealing the 11 faculty boards.
func ResultsTeaserPreset(i2p bool) Slate {
	enter, exit := 1050, 950
	subtitle := "آغاز با گفت‌وگو و جمع‌بندی زنده با مجری، سپس معرفی برگزیدگان ۱۱ دانشکده"
	if !i2p {
		subtitle = "آغاز با خوش‌آمدگویی مجری و سپس اعلام برگزیدگان"
	}
	return Slate{
		Heading:       "آیین اعلام نتایج مرحلهٔ اول",
		Subtitle:      subtitle,
		Logo:          i2p,
		Theme:         "dark",
		Mood:          "results-teaser",
		Countdown:     true,
		ReturnSeconds: 600,
		Look:          SceneLook{Enter: &enter, Exit: &exit},
	}
}

// ApologyPreset returns a calm, dignified full-screen slate for unexpected cancellations or speaker delays.
func ApologyPreset(i2p bool) Slate {
	enter, exit := 1000, 900
	subtitle := "به‌دلیل بروز مشکل غیرمنتظره و عدم امکان حضور سخنران، این نشست در زمان دیگری برگزار می‌شود. زمان جدید متعاقباً اطلاع‌رسانی خواهد شد."
	if i2p {
		subtitle = "به‌دلیل بروز مشکل غیرمنتظره و عدم امکان حضور مدرس، این جلسه در زمان دیگری برگزار می‌شود. زمان جدید از طریق وب‌سایت و شبکه‌های اجتماعی اطلاع‌رسانی خواهد شد."
	}
	return Slate{
		Heading:  "با پوزش از همراهان گرامی",
		Subtitle: subtitle,
		Logo:     i2p,
		Theme:    "dark",
		Mood:     "apology",
		Still:    false,
		Look:     SceneLook{Enter: &enter, Exit: &exit},
	}
}

// NewBlankConfig returns an event-agnostic RAYA Blank Studio configuration
// with zero I2P, Urmia University, or festival-specific strings or presets.
func NewBlankConfig() Config {
	return Config{
		Messages:    []Message{},
		MessageLook: MessageLook{Padding: 20, Margin: 18, Radius: 19, Font: 38, Opacity: .94, Accent: "#3978F6", Align: "right", Border: "edge"},
		Version:     1, WorkshopPresetAdded: true, WebinarPresetsAdded: true, JudgingPresetsAdded: true, PromoCountdownAdded: true, ApologyPresetAdded: true, ResultsTeaserAdded: true, ResultsPresetsAdded: true,
		Results: []ResultBoard{},
		Theme:   "dark", LowerThird: "editorial",
		Presenter: Guest{Name: "نام مجری", Title: "مجری برنامه"},
		Guests:    []Guest{},
		Links: []Link{
			{Platform: "website", Label: "وب‌سایت"},
			{Platform: "instagram", Label: "اینستاگرام"},
			{Platform: "telegram", Label: "تلگرام"},
			{Platform: "linkedin", Label: "لینکدین"},
			{Platform: "custom", Label: "سایر"},
		},
		SocialMode: "together", SocialPlatforms: []string{"website", "instagram"}, SocialInterval: 300,
		Sponsors: []Sponsor{}, SponsorInterval: 15,
		Countdown: CountdownConfig{Heading: "تا آغاز برنامه", Seconds: 300, Mode: "duration", AutoHide: true, Theme: "light", Logo: false},
		Ticker:    TickerConfig{Messages: []string{"به برنامه خوش آمدید"}, Speed: 95},
		QR:        QRConfig{URL: "", Title: "لینک برنامه", Size: 280},
		Segments:  []string{"بخش اول", "گفت‌وگو", "جمع‌بندی"},
		Slates: []Slate{
			{Heading: "تا آغاز برنامه", Subtitle: "به‌زودی همراه شما هستیم", Logo: false, Theme: "light", Mood: "soon", Countdown: true},
			{Heading: "میان‌برنامه", Subtitle: "تا دقایقی دیگر برمی‌گردیم", Logo: false, Theme: "light", Mood: "interval"},
			{Heading: "وقفهٔ فنی", Subtitle: "در حال بررسی ارتباط هستیم", Logo: false, Theme: "light", Mood: "technical"},
			{Heading: "پایان برنامه", Subtitle: "از همراهی شما متشکریم", Logo: false, Theme: "light", Mood: "ending"},
			{Heading: "با سپاس از همراهی شما", Logo: false, Theme: "light", Mood: "thanks"},
			{Heading: "زمان استراحت", Subtitle: "تا ادامهٔ برنامه", Logo: false, Theme: "light", Mood: "break", Countdown: true, ReturnSeconds: 300},
			ApologyPreset(false),
		},
		Styles: defaultStylesMap(),
		Brand: Branding{
			BuiltInBrand: "none",
			Navy:         "#161B26", Orange: "#3978F6", White: "#F7F8FA", Ink: "#111318",
			Safe: 64, Opacity: 1, Animate: true, UniversityOpacity: 1, UniversityScale: 1,
		},
		Keys: defaultKeysMap(),
	}
}

func BuiltInProfiles() []Profile {
	profiles := []Profile{
		{
			ID:           "blank-studio",
			Name:         "استودیوی خالی",
			Description:  "شروع تمیز و بدون محتوای پیش‌فرض رویداد",
			BuiltIn:      true,
			BuiltInBrand: "none",
			Config:       NewBlankConfig(),
		},
	}
	if !IncludeFestivalPreset {
		return profiles
	}
	return append(profiles, Profile{
		ID:           "i2p-festival",
		Name:         "جشنوارهٔ ایده تا محصول (I2P)",
		Description:  "پیش‌تنظیم کامل جشنوارهٔ I2P همراه با لوگوها، پروموها و اسلایدهای داوری",
		BuiltIn:      true,
		BuiltInBrand: "i2p",
		Config:       NewI2PConfig(),
	})
}
