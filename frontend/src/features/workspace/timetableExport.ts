import { categoryName, categoryOf } from './goalScheduler';
import { weekdays, type Plan } from './timetable';

export function saveTimetableCsv(plan: Plan) {
  const cell = (value: string) =>
    '"' + (/^\s*[=+\-@]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
  const rows = plan.week.flatMap((activities, index) => [
    ...activities.map((row) => [
      weekdays[index] ?? '',
      row.start,
      row.end,
      row.label,
      categoryName(categoryOf(row)),
    ]),
    [weekdays[index] ?? '', plan.settings.sleep, plan.settings.wake, 'Sleep window', 'Rest'],
  ]);
  const body = [['Day', 'Start', 'End', 'Activity', 'Category'], ...rows]
    .map((row) => row.map(cell).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mindfulstep-timetable.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
