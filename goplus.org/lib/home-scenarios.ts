export type HomeLocale = 'en' | 'zh-CN';

export const homeSceneMotion = {
  intervalMs: 4_000,
  springMs: 650,
  enterDelayMs: (index: number) => 60 + 28 * index,
  exitDelayMs: (index: number) => 22 * index,
};

export const gameProject = 'Waiting/xgo-home-demo';

const statisticsSource = `import (
    "c"
    "py"
    "py/statistics"
)

list := py.list(1.0, 2.0, 3.0, 4.0, 4.0)
mean := statistics.mean(list)
c.printf c"mean(1, 2, 3, 4, 4) = %f\\n", mean.float64`;

export const homeScenarios = [
  {
    id: 'engineering', filename: 'package.xgo', expected: 'XGO',
    source: 'import "strings"\n\nname := "xgo"\nprintln strings.ToUpper(name)',
    go: 'package main\n\nimport (\n    "fmt"\n    "strings"\n)\n\nfunc main() {\n    name := "xgo"\n    fmt.Println(strings.ToUpper(name))\n}',
    href: '/interoperability/go',
    en: { tab: 'Engineering', caption: 'String conversion', hint: 'Replace “xgo” with your name and run it again.', link: 'Import a Go package', lede: 'Read a familiar Go package in plain-English XGo, then run the same idea immediately.' },
    'zh-CN': { word: '开发工程项目', tab: '工程项目', caption: '字符串转换', hint: '把 “xgo” 换成你的英文名，运行后看看大写结果。', link: '导入 Go 包', lede: '用贴近日常英语的 XGo 语法调用熟悉的 Go 包，马上得到可运行的工程代码。' },
  },
  {
    id: 'data', filename: 'statistics.xgo', expected: 'mean(1, 2, 3, 4, 4) = 2.800000',
    source: statisticsSource, mode: 'demo',
    go: `package main

import "fmt"

func main() {
    values := []float64{1, 2, 3, 4, 4}
    var sum float64
    for _, value := range values {
        sum += value
    }
    fmt.Printf("mean(1, 2, 3, 4, 4) = %f\\n", sum/float64(len(values)))
}`,
    href: '/llgo/tutorials/analyze-measurements',
    en: { tab: 'Data Science', caption: 'Arithmetic mean', hint: 'This read-only demo shows a recorded result. Run it locally to try your own data.', link: 'Set up XGo with Python', lede: 'Call Python libraries from XGo to clean data and calculate statistics. Use the results directly in your Go application.' },
    'zh-CN': { word: '分析数据', tab: '数据科学', caption: '算术平均值', hint: '此示例只读，点击可查看预先算好的结果。你可以在本地换一组数据运行。', link: '配置 XGo 与 Python 环境', lede: '在 XGo 中调用 Python 库，清洗数据、计算统计指标，再把分析结果直接用于 Go 应用。' },
  },
  {
    id: 'game', href: '/xbuilder',
    en: { tab: 'STEM & Games', caption: 'Sprite movement', hint: 'Click the arrows in the lower right or use your arrow keys to guide the rabbit to the carrot.', link: 'Make a game with XBuilder', lede: 'Build 2D games with SPX, the official game engine for XGo. As in Scratch, each sprite has a script that tells it how to move and what to do when it touches another sprite.' },
    'zh-CN': { word: '制作 STEM 游戏', tab: 'STEM 与游戏', caption: '角色位移', hint: '点击游戏右下角的箭头，或按键盘方向键，带小兔子找到萝卜。', link: '用 XBuilder 制作游戏', lede: 'SPX 是 XGo 的 2D 游戏引擎。像在 Scratch 里一样，为角色编写脚本，让它们随按键移动、在碰到物体时作出反应。' },
  },
] as const;
