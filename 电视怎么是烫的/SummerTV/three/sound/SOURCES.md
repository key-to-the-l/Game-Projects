# 动作声音来源

人和物件的声音来自实录，按接触时刻从物件所在位置播放。下列录音已在 Freesound 页面核对为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)；write 的 CC0 依据 Space Station 14 的署名文件，未核对原页面。游戏使用其中的单声道短切片。

| 游戏文件 | 原录音与作者 | 用在哪里 |
|---|---|---|
| fry_loop、egg_in、flip_sizzle | [Egg frying in pan — Squidems](https://freesound.org/people/Squidems/sounds/709951/) | 蛋下锅的一声、持续煎蛋声、翻面后的新一阵油响 |
| ignite、knob | [Turning on Gas Stove.wav — TheSupremeMuffinPooter](https://freesound.org/people/TheSupremeMuffinPooter/sounds/525273/) | 拧旋钮点火、关火 |
| crack、shell | [egg - crack 01.wav — Anthousai](https://freesound.org/people/Anthousai/sounds/336613/) | 在锅沿磕蛋、掰开蛋壳 |
| scrape1–3、metal | [Plastic Spatula on Non Stick pan.wav — miwilson](https://freesound.org/people/miwilson/sounds/546452/) | 锅铲铲入、拨动、轻碰锅面 |
| plate | [Ceramic Plate Set Down.wav — bbrocer](https://freesound.org/people/bbrocer/sounds/382643/) | 蛋落在瓷盘上 |
| put、take | [R19-09-Putting Objects onto Wooden Table.wav — craigsmith](https://freesound.org/people/craigsmith/sounds/481870/) | 放下锅铲和手柄、拿起物件 |
| step1–4 | [Footsteps indoors wood floor.wav — jedg](https://freesound.org/people/jedg/sounds/505832/) | 木地板脚步，四个落脚轮换；家长的步子更慢、更沉 |
| chair、chair_up | [Chair sitting_1(creak, wood).WAV — o_ciz](https://freesound.org/people/o_ciz/sounds/475493/) | 坐下、起身时木椅受力 |
| paper | [Tissue Pull — OwlStorm](https://freesound.org/people/OwlStorm/sounds/320153/) | 抽纸巾擦嘴 |
| page | [Book Turn Page 1.wav — esperri](https://freesound.org/people/esperri/sounds/119126/) | 作业本翻页、递作业本 |
| write | [Pen Clicks and Writing on Paper — PDaefaul](https://freesound.org/people/PDaefaul/sounds/631971/) | 写字。取自 Krunklehorn 为 [Space Station 14](https://github.com/space-wizards/space-station-14/tree/master/Resources/Audio/Items/Paper) 剪辑的 paper_scribble1.ogg |
| bite、chew | [Chewing nuts.m4a — tea333](https://freesound.org/people/tea333/sounds/575856/) | 咬下、咀嚼 |
| open、close | [Fridge_Filled_Open_Close_Bottles.wav — LamaMakesMusic](https://freesound.org/people/LamaMakesMusic/sounds/403527/) | 冰箱开门、关门 |
| button | [Xbox controller buttons — davidbain](https://freesound.org/people/davidbain/sounds/567149/) | 手柄和遥控器按键 |
| tv_on、tv_hum | [tv_switch_on — vhoyer](https://freesound.org/people/vhoyer/sounds/869535/) | 电视开机、显像管底噪 |
| tv_off | [Turning the TV off — Cloud-10](https://freesound.org/people/Cloud-10/sounds/648174/) | 电视关机 |
| snore | [Snoring lightly — HenKonen](https://freesound.org/people/HenKonen/sounds/757240/) | 家长睡觉时的鼾声 |
| shower | [Shower Running (no reverb) — SpooksJH](https://freesound.org/people/SpooksJH/sounds/802544/) | 洗澡的水声 |
| curtain | [Shower Curtain Pull Plastic — aldenroth2](https://freesound.org/people/aldenroth2/sounds/272034/) | 拉浴帘 |
| yawn | [Yawn 1 — OwlStorm](https://freesound.org/people/OwlStorm/sounds/151240/) | 躺下时和累倒时的哈欠 |
| door | [Door open close int flat hard 1.wav — deleted_user_2104797](https://freesound.org/people/deleted_user_2104797/sounds/324509/) | 入户门开关 |
| lock | [Key Locking Door — qubodup](https://freesound.org/people/qubodup/sounds/737284/) | 回家开锁 |
| keys | [Keys Jingling Recording — heidicolorado](https://freesound.org/people/heidicolorado/sounds/827504/) | 出门和回家的钥匙声 |

两类声音由脚本合成：game_loop 是卡带机自己发出的方波小曲，ui_gain、ui_caught、ui_wrong、ui_finish 是得分、被抓、指认失败和结算的短提示音。

[制作脚本](../../tools/build_foley.py)记录每个切片的起点、长度、淡入淡出和循环处理。把上表录音的预览文件按 Freesound 编号存成 `<编号>.mp3`（书写声存成 `scribble.ogg`），即可重新生成全部 WAV。

## 暑假来电 · 1.2

新增六段原创合成音频，采样率 24 kHz。`landline` 是双频座机铃，`whistle` 为两声口哨，`tape_key` 是卡键声，`fan_motor` 叠加电机低频与风声，`courtyard` 混合蝉鸣和自行车铃。`cassette_side_a` 为 12 秒的原创磁带曲。所有声音从发声位置播放。
