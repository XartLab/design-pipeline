# 13 · 口播与语音

可选语音的路径与许可原则见[可选语音指南](voice-configuration.md)，命令与引擎见[语音与混音](../../voice-and-mix.md)。

已有录音先沿用；需要新配音时，按用户选择用本机引擎合成（`audio speak`：系统声音、Piper 或 sherpa-onnx），或沿用用户在别处复刻好交来的录音。已有音轨的时长拟合与电平匹配用`tools/art-motion/voice.py`，见[离线语音处理](../../../tools/art-motion/assets-audio.md#process-a-supplied-voice-track)。

每次生成只出一条，不自动执行三候选或ASR。补配用`voice.py`的`--fit-seconds`拟合时长、`--match-db`匹配电平（取目标平均 dB，不读参考音轨），完成后仍要核实台词、专名、接缝和字幕。需要电话、广播、机器人等质感或房间、大厅的空间感时用`audio treat`；人声、音乐、音效合成一轨用`audio mix`。
