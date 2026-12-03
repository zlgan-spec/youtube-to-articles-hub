---
title: 28 万星的 Matt Pocock skill 更新拆解
speaker: Gary Chen
date: 2026-10-17
video: https://www.youtube.com/watch?v=QqhyqMvdx5Q
duration: 10:43
takeaways:
  - implement-spec：一行指令跑完一份规格下的所有 tickets，没有依赖的任务派给多个子 agent 并行做。
  - pr：把 PR 规范成改动摘要、验收证据、Merge 风险三段，让人几十秒内审完。
  - retro：事后复盘 AI 踩过的坑，能写死的错误做成自动检查，要判断的才写进规范。
---

# 28 万星的 Matt Pocock skill 更新拆解

> ***👉 [视频原片](https://www.youtube.com/watch?v=QqhyqMvdx5Q)***
>
> *整理自 2026-10-17 Gary Chen 的 YouTube 视频「28 萬星的 Matt Pocock skill 更新拆解！」，以 Gary 的第一人称整理，章节与视频一致。配图截自视频，点击配图可以跳转到视频的对应片段。*

## 1. Matt 推出 1.3 版

大家好，我是 Gary。

之前我拆解过 Matt Pocock 的 AI skill 工作流，包括 Matt 怎么用 grill-me、to-spec、implement 这些 skill，以及这些 skill 背后的底层逻辑。我自己也很早就把这套 skill 用在开发流程上。

最近 Matt 推出了这套 skill 的 1.3 版本，新增三个 skill：implement-spec、pr 和 retro。

其中我觉得 implement-spec 最实用。它解决的是更新之前我自己就有的痛点：一个需求被拆成很多小 tickets 时，我希望 agent 可以按顺序独立把这些 tickets 执行完，让我可以享受 AFK（Away From Keyboard）的自由。

Matt 本人最喜欢的是 retro：每一次 session 都可以快速复盘，找出 agent 没有主动告诉我们、但可能一直存在的 token 杀手和效率杀手。

更新之后我马上装好最新的 skill，体验了几天，这篇文章继续拆解这套最新的工作流。

这篇文章的顺序是：先回顾旧流程做了哪些升级，再深入拆解三个新 skill，看看大家可以怎么把这套 skill、或者它背后的思路用到自己的工作流里。

## 2. 旧流程快速回顾

Matt 原本的工作流主要分成五步：

[![旧流程五步](figures/f-0140.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=69s)

1. 动工前先跑 grill-me 或者 grill-with-docs，让 AI 拷问我们，把脑袋里没想清楚的边界条件和盲点全部挖出来；
2. 用 to-spec 把讨论好的共识写成一份规格书；
3. spec 比较大时，用 to-tickets 把规格拆成一张张可以独立验证、使用者看得见的任务卡，避免 AI 一次处理太大的任务出现 context 盲点；
4. 用 implement 搭配 TDD 的方式完成实现；
5. 自动接上 code-review，检查实现有没有符合规范和需求。

对这套流程还陌生的同学，可以先看我上一期视频，那里有完整的拆解。

## 3. implement-spec 并行派工

先从我这次最喜欢的 implement-spec 开始。

**它解决什么痛点？**

实际跑过这套流程会遇到一个情况：从写好 spec 到拆出 tickets，一份规格往往拆出七八张甚至十几张 tickets，开在 GitHub 上。

这时候得一张一张叫 agent 处理：等它跑完、检查、清空对话，再发下一个 prompt。人其实是在扮演一个人肉版的 loop，在 AI 时代这是一个有点愚蠢的行为。

我当时就遇到这个痛点，所以自己写了一个叫 implement-tickets 的 skill 来解决：它引用 Matt 的其他 skills，把一张 spec 下面的 tickets 依次执行完，我最后只要看 PR（合并代码的申请）就好。

为了尊重原创的设计理念，我当时还私信问过 Matt，会不会开 worktree（独立的工作目录）多线并行、同时处理很多张 tickets。Matt 的回复是：

> I do, and mostly I let Claude Code handle it. Or, I use Sandcastle.

所以 Matt 本人应该也有类似的痛点，只是或许使用频率不高，当时没有把它变成正式的 skill。

**一行指令，跑完一份规格下的所有 tickets。**

这次更新多了 implement-spec，把和 AI 讨论完的整份规格直接转成自动的开发流水线。

假设 spec 是 87 号，后续拆成 88 到 97 号十张 tickets，只要输入 `/implement-spec #87`，agent 就会把这十张 tickets 全部处理好：

[![/implement-spec #87 跑完十张 tickets](figures/f-0300.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=168s)

**它是怎么做到安全并行开发的？**

要提高开发效率，第一件事是能并行就并行，不要让任务傻傻地单线排队。

AI 目前的默认模式像工厂输送带，做完一件才做下一件。但很多任务在架构上互不相干，单线排队是巨大的效率浪费。

所以 implement-spec 会要求 agent 一拿到 spec，先分析任务卡之间的依赖关系：哪些任务必须等前置作业，哪些彼此独立、能立刻动手。

比如改首页按钮、调设置页排版、修登录 bug，这三件事在逻辑上可能没有先后，不需要互相等待。这种情况下，主 agent 可以直接调度三个子 agent，在各自独立的 worktree 里同时施工：

[![主 agent 调度三个子 agent 并行](figures/f-0350.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=212s)

这样原本要花三倍的时间，压缩到三分之一。

**没有在用 Matt 的 skill，这个方法一样能用。**

在 prompt 里请 AI 先把任务拆成细项，标注每项之间的 dependency（依赖关系），再由不同的 subagent 并行处理。这样一个简单的提示词技巧，就可以让 AI agent 工作得更有效率。

## 4. pr 让审查变快

Matt 认为，现在开发效率的瓶颈在于人类审核 PR，而瓶颈在哪，AI 就应该在哪里施力。

所以这个 skill 要解决的是：人怎么有效率地审查 AI 的产出。讲白话就是怎么写好一份 PR，让人可以快速审核。

**什么是 PR？**

工程师或 AI 把功能做完之后，通常会发起一个 PR，全名 Pull Request，也有人叫 MR（Merge Request）。它像一张申请单，请求把这次改动的代码合并回正式版本，让它可以正式上线。

大厂基本都有非常严格的 PR 流程，因为这是代码上线前的最后一道防线。任何漏洞一旦溜过去，影响的可能是成千上万的使用者，甚至是整间公司的营收和系统稳定。

**瓶颈从写代码变成了审代码。**

大量用 AI 写代码之后，大家在 PR 这一步全卡住了。

以前开发的瓶颈是写不出代码。现在有了 AI，几分钟就能吐出一大包改动，真正的瓶颈变成了审查代码的速度。

先看 AI 默认开出来的 PR 长什么样：

[![AI 默认的 PR 模板](figures/f-0529.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=312s)

Claude Code 这类工具内置的 PR 模板很简陋：一段简短的说明，加一段条列式的 Test Plan。Test Plan 有时候不是已经测完的结果，只是一张还没打勾的待办清单。

**Matt 的 pr skill 把 PR 规范成三个段落。**

它的核心目标，是逼 AI 把验证证据和风险全摊开，让人在几十秒内建立信任、快速验收。

第一段是这次改动的摘要。不准 AI 写废话，要用一张最小的图讲清楚这次的改动架构，让人一眼看懂改了什么：

[![第一段：改动摘要](figures/f-0549.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=341s)

第二段是强制 AI 写验收的证据，比如屏幕截图或前后的数据对比。只要强制要求证据，AI 就会真的在后台跑一次测试、截一张图，而不是嘴上说“我都看过了，应该没问题”：

[![第二段：验收证据](figures/f-0601.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=350s)

第三段是评估 Merge 的风险。大家按合并的时候，最怕上线爆掉不知道怎么收场，所以它要求 AI 标清楚两件事：

[![第三段：Merge 风险](figures/f-0618.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=363s)

1. 出事退不退得回来，也就是万一代码出问题，能不能随时复原退回；
2. 如果真的爆了，影响的范围有多大。

有了这个风险评估，几秒钟就能做出决定：

[![按可回退性和影响范围做决定](figures/f-0631.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=379s)

退得回来、影响范围又小的，快速放行相对无伤大雅；动到核心数据、出事很难复原的重大改动，才需要停下来花更多时间把关。

**一份好的 skill 不需要炫的设计。**

从自己日常使用中的痛点去观察，再请 AI 根据自己的喜好产出即可。

比方说，这次我给我们团队设计了一个技术小白也能用的简单版。其实也不难：把 Matt 的 pr skill 的目标读者改成只懂一点技术架构的人，写 PR 时尽量用生活化的比喻，让他们看得懂，同时慢慢累积自己的技术 know-how。

大家也可以根据自己的需求改造这个 skill。

## 5. retro 事后复盘

PR 造成的效率瓶颈解开之后，还有一个看不到的大问题：AI 在开发过程中到底犯了多少不必要的错误。

现在的 AI 很擅长执行长任务，默默把任务完成，但过程中出了什么问题我们不会知道，它只会自己硬撑着一直重试。功能最后做出来了，过程中却可能浪费了一大堆 token，还踩了一堆没人知道的暗坑。

这些问题没被挖出来，下次开新对话，同样的问题会再犯一次。

所以有了第三个 skill，retro，也是 Matt 本人这次最喜欢的一个。

retro 是事后回顾的意思。启动之后，它会翻 AI 刚才工作的日志和对话做一次复盘，整个复盘分两个部分。

**第一部分，检查 Context Engineering 有没有做好。**

它会看 AI 在工作时有没有拿到正确的 context。

比如一进项目，AI 找文件花了很久，说明 Context Engineering 出现了漏洞：AGENTS.md 里可能缺少引导 agent 找关键文件的路径指针，它只能在整个项目里瞎找。

它还会检查 AGENTS.md 是不是太肥，抓出那些写了一堆、但没有改变 agent 行为的无效指令，建议把废话砍掉，给每次都要载入的 context window 减肥：

[![检查 AGENTS.md，给 context window 减肥](figures/f-0817.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=467s)

**第二部分，AI 写 code 真的犯错时，怎么建立长期的防护栏。**

Matt 的原则是严格二分：

[![防护栏的二分原则](figures/f-0846.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=498s)

- 非黑即白、规则能被写死的固定错误，比如用了禁止的 API、import 方式不对、文件放错目录：做成一条自定义的 Lint 规则，或者加进 pre-commit hook，交给自动化工具硬性挡下来；
- 真正需要主观判断的事情，比如架构风格的一致性、代码品味：才写进 coding standards 之类的文件里。

**千万不要把 retro 完全自动化。**

这是 Matt 最后给的提醒。让 AI 天天自己反思，它很容易吹毛求疵，找一堆不是问题的细节一直修，最后把整个项目带到奇怪的方向。

把它当成人主导的定期体检，由人来决定哪些环境真正值得改进，才是最健康的用法。

也就是说，每次 retro 出来的提案一定要自己审查，确保理解 agent 在优化流程的哪一块、在改哪一份文件、改完之后对 agent 的行为会有什么影响。

如果是技术小白，可以像前面的白话版 PR 那样改造 retro，让 AI 用大白话解释提案的内容，不让审核变成效率瓶颈。

## 6. 工作流全貌

三个新 skill 拆解完了，现在把它们放回整条工作流：

[![Skills v1.3 工作流全貌](figures/f-1010.jpg)](https://www.youtube.com/watch?v=QqhyqMvdx5Q&t=585s)

上一版的流程走到代码写完、做完审查就结束了。这一次，Matt 把整条管线接成了闭环：

1. **最前面，用 grill 逼出规格**：负责把事情想清楚；
2. **中间，用 implement 或 implement-spec 实现**：单一 spec 用 implement 直接做，比较大包的功能用 implement-spec 并行开工，提高开发效率；
3. **最后，接上 pr 的证据审查和 retro 的环境复盘**：让人放心验收，并让下一次的开发做得更好。

AI 写代码越来越快，身为人类开发者，我们的工作在不断往后移。过去的一两年，我们的工作已经移到了派工、验收和维护环境。

Matt 还有 wayfinder、prototype 等 skill，这篇没有展开。
