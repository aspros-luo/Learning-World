# Learning World 架构决策

## 目标

同一套游戏与学习核心支持两种运行模式：

1. 家庭独立模式：无账号、本地档案、本地存档，可离线运行。
2. 学校班级模式：学生/教师/班级、任务布置、集中学习报告，可部署在学校局域网。

## 核心边界

```text
Game World
    |
Learning Engine
    |
Knowledge System ------ Content (JSON + Schema)
    |
Progress Model
    |
Progress Storage Port
    |---------------------------|
Local Adapter              School Sync Adapter
(local browser)             (future API)
                                  |
                           ASP.NET Core API
                                  |
                              SQLite
```

- 游戏世界负责呈现探索、NPC、任务和奖励。
- 学习引擎负责练习、反馈、复习和掌握度评估。
- 知识内容是版本化、可独立校验的数据，不绑定学生或运行模式。
- 学习记录属于学习者；家庭档案与学校身份默认隔离。
- 存储适配器隔离本地与远程实现，业务逻辑不直接依赖 HTTP 或数据库。

## 当前阶段的务实取舍

原型中的存档只有少量进度字段，使用浏览器本地存储足够；不要为了预先设想的大量学习事件，立即引入 IndexedDB 的异步 hydration 和迁移复杂度。形成学习历史、错题、复习计划等结构化数据后，再迁移到 IndexedDB。

学校模式暂不实现后端。开始试点前再用 ASP.NET Core + SQLite 实现账号/班级/教师权限、任务分配、同步和报告。只有出现实际并发或运维瓶颈后再评估 PostgreSQL。

## 同步原则（学校阶段）

- 本地先写，网络恢复后同步。
- 每条学习事件具有稳定 operation ID，服务端幂等处理。
- 同步失败不能阻断学习。
- 服务端掌握学校班级关系和教师授权；客户端不能自行决定访问范围。
- 家庭档案不自动合并进学校档案。

## 非目标

当前不建设微服务、Redis、消息队列、Kubernetes、云端 SaaS、家长中心或复杂 CQRS/Event Sourcing。
