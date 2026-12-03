---
title: Skill 实战教学，从制作到维护的完整指南
speaker: Gary Chen
date: 2026-04-25
video: https://www.youtube.com/watch?v=PuqX3Kv2ino
duration: 19:54
takeaways:
  - 什么时候做 Skill：重复性高、含 AI 不知道的 domain knowledge、做错成本高，三个信号不用凑齐，先做，用不到再删。
  - 怎么写：description 同时写清做什么和何时用，正文给执行心法而不是窄 SOP；细节拆到 `references/`，确定性操作写成 `scripts/`。
  - 怎么维护：新模型出来时拿掉为旧模型打的补丁，工作流跑完让 agent 复盘；agent 写入前要人来确认。
---

# Skill 实战教学，从制作到维护的完整指南

> ***👉 [视频原片](https://www.youtube.com/watch?v=PuqX3Kv2ino)***
>
> *整理自 2026-04-25 Gary Chen 的 YouTube 视频「Skill 實戰教學，從製作到維護的完整指南」，以 Gary 的第一人称整理，章节与视频一致。配图截自视频，点击配图可以跳转到视频的对应片段。*

## 1. Skill 基本结构

前阵子我发了一期介绍 skills 的视频，底下很多人想看 skills 的实战教学，所以我来了。

写 skill 这件事本身不难。难的是写出一个不用主动要求、agent 会在需要的时候自己触发、产出稳定，而且长期下来人类有能力维护的 skill。

过去这一年，我替各式各样的公司与团队打造了上百个 skill。

这篇文章从如何判断制作 skill 的时机出发，一路讲到实际的制作方法，以及几个常见的踩坑点，让大家看完就能动手打造属于自己的 skill，给工作流提速。

我先花一分钟给新观众补一下先备知识。

**Skill 本质上就是一个文件夹，里面通常有三种东西：**

[![Skill 文件夹里的三种东西](figures/f-0044.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=31s)

- **`SKILL.md`**：最主要的 skill 文件。最上面那段叫 frontmatter，内容包含这个 skill 的名字（`name`）和描述（`description`），下面是要传授给 agent 的方法论；
- **`references/`**：放参考资料，通常是不需要每次都载入的文件；
- **`scripts/`**：放让 agent 可以直接执行的脚本。

`scripts/` 的用法是这样的：如果有一套固定的流程，希望用更传统、更稳定的方式确保它标准化，就可以把逻辑写进脚本里。agent 不需要自己想，只负责执行这套脚本。

**这个结构搭配一个很关键的机制，叫渐进式披露。**

简单讲就是分三层：

[![渐进式披露的三层载入](figures/f-0135.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=65s)

1. Claude 启动的时候，每个 skill 只载入它的 `name` 和 `description`，大概只需要 100 个 token，让它知道有这个 skill 可以用就好；
2. 对话内容触发到某个 skill，才载入它完整的 `SKILL.md`；
3. `references/` 和 `scripts/` 只有在真的需要的时候才载入，没用到就完全不会占据 context window（AI 一次能看到的数据）。

这就是为什么可以在系统里挂很多个 skill，agent 的 context 却不会被塞爆。

## 2. 什么时候该做 Skill

很多人遇到的第一个障碍，是完全不知道从哪里开始。

要解决这个问题，重点是回头观察自己现有的工作流。

**三个信号，帮大家判断一件事是否值得做成 skill：**

[![值得做成 skill 的三个信号](figures/f-0245.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=109s)

- **重复性高，步骤固定**：同一类型的任务一再出现，每次的执行流程几乎相同，需要在不同对话里一直重复相同的指令或提示，这件事就该被封装成 skill；
- **Domain knowledge**：也就是自己做事的门道，而且这个门道是 AI 不知道的，比如项目的路径规范、公司自己的文件格式；
- **做错成本高**：做错的成本很高，所以需要标准化的质量。

第二个信号多说两句。项目的路径规范、公司的文件格式这些东西，模型在训练的时候没有 access 拿到这些数据，自然无从得知，结果就是每次都要在对话里重新交代。

把这样的事情做成 skill，AI 就能学会这套做事逻辑和独有的领域知识，省去一直重复讲的时间。

第三个信号指的是：任务产出的文件或行为一旦出错，会很困扰、很麻烦，或者这份产出需要对外交付、让人直接使用。这时可以用 skill 强制规范执行流程，减少因为模型自由发挥导致的质量不稳定。

总结一下这三点：高频触发、domain knowledge、高出错成本。

**不用精打细算。**

不用去想“这三个条件我是不是只符合一个，所以没必要做成 skill”。现在制作 skill 的成本真的低到不能再低，与其花时间想，不如直接开做，做完发现用不到再删掉就好。

举一个上班族常见的例子：

[![每周花一小时准备周会报告的流程](figures/f-0319.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=184s)

如果每周都要花一个小时准备周会报告，查找自己的工作日志、过去一周的会议记录，还有自己某个项目的进展，最后把这些信息汇总在一起，整理成老板想看的格式，那就应该把这件事做成一个 skill。

这篇文章就用做周会报告这个例子，从前期制作到后期维护，从头到尾完整走一遍。

## 3. Skill 的两种做法

我平常做 skill 有两条路：

[![做 Skill 的两条路](figures/f-0340.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=208s)

- **逆向工程（reverse engineering）**：从已经跑过的 session 里把做法抽出来；
- **自己 brain dump**：把想达成的目的、标准化的流程告诉 AI。

**第一条路，逆向工程。**

我觉得这是一个不错、而且对新手友善的起点。

以周会报告为例，具体做法是：周三早上开一个新的 session，跟 agent 说：

[![周三早上对 agent 说的话](figures/f-0408.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=220s)

> 今天下午我要报告给老板听。内容包括上周的实现进度、我预计的下一步，以及项目的卡点。请你连接我的 Google Drive 找工作日志，进到 GitHub 查看我过去一周的所有 commit，然后汇总成一份 markdown 文件。

这个过程中 AI 可能会出错，可能会有权限问题，两边协作了一个小时，不断调整，最后完成任务。

看到最终产出、对结果也很满意的时候，千万不要急着把这个 session 关掉，因为这就是最值钱的 context。

这时候有两个做法。

如果用的是 Claude，官方有个 skill 叫 skill-creator，可以直接用这段提示词：

[![用 skill-creator 把对话转成 skill](figures/f-0443.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=256s)

> 请使用 skill-creator skill，把我们刚刚的对话转成一份可重复使用的 skill，确保下次我有一样的任务时，我们不会像刚刚那样不断调整、出错。

skill-creator 的安装方法也很简单，直接去 Claude 的官方 marketplace 就可以安装。不知道怎么装的话，直接跟 Claude 说“请你帮我安装 Anthropic 官方推出的 skill-creator skill”，然后按着它的指令做就好。

这个做法不是 Claude 专属的。网上有很多开源的 skill 可以达到一样的效果。

甚至什么都不用安装：还是刚刚那段提示词，只是把前面换成“请你先上网搜索制作 agent skill 的 best practice”，后半段跟刚刚一模一样。

**第二条路，主动发起。**

脑中已经有一个想法，但还没有实际的 session、也没有实际做过，没东西可以逆向工程。这时候就把自己的想法丢出来：告诉 AI 想达成什么目的、想象中的执行流程长什么样、可能会遇到什么难点，然后请它做成 skill。

以周会的例子来说，可以这样写：

[![brain dump 的提示词](figures/f-0541.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=315s)

> 从现在开始我每周都要做一份报告给我的主管，我希望你可以协助我制作一份 skill，帮助我加快这个任务的执行速度。我想象中的流程是先去 Google Drive 捞取相关的文件，然后再去 GitHub 把这周的 commit 都整理下来，最后根据我们公司的周会报告格式，整理出最终的文件。以上是我初步的想法，请整理成一份可以让你之后重复执行这个任务的 skill。在开始做之前，如果有任何不清楚的地方，请先跟我厘清，不要直接开始做。

就这么简单，skill 的制作不需要亲自动手写。

当然，这不是说只要动嘴就好，这一点后面会再展开。

**在这个阶段，任务是把自己的意图和目的厘清。**

要让 AI 可以理解想达成什么目的。真的不要小看厘清并表达清楚自己的意图这件事，大多数人打开 ChatGPT 的时候，可能都没有想清楚自己到底要什么。

各位要建立一个心态：不要一直问 AI 能为自己做什么，而是反过来想，有没有把上下文、约束、方法和目标，准备到足够让 AI 成功交付。

做 skill 其实就是在做这件事，是在当 AI 的 PM。

总结一下，通常建立 skill 有两种方法：

- 从既有的工作流程中逆向工程，把它提取出来做成 skill；
- 把 AI 当成 thinking partner，直接请它根据目标做一份 skill。

**一个进阶的小技巧：evaluation-driven development。**

这是 Anthropic 官方的叫法：

[![Evaluation-Driven Development 三步](figures/f-0643.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=386s)

意思是，在做一个 skill 之前，先让 AI 试着做一次这个任务，什么方法论都不要给，然后看它卡在哪里、哪里需要补充。

这些卡点才是真正该人为填补的空白，而不是自己脑补出来的规则。

skill 的优化也是一样的道理。绝对不是跟 AI 说“再试一次”，而是回头问：到底缺的是什么？是缺工具、缺规则、缺文件，还是缺一个更清楚的验收标准？

真正有效的 skill 迭代，补的是系统缺口，不是像抽签一样一直重跑。

很多人的 skill 写了一大堆废话，都是 AI 有能力自己判断的事情。这样做通常有两个坏处：

- token 烧得比较快；
- 写得越多通常代表规则越多，规则越多也就代表 agent 的弹性越少。

## 4. 三个常见踩坑点

讲完怎么制作 skill，接着分享几个大多数人常犯的错误。

**第一个坑：agent 不去使用这份 skill。**

按照刚才的方法做出了第一版 skill，开开心心存到文件夹里，开了新的对话，讲了跟那个 skill 相关的需求，结果 Claude 根本没触发它，直接开始 freestyle。

这个问题太多人遇到，尤其是工作流错综复杂的时候。没办法清楚定义每个 skill 的触发时机，agent 就会不小心漏掉。

要解决这个问题，得知道 skill 的名称和 description 要怎么写。

**先讲命名。**

skill 的 `name` 通常用小写字母搭配连字符，把动名词或名词串起来，比如 `weekly-report-drafting`、`analyzing-spreadsheets`、`pdf-processing`。

动名词、具体，不只是 agent，人类也能一眼看出它到底在做什么。

**命名弄对了，接下来是 description。**

description 是 agent 判断是否要触发 skill 的唯一根据。

因为 progressive disclosure（渐进式披露）的设计，Claude 启动的时候看到的不是完整的 skill 文件，只会先看 `name` 和 `description`。所以要在 description 里给它足够的线索，线索不够，它就无法在对的时机触发 skill。

写 description 有三个规则：

[![Description 三规则](figures/f-0836.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=496s)

1. **必须同时包含做什么和何时用**：只写做什么，Claude 不知道什么时候该触发；只写何时用，Claude 不知道它能做什么；
2. **用第三人称**：很多人会写 “I can help you process Excel files”，这个第一人称会跟系统视角冲突，AI 容易搞混；
3. **包含用户会自然说出的触发词**：不是技术名词。

以周报 skill 为例，description 可以这样写：

[![周报 skill 的 name 和 description](figures/f-0852.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=518s)

```yaml
name: weekly-report-drafting
description:
  Drafts weekly status updates for managers,
  aggregating data from Google Drive and GitHub.
  Use when user mentions weekly reports, team updates,
  status summaries, or weekly reviews.
```

这样的写法同时告诉 AI 这个 skill 在做什么，以及何时该触发。

**做对了这些，skill 还是不容易被自动触发怎么办？**

可以从两个方向检查：

[![Description 的两个极端](figures/f-0923.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=535s)

- **太技术导向**：触发词的举例并不是自己平常会讲出来的话。比如明明是叫 AI 帮忙做周报，description 的触发词却写成“整理文件”，AI 就需要多一层推理，才能发现自己该触发这个 skill；
- **太广泛**：描述太宽会导致过度触发。比如写了一个处理 CSV 文件的 skill，结果用户只是想看一下 CSV 的前三行，它也被触发了。

**第二个坑：产出质量不稳。**

description 写好了，skill 会触发、可以正常跑了，可能又会发现下一个问题：

[![同一个 skill 跑三次，结果三样](figures/f-0943.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=571s)

同样一个 skill，今天跑出来的周报很棒，下周的格式不对，下下周又少捞了一个 commit。

这种状况最头痛。把流程自动化是为了省时间，结果后修的时间都够做一份新的报告了。

**首先要认知到一件事：模型越来越强，人类要学会放手。**

一份窄的 SOP，就是在假设模型没办法做判断。但现在的推理模型，推理能力基本上吊打大多数人类。

所以，不论是我自己实际做下来的心得，还是 Anthropic 官方推荐的 best practice，都是给原则，但不过于限缩做法。SOP 写得太窄，AI 遇到问题时就缺乏处理的弹性。

**一份好的 skill，最核心的是执行心法。**

我自己写的时候，通常会有三个要素：

- **为什么**：为什么要这样做；
- **心态**：agent 在做这件事的时候该抱着什么样的心态；
- **核心原则**：执行时的核心原则，比如遇到需要判断的时候，有什么 guiding principle 需要铭记在心，或者用什么标准去做判断。

拿周报 skill 当例子，它的执行心法可以写成：

[![周报 skill 的执行心法](figures/f-1047.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=629s)

> 周报是写给主管看的，因此在整理信息时的标准不是“我做了什么”，是“主管需要知道这件事吗”。在撰写的过程中，以目前卡点还有下一步行动为首要优先。

这不是步骤，这是哲学，是原则，是优先级。

agent 看到这段话，知道了 why，知道该用什么标准选信息，就能处理各种变体：这周没有 blocker，它会自己判断要不要讲；某个 metric 有变化但不大，它也能自己判断值不值得拉出来讲。

**但也不用被这件事绑手绑脚。**

如果 skill 做的是规则明确、对错有客观标准的事，例如验证某个固定的表单格式，那就可以写严格的步骤。

判断方法很简单，问一句这件事的对错有没有客观标准：

[![原则 vs 步骤：什么时候写哪个](figures/f-1118.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=656s)

- 有，就可以写窄一点，因为要的是标准化的产出。表单的字段验证有对错，那就写步骤；
- 没有，就写原则。周报没有绝对的对错，所以写制作的原则框架。

**第三个坑：skill 写得太长。**

LLM 有个现象叫 context rot：载入的 token 越多，它召回信息的精度就会下降。讲白话一点，塞越多东西，LLM 越难大海捞针。

官方给出的建议是，一份 skill 超过 500 行就该拆。我自己会倾向 200 行以内，原因是 500 行的 skill 我自己难以维护，因为我看都不想看。

未来一个 agent 执行任务，不会只调用一份 skill，可能会调用很多份。最后产出出了问题，要有能力回头找到是哪一份 skill 把它带歪了。

所以 skill 不能只追求功能完整，也要追求可读性与可维护性。

**具体怎么拆？**

这就要回到开头讲的 skill 组成：除了 `SKILL.md`，还有 `references/` 和 `scripts/`。

**reference 的用途，是把细节和变体外挂出去。**

大量的参考资料，或是只有特定情境才会用到的扩充内容，都放 reference。周报 skill 可以有这三种：

[![references/ 的三个实战示例](figures/f-1257.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=726s)

- **`output-format.md`**：周会报告的 output format 本身就 100 多行，那就把它拆出来写成 reference，然后在 skill 里写“最后产出时，请参考 reference 文件夹里面的 output format”；
- **`company-glossary.md`**：建立一份文件专门收纳公司内部术语，比如 P0 代表最紧急的任务、DAU 代表日活跃用户，并在 skill 里写“撰写完后请参考公司内部术语文件，确保用字与公司习惯相符”；
- **`delayed-report-handling.md`**：只在特定情况下才需要载入的 reference，比如一份进度落后时的写法范例。

第三种多解释一下。不是每周都会遇到进度落后，但一旦真的 delayed，可能有特别的报告方法，这种按需取用的资料就很适合放进 reference。

然后在 skill 里写：如果本周内容包含进度落后、风险升高等事项，请先参考对应 reference 中的相关范例，再撰写该段内容。

**scripts 是把确定性操作外包出去，交给固定的脚本处理。**

如果很爱打造全自动化工作流，这个观念更关键。

所谓确定性操作，指的是排序、格式验证、API 调用、计算这类事情，也就是不需要 AI、用一个脚本就可以标准化处理掉的事情。

具体什么状况建议用？比如周会报告固定要捞取过去五天的 commit message，但担心 LLM 有时候会自己 freestyle，抓了过去七天。

那就写一个脚本，这个脚本跑完之后，回传的就是过去五天的 commit message。

agent 的任务就从“去抓过去五天的 commit message”，变成“跑这个脚本，然后读取脚本回传的 commit message”：

[![脚本代码不进 context，只有执行结果喂给 AI](figures/f-1405.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=824s)

这样做可以解决 LLM 没事发神经的问题，让产出更稳定。

另外，script 的代码本身永远不会进 context，只有执行结果会喂给 AI。所以这样做还会省掉 context，因为 AI 不用每次都去 figure out 捞取 GitHub commit message 的方式。

有了 script 之后，只要在 skill 对应的段落里提到“请直接执行这个 script，拿到回传结果后，再进到下一阶段”。

AI 看到这句话就会去跑这些 script，拿到数据再继续推进。每次都是一样干净的起点，一样干净的产出。

**补充一个小技巧：用 subagent 控管质量。**

这种方法适用于更专业的场景，或是容错率非常低的商业场景：用 subagent 当最后一层质量控管。这是很多人都忽略、但超好用的小技巧。

subagent 的设计原则是 separation of concerns：

[![用 subagent 做最后一层质量控管](figures/f-1433.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=847s)

开一个独立的 subagent，给它干净的 context，把品管的检查项目当 input 丢给它，请它按 checklist 验收。它可以自行验收，并把结果回传给主 agent。

除了 context 更干净以外，也可以避免主 agent 球员兼裁判的状况。

想了解具体用法的话，我把完整的分享放在视频信息栏的文章链接里。

**内容有点多，简单总结一下。**

- **给心法**：写 skill 的时候，建议给心法、给意图、给目标，当作 agent 的执行方针；
- **拆 references**：不是每次都需要载入的内容，或者太冗长的细节，抽离成 references 文件，让 agent 按需载入；
- **写 scripts**：可以标准化的执行流程建议写成 scripts，提高产出的稳定性，也节省 token；
- **善用 subagent**：给产出再加最后一层护栏。

## 5. Skill 的维护

最后分享一个我最近体悟出来的心得：skill 的维护。

**Skill 最有价值的地方，在于它的复利效应。**

今天做一版，明天用一次、修一次，下周再用、再修。一个月后，那份 skill 往往已经不是原本那份 skill 了。

真正让效率越来越高的，是这个迭代过程。

但是大多数人做完 skill 之后就放在那边，只要能跑起来，也不特别去管它。

相信我，现在随便检查一个自己做的 skill，会发现 references 里一堆没用的资料，或者当初 200 行的 skill 已经在每次迭代中膨胀到 1,000 行，而且里面有很多重复的信息。

这些东西加起来，会让 skill 从个人知识资产，变成产出不稳的罪魁祸首，还有每个月账单爆掉的元凶。

**Skill 必须被维护，因为工作流会变，模型会升级。**

不维护的 skill 表现会越来越差：

- 可能在错误的状况下被触发；
- 执行时消耗掉不必要的 token；
- 最糟的是产出的状况不如预期。

以我自己来说，通常会在两种状况下维护既有的 skill。

**第一种状况，新模型出来的时候。**

每次模型升级，我会先拿既有的 skill 跑一次，重点检查一件事：哪些东西是为了补旧模型的弱点加的？

[![新模型出来时：找出旧补丁并移除](figures/f-1625.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=961s)

新模型如果已经有能力自己处理这些，那些旧模型的补丁就可以拿掉了。

处理完之后，agent 载入 skill 时 context 更干净，烧的 token 更少，表现还会更好。

具体的逻辑，我在另一期关于 Mythos 的视频里讲过。

**第二种状况，工作流跑完后的复盘。**

每次 workflow 跑完一次，我会直接请 agent 自己复盘。做法很简单，写一段提示词：

[![请 agent 复盘的提示词](figures/f-1644.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=986s)

> 现在请你复盘刚刚的执行过程，盘点出我们犯了哪些错误，列出每个错误背后的原因，并且判断这个错误是否可以融入既有的 skill，避免下次再犯。

让 agent 复盘迭代 skill 非常好用，但这件事背后藏了一些陷阱，需要有意识地去预防：

[![让 agent 自己复盘的两个陷阱](figures/f-1712.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=1004s)

- **结构崩坏**：agent 会把新信息插得到处都是，让原本干净的 skill 结构崩坏。本来有清楚的骨架，复盘了几次之后变得一团乱；
- **人类难以维护**：agent 为 agent 写东西，有时候用字太过简洁，有时候太多废话，人类回来读的时候理解成本会很高。

所以在 agent 写入之前，一定要向它 double check，确保它改的方向是干净的。

不要完全放手让 AI 去做，这会降低后续的维护成本。

**每次维护，我都会做三件事。**

1. **删除冗余信息**：这是最基本的。同样的原则开头讲过，中间就不用再提了，一个信息讲一次就好，除非真的太重要、而且发现 AI 执行时常常漏掉；
2. **重整结构**：我会把整份 `SKILL.md` 重新读一次，看能不能快速读懂、快速抓到骨架。如果难以理解，那真的是时候重构了，因为根本没办法维护自己难以理解的东西；
3. **references 提取**：如果 skill 文件里塞了太多范例或 corner case，我会把它们抽到 reference 文件，降低维护难度。

**最后再分享一个优化和测试 skill 的小技巧：开两个 session。**

[![双 Session 优化法](figures/f-1813.jpg)](https://www.youtube.com/watch?v=PuqX3Kv2ino&t=1069s)

1. session A 先请 AI 调查 skill 撰写的 best practice，确保它知道怎么写 skill；
2. session B 直接触发想要优化的 skill，请 AI 执行；
3. 执行的过程中，把它失败的地方记录下来，直接丢给 session A；
4. 请 session A 提出优化的方向，然后由人来审核。

就这样持续跑，就能快速找出并修复日常使用这份 skill 时那些恼人的小地方。

## 6. Skill 的意义

Skill 这个东西，我认为它的意义不只是提高个人生产力。

**它是个人知识转移给 agent 的载体。**

过去要花很长时间才能教会一个新进员工的事情，打包成 skill 之后，agent 立刻就能学会。

脑中累积了好多年的方法论、判断标准、踩过的坑，过去都锁在自己脑袋里。现在可以一份一份转移出来，把之前需要自己做的事情，指派给 AI agent。

**Skill 也是团队能力共享的方式。**

以前一个人的 know-how 要传给团队，只能靠 SOP 文件，或者手把手教学。

现在把它做成 skill，整个团队都有能力自动照这套方法做事。新人进来不需要再从零开始，因为他的 agent 已经会了。

**现在写的 skill，不是把 AI 的能力拉高到人的水准，是把人的判断转移给 agent。**

模型会越来越强，AI 自己会越来越聪明。真正要做的事情，是把自己的思考方式交给它。

回扣到 Harness engineering 的概念：人类掌舵，agent 执行。

Skill 的作用，就是把原本只能放在脑中的执行 logic 告诉 agent。所以前面讲的执行心法才那么重要，它才是真正有独特价值的东西。

这就是为什么我认为 skill 很重要。

虽然有逐渐变好，但我觉得现在大多数的企业都不够重视 skill 的价值。

skill 不只会影响这一周能多写几份报告。它是个人、团队，还有团队跟 agent 之间怎么协作的新界面。
