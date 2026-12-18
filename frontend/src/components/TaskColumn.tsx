import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import type { BoardColumn, Task } from '../types';
import TaskCard from './TaskCard';

interface Props {
  column: BoardColumn;
  canManage: boolean;
  onAddTask: (column: BoardColumn) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onRenameColumn: (column: BoardColumn) => void;
  onDeleteColumn: (column: BoardColumn) => void;
  onToggleDone: (column: BoardColumn) => void;
}

export default function TaskColumn({
  column,
  canManage,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onRenameColumn,
  onDeleteColumn,
  onToggleDone
}: Props) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver
  } = useSortable({ id: column.id, data: { type: 'column' }, disabled: !canManage });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  return (
    <section
      ref={setNodeRef}
      style={style}
      className={`board-column ${isOver ? 'over' : ''} ${isDragging ? 'column-dragging' : ''}`}
    >
      <header className="board-column-head">
        <h3>
          {canManage && (
            <button type="button" className="column-drag-handle" title={t('columns.moveTooltip')} {...attributes} {...listeners}>
              ::
            </button>
          )}
          {column.name}
          {column.isDone && <span className="done-dot" title={t('columns.doneTooltip')} />}
        </h3>
        <div className="column-tools">
          <span className="counter">{column.tasks.length}</span>
          {canManage && (
            <>
              <button
                type="button"
                className={`column-done-toggle ${column.isDone ? 'active' : ''}`}
                title={t('columns.toggleDone')}
                onClick={() => onToggleDone(column)}
              >
                {column.isDone ? 'Done' : 'Final'}
              </button>
              <button type="button" title={t('columns.renameTooltip')} onClick={() => onRenameColumn(column)}>
                Rename
              </button>
              <button type="button" title={t('columns.deleteTooltip')} onClick={() => onDeleteColumn(column)}>
                X
              </button>
            </>
          )}
        </div>
      </header>

      <SortableContext items={column.tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <div className="task-list">
          {column.tasks.map((task) => (
            <TaskCard key={task.id} task={task} onEdit={onEditTask} onDelete={onDeleteTask} />
          ))}
        </div>
      </SortableContext>

      <button className="button button-ghost" type="button" onClick={() => onAddTask(column)}>
        {t('board.addTask')}
      </button>
    </section>
  );
}
