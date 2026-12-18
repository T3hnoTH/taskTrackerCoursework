# Task Tracker - курсовой проект

Интеллектуальная система управления задачами и проектами
Клиент-серверное приложение: ASP.NET Core (net10.0) + EF Core + MSSQL и React + TypeScript (Vite).

## Структура решения

```
coursework/
├── coursework.slnx
├── start.ps1 / start.cmd     # запуск backend и frontend одной командой
├── backend/                  # ASP.NET Core Web API
│   ├── Controllers/          # Auth, Projects, Board, Tasks, Comments, Tags, Analytics
│   ├── Contracts/            # DTO (запросы/ответы, наружу сущности не отдаются)
│   ├── Data/                 # AppDbContext, RoleSeeder, DemoDataSeeder, SeedData
│   ├── Domain/               # сущности: Project, BoardColumn, TaskItem, Tag и другие
│   ├── Extensions/           # IdentityResult -> ModelState
│   ├── Services/             # TokenService, ProjectAccessService, ProjectDefaults
│   ├── Migrations/           # EF Core миграции
│   └── Program.cs            # DI, Identity, JWT, Swagger, миграции и сиды при старте
└── frontend/                 # React SPA
    └── src/
        ├── api/              # axios-клиент и типизированные вызовы API
        ├── auth/             # AuthContext (JWT в localStorage)
        ├── components/       # TaskColumn, TaskCard, TaskModal, TaskComments, SettingsModal, LanguageSwitcher
        ├── locales/          # словари локализации: en.ts и uk.ts (i18next)
        ├── i18n.ts           # инициализация i18next, язык сохраняется в localStorage
        └── pages/            # Home, Login, Register, Projects, Board
```

## Запуск

### Быстрый запуск одним скриптом

Двойной клик по `start.cmd` или из терминала:

```powershell
.\start.ps1              # поднимает backend и frontend, ждёт готовности и открывает браузер
.\start.ps1 -NoBrowser   # то же, но без открытия браузера
.\start.ps1 -SkipInstall # не запускать npm install, если node_modules нет
```

Скрипт проверяет наличие `dotnet` и `node`, при отсутствии `frontend/node_modules`
выполняет `npm install`, запускает backend и frontend в двух отдельных окнах,
ждёт ответа `http://localhost:5202` и `http://localhost:5173`, печатает адреса и PID окон.
Остановка: закрыть оба окна (или `Ctrl+C` в каждом).

### Запуск вручную

1. База данных. SQL Server с именованным экземпляром `DESKTOP-89BQGE6`,
   строка подключения в `backend/appsettings.json`:

```
Server=DESKTOP-89BQGE6;Database=CourseworkDb;Trusted_Connection=True;TrustServerCertificate=True
```

2. Backend (`http://localhost:5202`, профиль `http`):

```powershell
cd backend
dotnet run
```

При старте автоматически применяются миграции и создаются системные роли,
а также демо-данные (если включено `Seed:DemoData`).

3. Frontend (`http://localhost:5173`):

```powershell
cd frontend
npm install
npm run dev
```

`vite.config.ts` проксирует `/api` на `http://localhost:5202`, поэтому CORS не требуется.
Открывать приложение нужно через `http://localhost:5173`.

Сборка:

```powershell
dotnet build        # backend
npm run build       # frontend: tsc --noEmit && vite build
```

### Демо-аккаунты

| Логин   | Email                    | Пароль   | Роль в системе | Роль в проекте      |
|---------|--------------------------|----------|----------------|---------------------|
| admin   | admin@coursework.local   | Passw0rd | Admin          | Менеджер (владелец) |
| manager | manager@coursework.local | Passw0rd | User           | Менеджер            |
| dev     | dev@coursework.local     | Passw0rd | User           | Исполнитель         |

## Модель данных

```
Users 1 --< ProjectMembers >-- 1 Projects      Many-to-Many (связующая таблица с полем Role)
Projects 1 --< BoardColumns 1 --< Tasks        One-to-Many
Tasks >--< Tags                                Many-to-Many (TaskTags, PK = TaskId + TagId)
Tasks 1 --< Comments                           One-to-Many
Users 1 --< Tasks (AssigneeId, nullable)       One-to-Many
```

Особенности:

* Администратор системы (роль `Admin`) имеет доступ ко всем проектам: видит их в списке,
  открывает доску, управляет колонками, участниками и тегами, может удалить проект,
  даже если он не участник. Для остальных доступ определяется только членством (`ProjectMembers`).
* Демо-данные включаются флагом `Seed:DemoData` в `appsettings.json`.
  Системные роли (`Admin`, `User`) создаются всегда, без них не работает регистрация.
* `Projects.OwnerId` - владелец; права на всё проверяются по членству (`ProjectMembers`),
  владелец всегда создаётся менеджером и не может быть удалён из участников.
