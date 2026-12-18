import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import type { Task } from '../types';

interface Props {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export default function TaskCard({ task, onEdit, onDelete }: Props) {
  const { t, i18n } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task' }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  const locale = i18n.language === 'uk' ? 'uk-UA' : 'en-GB';
  const dueDate = task.dueDate ? new Date(task.dueDate) : null;
  const isOverdue = dueDate !== null && dueDate.getTime() < Date.now();

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`task-card ${isDragging ? 'dragging' : ''}`}
      {...attributes}
      {...listeners}
    >
      <div className="task-card-head">
        <h4>{task.title}</h4>
        <span className={`priority priority-${task.priority.toLowerCase()}`}>{t(`priority.${task.priority}`)}</span>
      </div>

      {task.description && <p className="task-desc">{task.description}</p>}

      {task.tags.length > 0 && (
        <div className="task-tags">
          {task.tags.map((tag) => (
            <span key={tag.id} className="tag" style={{ borderColor: tag.color, color: tag.color }}>
              {tag.name}
            </span>
          ))}
        </div>
      )}

      <footer className="task-meta">
        {task.assigneeName && <span className="chip">{task.assigneeName}</span>}
        {dueDate && (
          <span className={`chip ${isOverdue ? 'chip-danger' : ''}`}>
            {dueDate.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}
          </span>
        )}
        <span className="task-actions">
          <button
            type="button"
            title={t('task.editTooltip')}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onEdit(task)}
          >
            Edit
          </button>
          <button
            type="button"
            title={t('task.deleteTooltip')}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onDelete(task)}
          >
            X
          </button>
        </span>
      </footer>
    </article>
  );
}
