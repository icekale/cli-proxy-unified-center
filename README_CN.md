# CLI Proxy Unified Center

将 **CLI Proxy API Management Center** 与 **CliproxyAccountCleaner** 整合后的统一 Web 管理界面。

[English](README.md)

## 介绍

本仓库把两个项目打包为一个可部署的统一 Web 应用：

- 以前者的 **Management Center React/Vite UI** 作为主界面
- 将 **CliproxyAccountCleaner** 集成为新的 **Cleaner / 账号清理** 页面
- Cleaner 后端可直接托管前端构建产物 `dist/`
- 后者页面统一采用前者的 UI 风格，不再依赖原来的独立 HTML 页面

## 新增功能

- 在左侧导航中新增 **账号清理** 页面
- 使用统一 React UI 管理以下能力：
  - 401 无效检测
  - 额度检测
  - 联合检测
  - 备用池 / 已关闭账号操作
  - 一键删除 401 无效账号
  - 自动巡检启停
- 统一的进度面板、配置面板与账号表格
- 开发模式支持 `/api` -> `http://127.0.0.1:8766` 代理
- Cleaner 后端支持直接托管前端构建后的统一页面

## 项目结构

```text
/                       React 前端（基于 Management Center）
/backend/cliproxy_cleaner
                        Python Cleaner 后端（基于 CliproxyAccountCleaner）
/dist                   前端构建产物，由 Cleaner 后端直接提供
```

## 快速开始

> 要求：Cleaner 后端需要 **Python 3.10 及以上**。如果系统默认 `python3` 还是 3.9，请改用 `python3.11` 或 `python3.12`。

### 1. 安装前端依赖

```bash
npm install
```

### 2. 安装后端依赖

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ./backend/cliproxy_cleaner
```

### 3. 构建统一前端

```bash
npm run build
```

### 4. 启动统一 Web 应用

```bash
python3 backend/cliproxy_cleaner/CliproxyAccountCleaner.py --web --host 127.0.0.1 --port 8766 --no-browser
```

然后访问：

- [http://127.0.0.1:8766/](http://127.0.0.1:8766/)
- 账号清理页：[http://127.0.0.1:8766/#/cleaner](http://127.0.0.1:8766/#/cleaner)

> Management Center 其他页面依然会连接你配置的 CLI Proxy 管理端 API，例如 `http://127.0.0.1:8317`。

## 开发模式

先启动 Cleaner 后端：

```bash
python3 backend/cliproxy_cleaner/CliproxyAccountCleaner.py --web --host 127.0.0.1 --port 8766 --no-browser
```

再启动前端开发服务器：

```bash
npm run dev
```

打开 Vite 地址后使用 `#/cleaner` 即可。
开发模式下，前端会将 `/api/*` 请求代理到 `http://127.0.0.1:8766`。

## 上游项目

- [CLI Proxy API Management Center](https://github.com/router-for-me/CLI-Proxy-API-Management-Center)
- [CliproxyAccountCleaner](https://github.com/HsMirage/CliproxyAccountCleaner)

## 声明 / 免责声明

- 本仓库是面向自托管或已授权环境的整合项目。
- 使用前请自行确认目标系统、凭据与管理接口属于你的授权范围。
- Cleaner 后端代码仍然遵循其上游的**非商业许可证**条款。
- 本仓库不提供任何明示或暗示担保；二次分发或修改前请先阅读对应许可证。

## 许可证说明

本仓库包含**混合许可证**代码：

- `backend/cliproxy_cleaner/` 之外的前端与整合层：**MIT**（见 `LICENSE.frontend-MIT`）
- `backend/cliproxy_cleaner/` 内的 Cleaner 后端：**CliproxyAccountCleaner Non-Commercial License**（见 `backend/cliproxy_cleaner/LICENSE`）

因此，**整个仓库并不是单一许可证**。
