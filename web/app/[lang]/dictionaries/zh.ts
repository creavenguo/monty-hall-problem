// The Simplified Chinese texts of the page, the same shape as en.ts (see it for what each text is for).
export const zh = {
  htmlLang: "zh-Hans",
  ogLocale: "zh_CN",
  title: "蒙提霍尔游戏",
  description: "在终端风格的页面里玩蒙提霍尔游戏：换门，？",
  homeScreenTitle: "蒙提霍尔",
  shareImage: "/share/en.png", // the English picture until the Chinese one is made (step 4)
  shareImageAlt: "蒙提霍尔游戏：三扇门，主持人问「换门还是不换？」",
  themes: { label: "外观", light: "浅色", dark: "深色", system: "系统" },
  languageName: "中文",
  languagesLabel: "语言",
  welcomeTitle: "蒙提霍尔游戏",
  welcomeBox: `+================================================+
|                                                |
|                  蒙提霍尔游戏                  |
|                                                |
+------------------------------------------------+
|                                                |
|  其中一扇门后面是一辆全新的「汽车」，          |
|  其余每扇门后面都是一只「山羊」。              |
|                                                |
|    1. 选一扇门。                               |
|    2. 主持人知道汽车在哪扇门后面，             |
|       会打开另一扇门，让你看到一只山羊。       |
|    3. 做决定：「坚持」原来的门，               |
|       或者「换门」到另一扇关着的门。           |
|                                                |
|  如果你最终选的门后面是汽车，                  |
|  汽车就归你了！                                |
|                                                |
+================================================+`,
  game: {
    you: "你：\u3000\u3000", // two ideographic spaces (U+3000, each as wide as a Chinese character): as wide as "主持人："
    answerLabel: "你的回答",
    invalidInput: "（输入无效，请重试。）",
    askDoors: "主持人：你想用**几扇门**来玩（至少 {min} 扇）？",
    round: "游戏进行中（第 {round} 局）",
    askDoor: "主持人：你选择**哪扇门**（1-{doors}）？",
    reveal: "（主持人打开了 **{door}** 号门，后面是一只**山羊**！）",
    askSwitchThreeDoors: "主持人：你要坚持选 {chosen} 号门，还是换到 {other} 号门？",
    askSwitch: "主持人：你要坚持选 {chosen} 号门，还是换到另一扇门（1-{doors}，{chosen} 和 {revealed} 除外）？",
    howToSwitchThreeDoors: "（输入 **y** 换门，按 **Enter** 坚持。）",
    howToSwitch: "（输入**门号**换门，按 **Enter** 坚持。）",
    switchNote: "（换门）",
    stayNote: "（坚持）",
    stayedWith: "坚持选了",
    switchedTo: "换到了",
    won: "恭喜！你{action} **{door}** 号门，赢得了**汽车**！",
    lost: "哎呀，你{action} **{door}** 号门，得到了一只**山羊**。汽车在 **{car}** 号门后面。",
    playAgain: "（按 **Enter** 再玩一局，或输入 **exit** 结束游戏。）",
    playAgainNote: "（再玩一局）",
    refresh: "（**刷新**页面即可开始新游戏。）",
    thanks: "感谢游玩！",
    doors: "门数：{doors}",
    played: "局数",
    wins: "获胜",
    winRate: "胜率",
    total: "总计",
    whenStayed: "坚持时",
    whenSwitched: "换门时",
  },
};
