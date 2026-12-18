import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { DndContext, DragOverlay, PointerSensor, closestCorners, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { boardApi, projectsApi, tagsApi, tasksApi } from '../api/api';
import type { TaskInput } from '../api/api';
import { useAuth } from '../auth/AuthContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import SettingsModal from '../components/SettingsModal';
import TaskColumn from '../components/TaskColumn';
import TaskModal from '../components/TaskModal';
import type { TaskDraft } from '../components/TaskModal';
import type { Analytics, Board, BoardColumn, ProjectDetails, ProjectRole, Tag, Task } from '../types';

interface ModalState {
  mode: 'create' | 'edit';
  column: BoardColumn;
  task: Task | null;
}

export default function BoardPage() {
  const { t } = useTranslation();
  const { projectId } = useParams<{ projectId: string }>();
  const { user, logout } = useAuth();

  const [board, setBoard] = useState<Board | null>(null);
  const [project, setProject] = useState<ProjectDetails | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [busy, setBusy] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<ProjectRole>('Executor');
  const [projectTags, setProjectTags] = useState<Tag[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [columnFormOpen, setColumnFormOpen] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');
  const [newColumnIsDone, setNewColumnIsDone] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const load = useCallback(async () => {
    if (!projectId) {
      return;
    }

    setError(null);

    try {
      const [boardData, projectData, analyticsData, tagsData] = await Promise.all([
        boardApi.get(projectId),
        projectsApi.get(projectId),
        projectsApi.analytics(projectId),
        tagsApi.list(projectId)
      ]);

      setBoard(boardData);
      setProject(projectData);
      setAnalytics(analyticsData);
      setProjectTags(tagsData);
    } catch (exception: any) {
      setError(exception?.response?.status === 403 ? t('board.noAccess') : t('board.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [projectId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.type !== 'task') {
      setActiveTask(null);
      return;
    }

    const id = String(event.active.id);
    setActiveTask(board?.columns.flatMap((column) => column.tasks).find((task) => task.id === id) ?? null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTask(null);

    const { active, over } = event;
    if (!over || !board) {
      return;
    }

    if (active.data.current?.type === 'column') {
      await moveColumnDrag(event);
      return;
    }

    const taskId = String(active.id);
    const overId = String(over.id);

    if (overId === taskId) {
      return;
    }

    const sourceColumn = board.columns.find((column) => column.tasks.some((task) => task.id === taskId));
    const targetColumn =
      board.columns.find((column) => column.id === overId) ??
      board.columns.find((column) => column.tasks.some((task) => task.id === overId));

    if (!sourceColumn || !targetColumn) {
      return;
    }

    const task = sourceColumn.tasks.find((item) => item.id === taskId);
    if (!task) {
      return;
    }

    const remaining = targetColumn.tasks.filter((item) => item.id !== taskId);
    let index = remaining.length;

    if (targetColumn.id !== overId) {
      const overIndex = remaining.findIndex((item) => item.id === overId);
      if (overIndex >= 0) {
        index = overIndex;
      }
    }

    // Optimistic update: the card moves immediately.
    setBoard({
      ...board,
      columns: board.columns.map((column) => {
        if (column.id !== sourceColumn.id && column.id !== targetColumn.id) {
          return column;
        }

        const tasks = column.tasks.filter((item) => item.id !== taskId);

        if (column.id === targetColumn.id) {
          tasks.splice(index, 0, { ...task, columnId: column.id });
        }

        return { ...column, tasks };
      })
    });

    try {
      await tasksApi.move(taskId, targetColumn.id, index);
      if (projectId) {
        const fresh = await projectsApi.analytics(projectId);
        setAnalytics(fresh);
      }
    } catch {
      setError(t('board.moveFailed'));
      await load();
    }
  };

  // Drag-and-drop колонок: переставляем колонки и сохраняем новый порядок на сервере.
  const moveColumnDrag = async (event: DragEndEvent) => {
    if (!board || !projectId) {
      return;
    }

    const { active, over } = event;
    if (!over) {
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeId === overId) {
      return;
    }

    const columns = board.columns;
    const oldIndex = columns.findIndex((column) => column.id === activeId);

    let newIndex = columns.findIndex((column) => column.id === overId);
    if (newIndex < 0) {
      const targetColumn = columns.find((column) => column.tasks.some((task) => task.id === overId));
      if (!targetColumn) {
        return;
      }
      newIndex = columns.findIndex((column) => column.id === targetColumn.id);
    }

    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
      return;
    }

    setBoard({ ...board, columns: arrayMove(columns, oldIndex, newIndex) });

    try {
      await boardApi.moveColumn(projectId, activeId, newIndex);
      const fresh = await projectsApi.analytics(projectId);
      setAnalytics(fresh);
    } catch {
      setError(t('board.columnMoveFailed'));
      await load();
    }
  };

  const toggleDone = async (column: BoardColumn) => {
    if (!projectId) {
      return;
    }

    try {
      await boardApi.updateColumn(projectId, column.id, column.name, !column.isDone);
      await load();
    } catch {
      setError(t('board.columnUpdateFailed'));
    }
  };

  const submitTask = async (draft: TaskDraft) => {
    if (!modal || !projectId) {
      return;
    }

    setBusy(true);
    setError(null);

    const input: TaskInput = {
      title: draft.title,
      description: draft.description.trim() ? draft.description.trim() : null,
      priority: draft.priority,
      dueDate: draft.dueDate ? new Date(`${draft.dueDate}T00:00:00Z`).toISOString() : null,
      assigneeId: draft.assigneeId || null
    };

    try {
      let taskId = modal.task?.id ?? null;

      if (modal.mode === 'create') {
        const created = await tasksApi.create(modal.column.id, input);
        taskId = created.id;
      } else if (modal.task) {
        await tasksApi.update(modal.task.id, input);
      }

      if (taskId) {
        await tagsApi.setTaskTags(taskId, draft.tagIds);
      }

      setModal(null);
      await load();
    } catch {
      setError(t('board.taskSaveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const deleteTask = async (task: Task) => {
    if (!window.confirm(t('board.confirmDeleteTask', { title: task.title }))) {
      return;
    }

    try {
      await tasksApi.remove(task.id);
      await load();
    } catch {
      setError(t('board.taskDeleteFailed'));
    }
  };

  const addMember = async (event: FormEvent) => {
    event.preventDefault();

    if (!projectId || !memberEmail.trim()) {
      return;
    }

    setError(null);

    try {
      await projectsApi.addMember(projectId, memberEmail.trim(), memberRole);
      setMemberEmail('');
      await load();
    } catch {
      setError(t('board.memberAddFailed'));
    }
  };

  const removeMember = async (userId: string, displayName: string) => {
    if (!projectId) {
      return;
    }

    if (!window.confirm(t('board.confirmRemoveMember', { name: displayName }))) {
      return;
    }

    try {
      await projectsApi.removeMember(projectId, userId);
      await load();
    } catch {
      setError(t('board.memberRemoveFailed'));
    }
  };

  const addColumn = async (event: FormEvent) => {
    event.preventDefault();

    if (!projectId || !newColumnName.trim()) {
      return;
    }

    try {
      await boardApi.createColumn(projectId, newColumnName.trim(), newColumnIsDone);
      setNewColumnName('');
      setNewColumnIsDone(false);
      setColumnFormOpen(false);
      await load();
    } catch {
      setError(t('board.columnCreateFailed'));
    }
  };

  const renameColumn = async (column: BoardColumn) => {
    if (!projectId) {
      return;
    }

    const name = window.prompt(t('board.promptRenameColumn'), column.name);
    if (!name || !name.trim() || name.trim() === column.name) {
      return;
    }

    try {
      await boardApi.updateColumn(projectId, column.id, name.trim(), column.isDone);
      await load();
    } catch {
      setError(t('board.columnRenameFailed'));
    }
  };

  const deleteColumn = async (column: BoardColumn) => {
    if (!projectId) {
      return;
    }

    if (!window.confirm(t('board.confirmDeleteColumn', { name: column.name }))) {
      return;
    }

    try {
      await boardApi.deleteColumn(projectId, column.id);
      await load();
    } catch {
      setError(t('board.columnDeleteFailed'));
    }
  };

  const addTag = async (event: FormEvent) => {
    event.preventDefault();

    if (!projectId || !newTagName.trim()) {
      return;
    }

    const palette = ['#38bdf8', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#f472b6'];
    const color = palette[projectTags.length % palette.length];

    try {
      await tagsApi.create(projectId, newTagName.trim(), color);
      setNewTagName('');
      await load();
    } catch {
      setError(t('board.tagCreateFailed'));
    }
  };

  const deleteTag = async (tag: Tag) => {
    if (!window.confirm(t('board.confirmDeleteTag', { name: tag.name }))) {
      return;
    }

    try {
      await tagsApi.remove(tag.id);
      await load();
    } catch {
      setError(t('board.tagDeleteFailed'));
    }
  };

  if (loading) {
    return <div className="page-loading">{t('common.loadingBoard')}</div>;
  }

  const isManager = project?.members.some((member) => member.userId === user?.id && member.role === 'Manager') ?? false;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <Link to="/projects" className="button button-ghost">
            {t('common.backToProjects')}
          </Link>
          <div>
            <strong>{project?.name ?? t('board.projectFallback')}</strong>
            <span className="muted"> {t('board.owner', { name: project?.ownerName })}</span>
          </div>
        </div>
        <div className="topbar-right">
          <LanguageSwitcher />
          <span className="muted">{user?.displayName ?? user?.userName}</span>
          <button className="button button-ghost" type="button" onClick={() => setSettingsOpen(true)}>
            {t('settings.open')}
          </button>
          <button className="button button-ghost" type="button" onClick={logout}>
            {t('common.logout')}
          </button>
        </div>
      </header>

      <main className="container">
        {error && <div className="alert alert-error">{error}</div>}

        {analytics && (
          <section className="card stats">
            <div className="stat">
              <span className="stat-value">{analytics.total}</span>
              <span className="muted">{t('board.totalTasks')}</span>
            </div>
            <div className="stat">
              <span className="stat-value">{analytics.done}</span>
              <span className="muted">{t('board.done')}</span>
            </div>
            <div className="stat">
              <span className="stat-value">{analytics.overdue}</span>
              <span className="muted">{t('board.overdue')}</span>
            </div>
            <div className="stat stat-wide">
              <span className="stat-value">{analytics.completionPercent}%</span>
              <div className="progress">
                <div className="progress-fill" style={{ width: `${analytics.completionPercent}%` }} />
              </div>
            </div>
          </section>
        )}

        {analytics && analytics.byPriority.length > 0 && (
          <section className="card priority-chart">
            <h3>{t('board.priorityChart')}</h3>
            {analytics.byPriority.map((item) => {
              const max = Math.max(...analytics.byPriority.map((stat) => stat.count));
              const width = max === 0 ? 0 : Math.round((item.count / max) * 100);

              return (
                <div key={item.priority} className="priority-row">
                  <span className="priority-row-label">{t(`priority.${item.priority}`)}</span>
                  <div className="priority-bar">
                    <div
                      className={`priority-bar-fill priority-bar-${item.priority.toLowerCase()}`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className="muted">{item.count}</span>
                </div>
              );
            })}
          </section>
        )}

        {analytics && analytics.byTag.length > 0 && (
          <section className="card">
            <h3>{t('board.tagsChart')}</h3>
            {analytics.byTag.map((item) => {
              const max = Math.max(...analytics.byTag.map((stat) => stat.count));
              const width = max === 0 ? 0 : Math.round((item.count / max) * 100);

              return (
                <div key={item.tagId} className="tag-row">
                  <span className="tag-row-label">
                    <span className="tag-row-dot" style={{ background: item.color }} />
                    {item.name}
                  </span>
                  <div className="priority-bar">
                    <div className="priority-bar-fill" style={{ width: `${width}%`, background: item.color }} />
                  </div>
                  <span className="muted">{item.count}</span>
                </div>
              );
            })}
          </section>
        )}

        <section className="card members">
          <h3>{t('board.membersTitle')}</h3>
          <div className="badges">
            {project?.members.map((member) => (
              <span key={member.userId} className="badge">
                {member.displayName} ({t(`role.${member.role}`)})
                {isManager && member.displayName !== project.ownerName && (
                  <button
                    type="button"
                    className="badge-remove"
                    title={t('board.removeMemberTooltip')}
                    onClick={() => removeMember(member.userId, member.displayName)}
                  >
                    X
                  </button>
                )}
              </span>
            ))}
          </div>

          <div className="tags-panel">
            <h4>{t('board.tagsTitle')}</h4>
            <div className="badges">
              {projectTags.length === 0 && <span className="muted">{t('board.noTags')}</span>}
              {projectTags.map((tag) => (
                <span key={tag.id} className="tag" style={{ borderColor: tag.color, color: tag.color }}>
                  {tag.name}
                  {isManager && (
                    <button
                      type="button"
                      className="badge-remove"
                      title={t('common.delete')}
                      onClick={() => deleteTag(tag)}
                    >
                      X
                    </button>
                  )}
                </span>
              ))}
            </div>

            {isManager && (
              <form className="row" onSubmit={addTag}>
                <input
                  className="grow"
                  placeholder={t('board.tagPlaceholder')}
                  value={newTagName}
                  onChange={(event) => setNewTagName(event.target.value)}
                />
                <button className="button button-ghost" type="submit">
                  {t('board.addTag')}
                </button>
              </form>
            )}
          </div>

          {isManager && (
            <form className="row" onSubmit={addMember}>
              <input
                className="grow"
                placeholder={t('board.memberEmailPlaceholder')}
                value={memberEmail}
                onChange={(event) => setMemberEmail(event.target.value)}
              />
              <select value={memberRole} onChange={(event) => setMemberRole(event.target.value as ProjectRole)}>
                <option value="Executor">{t('role.Executor')}</option>
                <option value="Manager">{t('role.Manager')}</option>
              </select>
              <button className="button button-primary" type="submit">
                {t('board.addMember')}
              </button>
            </form>
          )}
        </section>

        {isManager && (
          <section className="card">
            <div className="row">
              <h3 className="grow">{t('board.columnsTitle')}</h3>
              <button
                className="button button-ghost"
                type="button"
                onClick={() => setColumnFormOpen((open) => !open)}
              >
                {columnFormOpen ? t('common.hide') : t('board.addColumn')}
              </button>
            </div>

            {columnFormOpen && (
              <form className="row" onSubmit={addColumn}>
                <input
                  className="grow"
                  placeholder={t('board.columnPlaceholder')}
                  value={newColumnName}
                  onChange={(event) => setNewColumnName(event.target.value)}
                />
                <label className="row checkbox-row">
                  <input
                    className="checkbox"
                    type="checkbox"
                    checked={newColumnIsDone}
                    onChange={(event) => setNewColumnIsDone(event.target.checked)}
                  />
                  <span className="muted">{t('board.columnIsDone')}</span>
                </label>
                <button className="button button-primary" type="submit">
                  {t('board.createColumn')}
                </button>
              </form>
            )}
          </section>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={board?.columns.map((column) => column.id) ?? []}
            strategy={horizontalListSortingStrategy}
          >
            <section className="board">
              {board?.columns.map((column) => (
                <TaskColumn
                  key={column.id}
                  column={column}
                  canManage={isManager}
                  onAddTask={(target) => setModal({ mode: 'create', column: target, task: null })}
                  onEditTask={(task) => {
                    const columnOfTask = board.columns.find((c) => c.tasks.some((t) => t.id === task.id));
                    if (columnOfTask) {
                      setModal({ mode: 'edit', column: columnOfTask, task });
                    }
                  }}
                  onDeleteTask={deleteTask}
                  onRenameColumn={renameColumn}
                  onDeleteColumn={deleteColumn}
                  onToggleDone={toggleDone}
                />
              ))}
            </section>
          </SortableContext>

          <DragOverlay>
            {activeTask ? (
              <div className="task-card dragging">
                <h4>{activeTask.title}</h4>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      {modal && (
        <TaskModal
          key={`${modal.mode}-${modal.task?.id ?? modal.column.id}`}
          mode={modal.mode}
          columnName={modal.column.name}
          task={modal.task}
          members={project?.members ?? []}
          tags={projectTags}
          busy={busy}
          onCancel={() => setModal(null)}
          onSubmit={submitTask}
        />
      )}

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