* `Tasks` не содержит `ProjectId` - проект определяется через `Column`.
  Это осознанно: иначе в MSSQL появляется два каскадных пути
  (`Project -> Columns -> Tasks` и `Project -> Tasks`) и ошибка 1785 "multiple cascade paths".
* `TaskTags.TagId` - `ON DELETE NO ACTION` по той же причине
  (`Project -> Tags -> TaskTags` + `Project -> Columns -> Tasks -> TaskTags`).
* `Position` (float) в колонках и задачах задаёт порядок карточек. Перемещение считает новую позицию
  как середину между соседями, поэтому перетаскивание не переписывает соседние строки.
* `BoardColumns.IsDone` - "завершающая" колонка; на её основе считается процент готовности.
  В проекте допускается только одна такая колонка (сброс выполняет `BoardController`).
* Пароли хранятся в виде хэшей (ASP.NET Identity), авторизация - JWT.

## Роли

| Роль | Где живёт | Права |
|------|-----------|-------|
| Администратор (`Admin`) | системная роль | доступ ко всем проектам и полное управление ими |
| Менеджер (`ProjectMember.Role = Manager`) | внутри проекта | структура доски (колонки), участники, теги, удаление проекта, аналитика, а также всё, что может исполнитель |
| Исполнитель (`ProjectMember.Role = Executor`) | внутри проекта | создание, редактирование, перемещение и удаление задач, комментарии, теги на задачах, аналитика |

Проверки выполняет `ProjectAccessService`: `CanAccessAsync` (данные проекта),
`CanManageAsync` (управление) и `IsParticipantAsync` (строгое членство, например для исполнителя задачи).

## API

| Метод | Путь | Доступ |
|-------|------|--------|
| POST | `/api/auth/register` | анонимно |
| POST | `/api/auth/login` | анонимно |
| GET | `/api/auth/me` | авторизован |
| PUT | `/api/auth/profile` | авторизован (смена логина и отображаемого имени) |
| POST | `/api/auth/change-password` | авторизован (нужен текущий пароль) |
| GET | `/api/projects` | авторизован (свои проекты; админ видит все) |
| POST | `/api/projects` | авторизован (3 колонки на языке клиента и владелец-менеджер) |
| GET | `/api/projects/{id}` | участник проекта или админ |
| DELETE | `/api/projects/{id}` | менеджер проекта или админ |
| POST | `/api/projects/{id}/members` | менеджер проекта или админ |
| DELETE | `/api/projects/{id}/members/{userId}` | менеджер проекта или админ |
| GET | `/api/projects/{id}/board` | участник проекта или админ |
| POST | `/api/projects/{id}/board/columns` | менеджер проекта или админ |
| PATCH/DELETE | `/api/projects/{id}/board/columns/{columnId}` | менеджер проекта или админ |
| PATCH | `/api/projects/{id}/board/columns/{columnId}/move` | менеджер проекта или админ |
| POST | `/api/tasks` | участник проекта или админ |
| PATCH/DELETE | `/api/tasks/{id}` | участник проекта или админ |
| PATCH | `/api/tasks/{id}/move` | участник проекта или админ |
| PUT | `/api/tasks/{id}/tags` | участник проекта или админ (заменяет набор тегов) |
| GET/POST | `/api/projects/{id}/tags` | участник / менеджер проекта |
| DELETE | `/api/tags/{id}` | менеджер проекта или админ |
| GET | `/api/projects/{id}/analytics` | участник проекта или админ |

`PATCH /api/tasks/{id}/move` принимает `{ "columnId": "...", "targetIndex": 0 }`,
где `targetIndex` - индекс вставки в целевой колонке без перемещаемой карточки.

Swagger UI: `http://localhost:5202/swagger`. Кнопка Authorize принимает JWT из `/api/auth/login`
(вводить без слова Bearer). OpenAPI-документ: `http://localhost:5202/swagger/v1/swagger.json`.

## Что есть в UI

* Публичная главная страница `/` (о проекте и переходы на вход/регистрацию),
  списки проектов - `/projects`, доска - `/projects/{id}`.
* Локализация на i18next + react-i18next: английский (по умолчанию) и украинский,
  переключатель `EN / UK` в шапке, выбор сохраняется в `localStorage` (`coursework.lang`).
  Язык влияет и на данные: при создании проекта колонки называются на текущем языке клиента.
* Окно настроек пользователя: смена логина и отображаемого имени, смена пароля.
* Swagger UI с JWT-авторизацией.
* Теги проекта: создание и удаление менеджером, назначение на задачу в модалке задачи.
* Перетаскивание задач между колонками и перетаскивание самих колонок (порядок сохраняется на сервере).
* Управление колонками: создание (с флагом "завершающая"), переименование, удаление,
  переключение флага завершающей колонки. В проекте может быть только одна завершающая колонка:
  при назначении новой флаг снимается с прежней.
* Удаление участников проекта менеджером (владельца удалить нельзя).
* Аналитика: всего задач, выполнено, просрочено, процент готовности,
  распределение по приоритетам и по тегам.
