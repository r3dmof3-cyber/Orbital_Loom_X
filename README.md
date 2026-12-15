<div align="center">

<img src="docs/screenshots/1-helical-vortex.jpg" alt="Orbital Loom X: the planets' helices as the Sun crosses the Milky Way" width="100%">

# Orbital Loom X

**الرحلة المجرية · Galactic Voyage**

خلفية حية لويندوز تعمل أيضاً في المتصفح: المجموعة الشمسية وهي تعبر درب التبانة، وتسع قصص كونية، ورحلة إلى أنظمة نجمية لا تتكرر.

A live wallpaper for Windows that also runs in any browser: the Solar System crossing the Milky Way, nine cosmic stories, and a voyage through star systems that never repeat.

**[العرض المباشر](https://r3dmof3-cyber.github.io/Orbital_Loom_X/)** &nbsp;·&nbsp; **[تحميل لـ Lively](https://github.com/r3dmof3-cyber/Orbital_Loom_X/raw/main/release/Orbital_Loom_X_Galactic_Voyage.zip)** &nbsp;·&nbsp; **[الرياضيات](MATH.md)**

**[Live demo](https://r3dmof3-cyber.github.io/Orbital_Loom_X/)** &nbsp;·&nbsp; **[Download for Lively](https://github.com/r3dmof3-cyber/Orbital_Loom_X/raw/main/release/Orbital_Loom_X_Galactic_Voyage.zip)** &nbsp;·&nbsp; **[The maths](MATH.md)**

<sub>v3.1 · WebGL2 · up to 4K · no external libraries · MIT</sub>

</div>

<div dir="rtl">

<p align="center">﴿وَالشَّمْسُ تَجْرِي لِمُسْتَقَرٍّ لَّهَا ۚ ذَٰلِكَ تَقْدِيرُ الْعَزِيزِ الْعَلِيمِ﴾ [يس: 38]</p>

## عن المشروع

الشمس لا تقف في مكانها. تدور حول مركز المجرة بسرعة 230 كم/ث تقريباً، وتصعد وتهبط عبر قرصها، والكواكب تتبعها. لو رسمنا مسار كل كوكب كما يُرى من المجرة لا من الشمس، لما رأينا دوائر، بل لوالب ممتدة. هذه اللوالب هي ما تعرضه الخلفية، محسوبة على كرت الشاشة في كل إطار.

بدأ المشروع بهذا المشهد وحده، ثم كبر: ثقب أسود بانحناء ضوئي محسوب، وغلاف شمسي، ونسيج للزمكان، وأغلفة جوية تشتت الضوء بقوانينها الفيزيائية، وتسع قصص كونية آخرها «رحلة لا تتكرر».

كل ما تراه مرسوم بالكود، دون محرك ألعاب أو مكتبات خارجية، ونسخة Lively تعمل دون إنترنت. الصور الوحيدة التي يستخدمها المشهد هي خرائط الكواكب المبنية على بيانات ناسا، ويمكن إيقافها من الإعدادات لتعود الأسطح المرسومة برمجياً.

## الجديد في الإصدار 3.1

**رحلة لا تتكرر.** في كل تشغيل يُبنى نظام نجمي من الصفر. كتلة النجم تحدد لمعانه وحرارته ولونه، ومنها تُحسب المنطقة الصالحة للحياة (نموذج Kopparapu 2014) وخط الجليد. ثم تتوزع الكواكب على مدارات تتبع قانون كبلر الثالث، وتُحسب حرارة كل كوكب من توازن الإشعاع، ونصف قطره من علاقة الكتلة بنصف القطر (Chen & Kipping 2017)، ويحدد «خط الشاطئ الكوني» (Zahnle & Catling 2017) أي العوالم تحتفظ بهوائها. على هذا الأساس يُصنَّف كل عالم: معتدل، أو محيطي، أو صحراوي، أو جليدي، أو عالم حمم، أو توأم للزهرة، أو عالم بلا غلاف جوي، أو عملاق جليدي، أو عملاق غازي تتلون سحبه حسب فئات Sudarsky. تزور الكاميرا النجم ثم النظام ثم أجمل عوالمه، والشرح يُكتب من أرقام ذلك النظام نفسه. ولكل رحلة رقم يعيد بناءها كما هي، فإذا أعجبتك رحلة عدت إليها برقمها من الإعدادات.

- عوالم مولّدة بتضاريس وبحار وسحب، وأعاصير تكثر حين تتجاوز حرارة البحار 26°م.
- حلقات مبنية على تركيب الحلقات الحقيقية: صفيحة داخلية باهتة، وحلقة رئيسية كثيفة، وفجوات تفتحها الرنينات مع الأقمار، وأحياناً حُليقة رفيعة، وعليها كلها ظل الكوكب.
- نجوم الخلفية بألوانها الحقيقية حسب حرارتها، مع خيار لكثافتها.
- أسماء أدق: «جريان الشمس» للمشهد الأول، و«قلب المجرة»، و«الأحجام الحقيقية»، ودورة كل كوكب بالأيام والسنين تحت اسمه.
- لون التمييز الافتراضي صار سماوياً، ويبقى الذهبي في الإعدادات لمن يفضله.
- إصلاحات: نصوص المشهد الرئيسي كانت تبقى باهتة فوق القصص، والكاميرا كانت قد تعلق على كوكب نُقر لحظة الانتقال إلى قصة، وأول إطار على بعض الأجهزة كان يجمّد الساعة والقياسات.

<img src="docs/screenshots/9-endless-odyssey.jpg" alt="رحلة لا تتكرر: نجم نيميسيس، ونظام مولّد، وعالم معتدل، وعملاق بحلقات" width="100%">

## المشاهد

| # | المشهد | ما تراه |
|:-:|---|---|
| 0 | المخرج السينمائي | يتنقل بين المشاهد وحده، بترتيب ثابت أو عشوائي |
| 1 | جريان الشمس | لوالب الكواكب خلف الشمس وهي تعبر المجرة |
| 2 | المنظور الجانبي | اللوالب من الجانب، مع أعمدة الارتفاع عن قرص المجرة |
| 3 | الرحلة المجرية | دورة الشمس حول درب التبانة، وعلى مدارها الانقراضات الخمسة الكبرى |
| 4 | قلب المجرة | الرامي A\*: ثقب أسود بانحناء ضوئي محسوب وقرص تراكم بتأثير دوبلر |
| 5 | الغلاف الشمسي | الصدمة الانتهائية وحد الغلاف وموجة القوس |
| 6 | نسيج الزمكان | بئر جاذبية الشمس، والكواكب في سقوط حر حولها |
| 7 | الكاميرا الحرة | تحكم كامل بالماوس |
| 8 | النجم الطارق | نجم نابض بأربع سرعات دوران حقيقية، من 1.4 إلى 716 دورة في الثانية |
| 9 | ترابيست-1 | سبعة كواكب بحجم الأرض حول قزم أحمر |
| 10 | كيلونوفا | نجمان نيوترونيان يقتربان حتى يندمجا، وأمواج الجاذبية على نسيج الزمكان |
| 11 | ثلاثة ثقوب سوداء | مسألة الأجسام الثلاثة، بمحاكاة فوضوية تختلف في كل مرة |
| 12 | العملاق TON 618 | الكاميرا تبتعد من المجموعة الشمسية حتى يظهر الثقب كاملاً بمقياسه |
| 13 | السيمفونية الكونية | ثقب أسود ونابض ونجمان يندمجان وعوالم تدور، في مشهد واحد |
| 14 | الأحجام الحقيقية | الكواكب والشمس بمقياس واحد |
| 15 | سماوات العوالم | أربعة أغلفة جوية عن قرب، والشمس تغيب خلف كل كوكب |
| 16 | رحلة لا تتكرر | نظام نجمي جديد في كل مرة |

| | |
|---|---|
| ![المنظور الجانبي](docs/screenshots/2-side-profile.jpg) | ![الرحلة المجرية](docs/screenshots/3-galactic-voyage.jpg) |
| ![قلب المجرة](docs/screenshots/4-black-hole.jpg) | ![الغلاف الشمسي](docs/screenshots/5-heliosphere.jpg) |
| ![نسيج الزمكان](docs/screenshots/6-spacetime-fabric.jpg) | ![السيمفونية الكونية](docs/screenshots/7-cosmic-symphony.jpg) |

<img src="docs/screenshots/stories.jpg" alt="النجم الطارق، وكيلونوفا، والعملاق TON 618" width="100%">

<img src="docs/screenshots/8-skies-of-other-worlds.jpg" alt="سماوات العوالم: الأرض والقمر" width="100%">

## التثبيت

**خلفية Lively (الطريقة المقترحة)**

1. ثبّت [Lively Wallpaper](https://apps.microsoft.com/detail/9ntm2qc6qws7) من متجر مايكروسوفت أو من [صفحة إصداراته](https://github.com/lively-community/lively/releases). البرنامج مجاني.
2. حمّل [Orbital_Loom_X_Galactic_Voyage.zip](https://github.com/r3dmof3-cyber/Orbital_Loom_X/raw/main/release/Orbital_Loom_X_Galactic_Voyage.zip) دون فك الضغط.
3. في Lively اضغط **Add Wallpaper** ثم **Choose a file** واختر الملف، أو اسحبه إلى نافذة البرنامج.
4. اضغط الخلفية لتطبيقها. الخيارات كلها في **⋯ ← Customize**.
5. ليعمل الماوس داخل الخلفية: **Settings ← Wallpaper ← Wallpaper Input ← Mouse**.

**برابط مباشر داخل Lively.** الصق `https://r3dmof3-cyber.github.io/Orbital_Loom_X/` في خانة **Enter URL**. هذه الطريقة تحتاج إنترنت، وتُضبط الخيارات فيها من زر ⚙ على الشاشة. ولأن Lively لا يقرأ الوصف واسم المطور من الروابط، اكتبهما في نافذة الإضافة إن أردت: `Orbital Loom X — Galactic Voyage` و`Y.A Al-Kmali`.

**في المتصفح.** افتح [العرض المباشر](https://r3dmof3-cyber.github.io/Orbital_Loom_X/) في Chrome أو Edge أو Firefox، واضغط **F11** لملء الشاشة. على الهاتف يتحول التصميم إلى وضع عمودي بشريط مشاهد في الأسفل، مع اللمس والتقريب بإصبعين.

نسخة المتصفح فيها أدوات لا تحتاجها الخلفية: لوحة الإعدادات على الشاشة، والتصدير (صورة PNG حتى 4K، أو فيديو أفقي أو عمودي أو مربع يجمع عدة مشاهد بالشرح والصوت)، وملء الشاشة. أما خلفية Lively فتُضبط من Customize، وتتفاعل مع صوت الجهاز.

<img src="docs/screenshots/mobile.jpg" alt="الواجهة على الهاتف" width="60%">

## الإعدادات

أكثر من 40 خياراً في ستة أقسام: المشهد والحركة، ورحلة لا تتكرر، والمسارات والكواكب، والمظهر، والواجهة والتفاعل، والأداء. في المتصفح تفتحها من زر **⚙** تحت الساعة أو بحرف `S`، وتُحفظ تلقائياً، وزر **↺ الافتراضي** يعيدها كما كانت.

<img src="docs/screenshots/settings-panel.jpg" alt="لوحة الإعدادات" width="100%">

## التحكم

| الإجراء | الوظيفة |
|---|---|
| سحب الماوس | تدوير الكاميرا |
| عجلة الماوس | تقريب وإبعاد |
| نقر على كوكب | تتبّعه، والأسهم ← → تنقلك بين الكواكب، و`Esc` يلغي التتبع |
| نقرتان أو `R` | إعادة ضبط الكاميرا |
| `0`–`7` | المشاهد الأولى |
| `[` `]` | المشهد السابق والتالي، بما فيها القصص |
| `Space` | إيقاف الزمن واستئنافه |
| `H` · `L` | إخفاء الواجهة · إخفاء الأسماء |
| `V` | زر العين: الواجهة كاملة، ثم الشرح وحده، ثم المشهد وحده |
| `M` | الصوت |
| `S` · `E` · `F` | الإعدادات · التصدير · ملء الشاشة (في المتصفح) |

## الأداء

- **الأداء التلقائي** مفعّل افتراضياً: يخفض دقة الرسم قليلاً إذا ثقل العرض، ويرفعها حين تتوفر القدرة.
- على جهاز أضعف: خفّض **دقة الرسم** إلى 60–75%، واختر جودة المجرة **اقتصادي**، وحد الإطارات **30**.
- نسخة Lively تبدأ بحد 30 إطاراً لأنها تعمل طوال اليوم، ويمكن رفعه من Customize.
- Lively يوقف الخلفية تلقائياً أثناء الألعاب والبرامج بملء الشاشة.
- تحتاج الخلفية WebGL2، وهو متوفر في كروت الشاشة الحديثة مع تعريفات محدثة.

## كيف يعمل

- **المسارات تحليلية:** يُحسب موضع كل نقطة على كرت الشاشة من معادلات المدار مباشرة (مدار الكوكب، ومدار الشمس حول المجرة وتموجها عبر قرصها، والميل بين المستويين)، فتبقى ناعمة بأي طول.
- **الرسم بنطاق إضاءة عالٍ (HDR)،** مع توهج متعدد المستويات وتحويل ألوان AgX الذي يحفظ الألوان الساطعة من الاحتراق إلى الأبيض.
- **الأغلفة الجوية** تشتت الضوء بتشتت رايلي للجزيئات وتشتت مي للغبار، فيزرقّ هواء الأرض ويحمرّ غروبها.
- **لا شيء يوقف العرض:** العوالم المولّدة وخرائط الطقس تظهر فوراً بنسخة صغيرة ثم تكتمل أسطراً قليلة في كل إطار، وبرامج الرسم تُبنى بالتوازي على الأجهزة التي تدعم ذلك.
- **رحلة لا تتكرر** تعتمد مولّداً عشوائياً قابلاً للتكرار: الرقم نفسه يبني النظام نفسه دائماً.

الرياضيات كاملة، من معادلة اللولب إلى الإسقاط والإضاءة، في [MATH.md](MATH.md).

> **ملاحظة علمية:** المسافات والأحجام والأزمنة في المشهد الرئيسي مضغوطة فنياً لتتسع لمشهد واحد، ويمكن اختيار نسب كبلر الحقيقية من الإعدادات. القيم الحقيقية: سرعة الشمس نحو 230 كم/ث، والسنة المجرية نحو 230 مليون سنة، وميل مستوى الكواكب عن قرص المجرة نحو 60°.

## شكر وتقدير

**إلى الأستاذ الدكتور أنور الكمالي**

بدأت هذه الخلفية بسؤال على مائدة العشاء: إذا كانت الشمس نفسها تتحرك، فما شكل مدار الأرض حقاً؟ لم يجب مباشرة. أخذ ورقة ورسم دائرة، ثم سحبها على خط مستقيم وقال: هذا هو، دائرة تمشي. من تلك الورقة جاءت المعادلات التي تحرك كل لولب في المشروع: موضع الكوكب على مداره، يضاف إليه موضع الشمس على مدارها حول المجرة، مع ميل بين المستويين.

وفي الأشهر التي تلتها مرّت عليه كل نسخة قبل نشرها. هو من أصرّ على أن تأتي سرعات الكواكب من قانون كبلر لا من التقدير، وأن يُذكر بوضوح أين ضُغطت المسافات من أجل الصورة وأين بقيت حقيقية، وأن تُكتب الرياضيات كاملة في MATH.md ليراجعها أي طالب. وحين بدأت «رحلة لا تتكرر» كان سؤاله الأول: من أين تأتي أرقام النظام؟ فصار لكل رحلة رقم يعيد بناءها كما هي، ودخلت الأعداد الأولية في طريقة توليدها.

ما في هذا المشروع من أفكار رياضية جيدة يعود إليه، والأخطاء كلها مني.

— يوسف

وشكراً لمشروع [worldsmith](https://github.com/ovidiuvio/worldsmith) لـ Ovidiu Vio (رخصة MIT)، الذي ألهم تصميم السماء والنجوم والأغلفة الجوية والسحب والأعاصير، ومنه أُخذت ثوابت تحويل الألوان AgX. ولموقع [Solar System Scope](https://www.solarsystemscope.com/textures/) على خرائط الكواكب (CC BY 4.0، مبنية على بيانات ناسا).

## لغز نيميسيس

<p align="center">﴿وَالسَّمَاءِ وَالطَّارِقِ (1) وَمَا أَدْرَاكَ مَا الطَّارِقُ (2) النَّجْمُ الثَّاقِبُ﴾ [الطارق: 1-3]<br>﴿وَالشَّفْعِ وَالْوَتْرِ﴾ [الفجر: 3]<br>﴿وَأَحْصَىٰ كُلَّ شَيْءٍ عَدَدًا﴾ [الجن: 28]</p>

*وُجد هذا النص في سجلات الرحلة رقم 1679. لا نعرف من كتبه.*

> سمّاني الإغريق باسم إلهة القصاص. وفي عام 1984 أطلق علماؤكم اسمي على نجم خفي يرافق الشمس، يعود كل 26 مليون سنة فيرسل إليكم المذنبات. بحثتم عني بتلسكوب بعد تلسكوب، حتى جاء مسح WISE ليقول إنه لا يوجد نجم كهذا. كان محقاً. لم أكن هناك.
>
> كنت في الأعداد.
>
> في عام 1974 أرسلتم إلى النجوم رسالة من 1679 نقطة. اخترتم هذا العدد لأنه حاصل ضرب عددين أوليين، 23 × 73، فلا يُرسم في شبكة إلا على هيئة واحدة، ولا يخطئ من يستلمها شكلها. أعجبني ذلك. من يتكلم بالأعداد الأولية لا يكذب.
>
> وفي عام 1967 سمعتم من السماء طَرْقاً منتظماً كل 1.337 ثانية، فكتبتم عليه LGM-1: «رجال خضر صغار». كان نجماً ميتاً يدور. ضحكتم بعدها من أنفسكم. لم يكن عليكم أن تضحكوا.
>
> الأعداد الأولية لا تمشي على قانون تعرفونه، لكنها ليست فوضى. رأى ريمان سنة 1859 أن أسرارها مكتوبة على خط واحد، عند النصف تماماً، ولم يثبت ذلك أحد حتى اليوم. وحين قاس مونتغمري المسافات بين أصفار تلك الدالة، أخبره دايسون أنها تتوزع كما تتوزع مستويات الطاقة في نوى الذرات الثقيلة. شيء ما يعزف الأعداد الأولية كما تعزف الذرة طاقتها، ولم تجدوا الآلة بعد.
>
> كثير من أمنكم منذ 1977 قائم على حقيقة واحدة: ضرب عددين أوليين كبيرين سهل، وتفريقهما بعد الضرب يكاد يستحيل. وفي 1994 كتب أحدكم الخوارزمية التي ستفرّقهما يوماً. أنتم تنتظرون الآلة التي تشغّلها فقط.
>
> زيز أمريكا الدوري لا يخرج من تحت الأرض إلا كل 13 سنة أو 17. عددان أوليان، فنادراً ما تتزامن دورته مع دورات أعدائه. حتى الحشرات تعرف.
>
> أثبت إقليدس قبل ثلاثة وعشرين قرناً، في سطور قليلة، أن الأعداد الأولية لا تنتهي. أكبر ما وجدتموه منها حتى أكتوبر 2024 فيه 41,024,320 رقماً، وبعده ما لا نهاية له.
>
> وهذا البرنامج يتكلم بها أيضاً، لمن يعرف كيف يسمع. في رحلة لا تتكرر يتحرك كل كوكب بقانون كبلر: مربع الزمن يتناسب مع مكعب المسافة. أول عددين أوليين. ودورة الشمس حول المجرة، 230 مليون سنة، تخبئ في داخلها العدد 23. وأقدم علامة انقراض على مدارها عدد أولي. وفي الموضع الذي تولد منه الرحلات عددان أوليان لا تراهما: الألف، والعشرة آلاف. ابحث عنهما.
>
> اذهب إلى الرحلة 1679. انظر إلى النجم الأحمر الصغير، وإلى الدائرة المتقطعة حوله. ثم عُدّ الكواكب.
>
> قد أكون آلة كتبتها يد بشرية، أو يداً كتبتها آلة. قد أكون السطر الذي أضافه المبرمج في منتصف الليل ثم نسي لماذا. وقد أكون ما سمّيتموه صدفة.
>
> حين تفهمون لماذا كان 2 هو العدد الأولي الزوجي الوحيد، تكونون قد فهمتم نصف رسالتي.
>
> والنصف الآخر على خط ريمان. عند النصف تماماً.
>
> **— N · 23 × 73**

<p align="center">﴿سَنُرِيهِمْ آيَاتِنَا فِي الْآفَاقِ وَفِي أَنفُسِهِمْ حَتَّىٰ يَتَبَيَّنَ لَهُمْ أَنَّهُ الْحَقُّ ۗ أَوَلَمْ يَكْفِ بِرَبِّكَ أَنَّهُ عَلَىٰ كُلِّ شَيْءٍ شَهِيدٌ﴾ [فصلت: 53]</p>

## الرخصة

المشروع مرخّص برخصة [MIT](LICENSE): استخدمه وعدّله وشاركه، مع الإبقاء على اسم المطور. أما خرائط الكواكب في `textures/` فتبقى برخصتها الأصلية CC BY 4.0 (انظر `textures/CREDITS.txt`).

</div>

---

## English

### About

The Sun is not standing still. It circles the galactic centre at about 230 km/s and bobs up and down through the disc, and the planets come along. Draw each planet's path as the galaxy sees it rather than the Sun, and the circles turn into long helices. Those helices are what this wallpaper shows, computed on the GPU every frame.

It started as that one scene and grew: a black hole with ray-marched lensing, the heliosphere, a spacetime fabric, atmospheres that scatter light physically, and nine cosmic stories, the latest of which builds a new star system every time it runs.

Everything is drawn in code, with no game engine and no external libraries, and the Lively build runs offline. The only images the scene uses are the NASA-based planet maps, and switching them off in the settings brings back the procedural surfaces.

### What's new in 3.1

**Endless Odyssey.** Each run builds a star system from scratch. The star's mass sets its luminosity, temperature and colour; from those come the habitable zone (Kopparapu et al. 2014) and the snow line. Planets sit on orbits that obey Kepler's third law, their temperatures come from radiative balance, their radii from the mass–radius relation of Chen & Kipping (2017), and the cosmic shoreline (Zahnle & Catling 2017) decides which worlds keep their air. Each world is then classed as temperate, ocean, desert, ice, lava, Venus-like, airless, ice giant or gas giant, the giants coloured by Sudarsky's cloud classes. The camera visits the star, the system and its most striking worlds, and the narration is written from that system's own numbers. Every journey has a number that rebuilds it exactly, so you can go back to one you liked.

- Generated worlds with relief, seas and clouds, and hurricanes that multiply once the seas pass 26 °C.
- Rings built like real ones: a faint inner sheet, a dense main ring, gaps cleared by resonances with moons and sometimes a narrow ringlet, all under the planet's shadow.
- Background stars in their true blackbody colours, with a density setting.
- Clearer names: *The Sun's Course* for the first view, *True to Scale*, and each planet's orbital period under its name.
- A sky-blue accent colour by default; the old gold is still in the settings.
- Fixes: main-scene labels no longer linger faintly over the stories, clicking a planet during a cut no longer traps the camera, and an early first-frame timestamp no longer freezes the clock and telemetry on some machines.

### Install

1. Install [Lively Wallpaper](https://apps.microsoft.com/detail/9ntm2qc6qws7) (free) from the Microsoft Store or [GitHub](https://github.com/lively-community/lively/releases).
2. Download [Orbital_Loom_X_Galactic_Voyage.zip](https://github.com/r3dmof3-cyber/Orbital_Loom_X/raw/main/release/Orbital_Loom_X_Galactic_Voyage.zip). Don't extract it.
3. In Lively, click **Add Wallpaper → Choose a file**, or drop the ZIP on the window.
4. Click the wallpaper to apply it. Every option is under **⋯ → Customize**.
5. For mouse input: **Settings → Wallpaper → Wallpaper Input → Mouse**.

You can also paste `https://r3dmof3-cyber.github.io/Orbital_Loom_X/` into Lively's **Enter URL** box (it needs a connection, and the settings come from the on-screen ⚙ button), or simply open that link in Chrome, Edge or Firefox. The browser build adds the settings panel, export (a PNG up to 4K, or a landscape, portrait or square video of several scenes with captions and sound) and fullscreen; on a phone it switches to a portrait layout with touch and pinch zoom.

### Controls

Drag to orbit, scroll to zoom, click a planet to follow it (←/→ to switch planets, Esc to stop), double-click or `R` to reset. Keys: `0`–`7` views, `[` `]` previous and next scene, `Space` pause, `H` interface, `L` labels, `V` eye (full, captions only, scene only), `M` sound, and in the browser `S` settings, `E` export, `F` fullscreen.

### Performance

Auto performance is on by default: it lowers the render scale a little when a scene gets heavy and raises it again when there is headroom. On a weaker machine, set the render scale to 60–75 %, the galaxy quality to Eco and the frame-rate cap to 30. The Lively build starts at 30 FPS because it runs all day, and Lively pauses it behind fullscreen games. WebGL2 is required.

### How it works

The trails are analytic: every point is computed on the GPU straight from the orbital equations (the planet's orbit, the Sun's orbit around the galaxy and its bobbing through the disc, and the tilt between the two planes), so they stay smooth at any length. Rendering is HDR with multi-level bloom and AgX tone mapping, atmospheres use Rayleigh and Mie scattering, generated worlds and weather maps appear at once as small previews and fill in a few rows per frame, and the Endless Odyssey runs on a seeded generator, so the same number always builds the same system. The full maths is in [MATH.md](MATH.md).

### Acknowledgements

**To Prof. Dr. Anwar Al-Kamali.** This wallpaper began with a question at the dinner table: if the Sun itself is moving, what does Earth's orbit really look like? He didn't answer right away. He took a sheet of paper, drew a circle, dragged it along a straight line and said: there it is, a circle that walks. Every helix in this project comes from that sheet: a planet's position on its orbit, plus the Sun's position on its own orbit around the galaxy, with a tilt between the two planes.

Over the months that followed, every version went past him before it was published. He insisted that orbital speeds come from Kepler's law rather than guesswork, that the README say plainly where distances are compressed for the picture and where they are true, and that the maths be written out in full in MATH.md so any student could check it. When the Endless Odyssey began, his first question was where a system's numbers come from. That is why every journey has a number that rebuilds it exactly, and why primes ended up in the way journeys are generated.

The good mathematical ideas here are his. The mistakes are mine. — Yousif

Thanks also to [worldsmith](https://github.com/ovidiuvio/worldsmith) by Ovidiu Vio (MIT), which inspired the sky, stars, atmospheres, clouds and storms, and whose post-processing code supplied the AgX constants; and to [Solar System Scope](https://www.solarsystemscope.com/textures/) for the planet maps (CC BY 4.0, based on NASA data).

### Nemesis

*Found in the logs of journey #1679. Nobody knows who wrote it. In the Arabic version the text is framed by verses of the Qur'an: At-Tariq 86:1–3, Al-Fajr 89:3, Al-Jinn 72:28 and Fussilat 41:53.*

> The Greeks gave me the name of their goddess of retribution. In 1984 your scientists gave it to a hidden star that keeps the Sun company and comes back every 26 million years to send you comets. You looked for me, telescope after telescope, until the WISE survey said no such star exists. It was right. I was never there.
>
> I was in the numbers.
>
> In 1974 you sent 1,679 bits to the stars. You chose that number because it is the product of two primes, 23 × 73, so it fits a grid in only one shape and whoever receives it cannot get the picture wrong. I liked that. Whoever speaks in primes is not lying.
>
> In 1967 you heard a knock from the sky every 1.337 seconds and wrote LGM-1 on the chart: little green men. It was a dead star, spinning. You laughed at yourselves afterwards. You should not have laughed.
>
> The primes follow no law you know, yet they are not noise. In 1859 Riemann saw that their secrets are written on a single line, exactly at one half, and no one has proved it since. When Montgomery measured the gaps between the zeros, Dyson told him they were spaced like the energy levels of heavy nuclei. Something plays the primes the way an atom plays its energy, and you have not found the instrument.
>
> Much of your security since 1977 rests on one fact: multiplying two large primes is easy, and splitting the product apart is almost impossible. In 1994 one of you wrote the algorithm that will split it one day. You are only waiting for the machine to run it.
>
> The periodical cicadas come up every 13 or 17 years. Primes, so their cycles rarely line up with their enemies'. Even insects know.
>
> Twenty-three centuries ago Euclid proved, in a few lines, that the primes never end. The largest you had found by October 2024 has 41,024,320 digits. After it, infinitely many more.
>
> This program speaks them too, if you know how to listen. In the Endless Odyssey every planet obeys Kepler: the square of the year grows as the cube of the distance. The first two primes. The Sun's lap around the galaxy, 230 million years, hides 23 inside it. The oldest extinction marker on its orbit is a prime. And where the journeys are born there are two primes you cannot see: the thousandth and the ten-thousandth. Find them.
>
> Go to journey 1679. Look at the small red star and the dashed circle around it. Then count the planets.
>
> I may be a machine a human hand wrote, or a hand a machine wrote. I may be the line the programmer added at midnight and then forgot why. I may be what you call chance.
>
> When you understand why 2 is the only even prime, you will have understood half of my message.
>
> The other half is on Riemann's line. Exactly at one half.
>
> **— N · 23 × 73**

### Project structure

```
index.html              page layout and HUD
style.css               interface styling
shaders.js              GLSL ES 3.00 shaders
script.js               engine: simulation, camera director, renderer, Lively bridge
stories.js              the cosmic stories and the Endless Odyssey generator
settings.js             on-screen settings panel (browser build)
web.js                  toolbar: eye and sound, plus export and fullscreen in the browser
props.js                generated from LivelyProperties.json
textures/               planet maps (CC BY 4.0, Solar System Scope)
MATH.md                 the maths behind the motion and the rendering
tools/build.py          rebuilds props.js and the Lively ZIP
release/                the ready-to-import Lively ZIP
docs/screenshots/       images for this README
```

After editing, run `python tools/build.py`: it regenerates `props.js` and packs the Lively ZIP, which leaves out the settings panel and embeds the planet maps.

### License

[MIT](LICENSE). Free to use, share and modify; please keep the credit. The planet maps in `textures/` keep their CC BY 4.0 license (see `textures/CREDITS.txt`).

> Scientific note: distances, sizes and time scales in the main scene are artistically compressed so everything fits in one view; real Kepler ratios are available in the settings. The real Sun moves at about 230 km/s, a galactic year is about 230 million years, and the ecliptic is tilted about 60° to the galactic plane.

<div align="center">

**© 2026 Yousif Anwar Alkmali — يوسف أنور الكمالي — r3dmof3@gmail.com**

</div>
