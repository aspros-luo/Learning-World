# Learning World

一个面向中国小学生的 Low Poly 3D 学习冒险游戏。核心目标不是让孩子刷题或延长游戏时间，而是在探索、任务和问题解决中发展可迁移的知识与能力。

## 当前版本

当前分支迁移并整理了 Lovable 原型中的第一条可玩垂直切片：

- 第三人称 3D 晨光村场景
- 键盘与触屏角色移动、摄像机控制和碰撞
- 村长、图书管理员 NPC 对话
- 「修复村庄小桥」任务
- 五年级除法挑战
- XP、金币、桥梁修复和任务完成反馈
- 本地自动存档

这仍是原型，不代表学习效果已经得到验证。当前数学挑战只有一个固定题目，后续需要引入知识点、题目变式、间隔复习和掌握度评估。

## 技术原则

- 一套游戏核心，两种运行模式：家庭独立模式、学校班级模式。
- Local-first：家庭模式不依赖账号、后端或数据库。
- 学习内容与学生学习记录分离。
- 学校服务端是可选部署，不是游戏运行前提。
- 不提前引入 Redis、消息队列、微服务或 Kubernetes。

当前存档很小，先使用 Zustand persist 的浏览器本地存储；当学习历史、错题和复习队列增长后，再迁移到 IndexedDB。学校集中管理阶段再引入 ASP.NET Core API 与 SQLite。

## 本地开发

要求 Node.js 22.12+。

```bash
git clone https://github.com/aspros-luo/Learning-World.git
cd Learning-World
git switch feature/learning-world-foundation
npm install
npm run dev
```

浏览器访问终端显示的地址。iPad 与 Mac 在同一局域网时，可访问 Mac 的局域网 IP 和 5173 端口进行触屏验证。

## 验证

```bash
npm run typecheck
npm test
npm run build
```

## 目录约定

- `src/game`：3D 场景、输入、任务规则和游戏 UI。
- `src/game/sim`：不依赖 React/Three.js 的纯游戏规则与世界布局。
- `content/`：后续独立维护语文、数学、英语知识内容。
- `docs/`：产品与架构决策。
- `services/school-api`：学校模式服务端，当前阶段不实现。

## 当前边界

不包含账号体系、学校班级后台、云存档、家长中心或大型数据库。先验证家庭模式的完整学习体验，再按真实学校试点需求建设学校能力。
