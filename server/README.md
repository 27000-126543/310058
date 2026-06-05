# 临床试验管理平台 - 后端服务

基于 Node.js + Express + TypeScript + TypeORM + SQLite 的临床试验管理平台后端服务。

## 技术栈

- **运行时**: Node.js
- **框架**: Express.js
- **语言**: TypeScript
- **ORM**: TypeORM
- **数据库**: SQLite
- **认证**: JWT + bcrypt
- **实时通信**: Socket.IO
- **安全**: helmet, cors
- **日志**: morgan + 自定义日志工具
- **数据导出**: xlsx
- **日期处理**: dayjs
- **验证**: class-validator, class-transformer

## 项目结构

```
server/
├── src/
│   ├── config/          # 配置文件
│   ├── data/            # 种子数据
│   ├── entities/        # TypeORM 实体
│   ├── middleware/      # 中间件（认证、权限）
│   ├── models/          # 数据模型
│   ├── routes/          # 路由定义
│   ├── services/        # 业务逻辑服务
│   ├── types/           # TypeScript 类型定义
│   ├── utils/           # 工具函数
│   └── index.ts         # 应用入口
├── .env                 # 环境变量
├── .gitignore           # Git 忽略配置
├── ormconfig.ts         # TypeORM 配置
├── package.json         # 项目依赖
└── tsconfig.json        # TypeScript 配置
```

## 快速开始

### 1. 安装依赖

```bash
cd server
npm install
```

### 2. 配置环境变量

复制 `.env` 文件并根据需要修改：

```bash
cp .env .env.local
```

主要环境变量：
- `PORT`: 服务端口，默认 3001
- `JWT_SECRET`: JWT 密钥，生产环境请修改
- `NODE_ENV`: 运行环境 (development/production)
- `DB_PATH`: SQLite 数据库文件路径

### 3. 初始化种子数据

```bash
npm run seed
```

这将创建以下测试用户：
- 研究者: zhang.yisheng@hospital.com / password123
- 监查员: li.jiancha@cro.com / password123
- 伦理委员: wang.lunli@irb.com / password123
- 管理员: zhao.admin@hospital.com / password123

### 4. 启动开发服务器

```bash
npm run dev
```

服务将在 http://localhost:3001 启动

### 5. 构建生产版本

```bash
npm run build
npm start
```

## API 接口

### 认证接口

- `POST /api/auth/login` - 用户登录
- `POST /api/auth/logout` - 用户登出
- `GET /api/auth/me` - 获取当前用户信息
- `POST /api/auth/register` - 用户注册

### 健康检查

- `GET /health` - 服务健康检查

### 配置信息

- `GET /api/config` - 获取系统配置

## 角色权限

| 权限 | 研究者 | 监查员 | 伦理委员 | 管理员 |
|------|--------|--------|----------|--------|
| 查看项目 | ✓ | ✓ | ✓ | ✓ |
| 编辑项目 | ✓ | ✓ | ✗ | ✓ |
| 删除项目 | ✗ | ✗ | ✗ | ✓ |
| 查看受试者 | ✓ | ✓ | ✓ | ✓ |
| 编辑受试者 | ✓ | ✓ | ✗ | ✓ |
| 查看数据 | ✓ | ✓ | ✓ | ✓ |
| 编辑数据 | ✓ | ✓ | ✗ | ✓ |
| 锁定数据 | ✗ | ✓ | ✗ | ✓ |
| 导出报告 | ✓ | ✓ | ✓ | ✓ |
| 用户管理 | ✗ | ✗ | ✗ | ✓ |
| 伦理审查 | ✗ | ✗ | ✓ | ✓ |
| 药物管理 | ✓ | ✓ | ✗ | ✓ |
| 查看预算 | ✗ | ✓ | ✗ | ✓ |
| 编辑预算 | ✗ | ✗ | ✗ | ✓ |

## 系统阈值配置

- **JWT 过期时间**: 24小时
- **药物预警阈值**: 库存低于50或有效期小于90天
- **CRF 质疑阈值**: 数据差异超过20%，48小时内回复
- **数据刷新间隔**: 10秒

## Socket.IO 事件

- `dashboard:update` - 大屏数据实时更新
- `ae:alert` - 不良事件预警
- `drug:alert` - 药物预警
- `query:alert` - CRF质疑预警
- `enrollment:update` - 入组进度更新

## 开发说明

### 代码规范

- 使用 TypeScript 严格模式
- 所有异步路由使用 `asyncHandler` 包装
- 错误使用自定义 `AppError` 类抛出
- 使用 `logger` 工具进行日志输出
- 接口返回统一格式：

```typescript
{
  success: boolean;
  message: string;
  data?: T;
  error?: {
    code: string;
    details?: any;
  };
  timestamp: string;
}
```

### 类型定义

与前端保持一致的类型定义，主要包括：
- `UserRole` - 用户角色类型
- `User` - 用户信息
- `Project` - 项目信息
- `Subject` - 受试者信息
- `CRFData` - CRF 数据
- `AdverseEvent` - 不良事件
- `DrugBatch` - 药物批次
- 等等...

## 生产部署

1. 修改 `.env` 中的 `JWT_SECRET` 为强密钥
2. 设置 `NODE_ENV=production`
3. 运行 `npm run build` 构建
4. 运行 `npm start` 启动服务
5. 建议使用 PM2 等进程管理工具
