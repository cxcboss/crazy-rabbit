# 《兔耳狂拍》声音素材

音效和配乐使用下列 CC0 录音。本项目对录音做了剪辑、滤波、淡入淡出和音量校准。配乐及结算旋律为项目编排，由录音采样在浏览器内演奏。

| 作者与来源 | 用到的原始录音 | 游戏用途 |
| --- | --- | --- |
| Bart，[Squeak toy sounds](https://opengameart.org/content/squeak-toy-sounds) | `squeak1.wav`、`squeak2.wav`、`squeak3.wav`、`squeak5.wav`（文件名前缀 `squeak toy - `） | 旋风、击飞、冲刺、被围 |
| Jordan Irwin (AntumDeluge)，[Thwack Sounds](https://opengameart.org/content/thwack-sounds) | `thwack-01.wav`、`thwack-06.wav`、`thwack-07.wav` | 三种耳击 |
| rubberduck，[100 CC0 SFX](https://opengameart.org/node/85570) | `hit_01–04`、`paper_01/02/04`、`wooden_01/03`、`metal_05`、`dishes_04`、`plop_01/02`、`switch_01`、`spring_05` | 脚步、转圈、撞墙、格挡、胡萝卜、按钮与跳跃 |
| reelworldstudio，[Cartoon Boing.wav](https://freesound.org/people/reelworldstudio/sounds/161122/) | 口弦录音（页面试听版） | 跳跃、失败尾音 |
| Versilian Studios，[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Marimba Outrigger F3/C4/G4/F5、Upright Nr. 1 C4/C5 pp、Solo Contrabass Pizz A1 v1 RR1/RR2、Cello Section pizzT C3 v1 RR1、Camo's Shaker 1/4。录音 Sam Gossner、Simon Dalzell。 | 背景音乐、连击、奖励与结算 |

[samples.js](samples.js) 中的采样为 22,050 Hz 单声道 16 位小端 PCM，经 Base64 封装。以普通脚本加载后，本地双击打开和 GitHub Pages 都走同一播放链路，首次按键可同步解码。播放与混音在 [engine.js](engine.js) 中。
