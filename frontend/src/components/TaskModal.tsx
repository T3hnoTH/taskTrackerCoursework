import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Member, Tag, Task, TaskPriority } from '../types';

export interface TaskDraft {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
  assigneeId: string;
  tagIds: string[];
}

interface Props {
  mode: 'create' | 'edit';
  columnName: string;
  task: Task | null;
  members: Member[];
  tags: Tag[];
  busy: boolean;
  onCancel: () => void;
  onSubmit: (draft: TaskDraft) => void;
}

const priorities: TaskPriority[] = ['Low', 'Normal', 'High', 'Urgent'];

function toDateInput(value: string | null): string {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

export default function TaskModal({ mode, columnName, task, members, tags, busy, onCancel, onSubmit }: Props) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<TaskDraft>({
    title: task?.title ?? '',
    description: task?.description ?? '',
    priority: task?.priority ?? 'Normal',
    dueDate: toDateInput(task?.dueDate ?? null),
    assigneeId: task?.assigneeId ?? '',
    tagIds: task?.tags.map((tag) => tag.id) ?? []
  });
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setError(t('task.title'));
      return;
    }

    onSubmit({ ...draft, title: draft.title.trim() });
  };

  return (
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <form className="card modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={submit}>
        <h2>{mode === 'create' ? t('task.newTask', { column: columnName }) : t('task.editTask')}</h2>

        <label className="field">
          <span>{t('task.title')}</span>
          <input
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            autoFocus
            required
          />
        </label>

        <label className="field">
          <span>{t('task.description')}</span>
          <textarea
            rows={4}
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </label>

        <div className="row">
          <label className="field grow">
            <span>{t('task.priority')}</span>
            <select
              value={draft.priority}
              onChange={(event) => setDraft({ ...draft, priority: event.target.value as TaskPriority })}
            >
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {t(`priority.${priority}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="field grow">
            <span>{t('task.dueDate')}</span>
            <input
              type="date"
              value={draft.dueDate}
              onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })}
            />
          </label>
        </div>

        <label className="field">
          <span>{t('task.assignee')}</span>
          <select
            value={draft.assigneeId}
            onChange={(event) => setDraft({ ...draft, assigneeId: event.target.value })}
          >
            <option value="">{t('common.notAssigned')}</option>
            {members.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.displayName}
              </option>
            ))}
          </select>
        </label>

        {tags.length > 0 && (
          <div className="field">
            <span>{t('task.tags')}</span>
            <div className="tag-picker">
              {tags.map((tag) => {
                const selected = draft.tagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    className={`tag ${selected ? 'tag-selected' : ''}`}
                    style={{
                      borderColor: tag.color,
                      color: selected ? '#0f172a' : tag.color,
                      background: selected ? tag.color : 'transparent'
                    }}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        tagIds: selected
                          ? draft.tagIds.filter((id) => id !== tag.id)
                          : [...draft.tagIds, tag.id]
                      })
                    }
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <div className="row">
          <button className="button button-primary" type="submit" disabled={busy}>
            {busy ? t('common.saving') : t('common.save')}
          </button>
          <button className="button button-ghost" type="button" onClick={onCancel}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </div>
  );
}
