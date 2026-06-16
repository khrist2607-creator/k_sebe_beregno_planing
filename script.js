const STORAGE_KEY = "gentlePlannerState";

const CATEGORY_LABELS = {
  children: "Дети",
  health: "Здоровье",
  home: "Дом",
  shopping: "Покупки",
  documents: "Документы",
  work: "Работа",
  study: "Учеба",
  family: "Семья",
  finance: "Финансы",
  beauty: "Красота",
  rest: "Отдых",
  selfcare: "Для себя",
  other: "Личное"
};

const CATEGORY_CODES = Object.keys(CATEGORY_LABELS);

const PRIORITY_LABELS = {
  high: "высокий приоритет",
  medium: "средний приоритет",
  low: "низкий приоритет"
};

const RESOURCE_LEVELS = [
  { level: 1, icon: "😣", label: "Очень плохо" },
  { level: 2, icon: "😟", label: "Низкий ресурс" },
  { level: 3, icon: "😐", label: "Нормально" },
  { level: 4, icon: "🙂", label: "Хорошо" },
  { level: 5, icon: "😊", label: "Отлично" }
];

const RELIEF_MESSAGES = [
  "Я немного разгрузила сегодняшний день 🌷",
  "Сегодня можно быть к себе мягче.",
  "Часть дел подождет. Сейчас важнее выдохнуть.",
  "План стал легче, а день — добрее."
];

const COMPLETION_MESSAGES = [
  "Готово. Это уже хороший шаг.",
  "Ты справилась с еще одной задачей.",
  "Отмечено. Можно чуть-чуть выдохнуть.",
  "Маленькое дело тоже считается."
];

const WEEKDAY_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const WEEKDAY_FULL = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота"
];
const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря"
];

function getTodayString() {
  return formatDateInputValue(new Date());
}

function formatDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseDateInputValue(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function addDays(dateString, days) {
  const date = parseDateInputValue(dateString);
  date.setDate(date.getDate() + days);

  return formatDateInputValue(date);
}

function getCycleTargetDate(dateString, cyclePeriodDays) {
  return addDays(dateString, cyclePeriodDays);
}

function getCycleReminderDate(dateString, cyclePeriodDays) {
  return addDays(dateString, cyclePeriodDays - 7);
}

function getDaysBetweenDates(fromDateString, toDateString) {
  const fromDate = parseDateInputValue(fromDateString);
  const toDate = parseDateInputValue(toDateString);
  const millisecondsInDay = 24 * 60 * 60 * 1000;

  return Math.ceil((toDate - fromDate) / millisecondsInDay);
}

function getCurrentWeekDates() {
  const today = parseDateInputValue(getTodayString());
  const monday = new Date(today);
  const diffToMonday = (today.getDay() + 6) % 7;
  monday.setDate(today.getDate() - diffToMonday);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);

    return date;
  });
}

function isDateInCurrentWeek(dateString) {
  return getCurrentWeekDates().some((date) => formatDateInputValue(date) === dateString);
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createDefaultState() {
  return {
    tasks: [],
    currentResourceLevel: 3,
    selectedDate: getTodayString(),
    closedDates: {}
  };
}

function loadStateFromStorage() {
  const defaultState = createDefaultState();

  try {
    const savedState = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!savedState || typeof savedState !== "object") {
      return defaultState;
    }

    return {
      tasks: Array.isArray(savedState.tasks)
        ? savedState.tasks.map(normalizeTask).filter(Boolean)
        : [],
      currentResourceLevel: normalizeResourceLevel(savedState.currentResourceLevel),
      selectedDate: isValidDateString(savedState.selectedDate)
        ? savedState.selectedDate
        : defaultState.selectedDate,
      closedDates: savedState.closedDates && typeof savedState.closedDates === "object"
        ? savedState.closedDates
        : {}
    };
  } catch (error) {
    console.warn("Не удалось прочитать состояние планировщика:", error);
    localStorage.removeItem(STORAGE_KEY);
    return defaultState;
  }
}

function normalizeResourceLevel(value) {
  const numericValue = Number(value);

  return [1, 2, 3, 4, 5].includes(numericValue) ? numericValue : 3;
}

function normalizeTask(task) {
  if (!task || typeof task !== "object") {
    return null;
  }

  const date = isValidDateString(task.date) ? task.date : getTodayString();
  const priority = ["high", "medium", "low"].includes(task.priority)
    ? task.priority
    : "medium";
  const category = CATEGORY_CODES.includes(task.category) ? task.category : "other";
  const cyclePeriodDays = Number(task.cyclePeriodDays) > 0
    ? Number(task.cyclePeriodDays)
    : 0;
  const isCyclic = Boolean(task.isCyclic);

  return {
    id: String(task.id || createId()),
    text: String(task.text || "").trim(),
    date,
    category,
    priority,
    isCompleted: Boolean(task.isCompleted),
    isMainTask: Boolean(task.isMainTask),
    isCritical: Boolean(task.isCritical),
    isCyclic,
    cyclePeriodDays,
    nextReminderDate: isCyclic && cyclePeriodDays > 0
      ? getCycleReminderDate(date, cyclePeriodDays)
      : "",
    postponeCount: Number.isInteger(Number(task.postponeCount))
      ? Number(task.postponeCount)
      : 0,
    createdAt: String(task.createdAt || new Date().toISOString()),
    completedAt: task.completedAt ? String(task.completedAt) : null
  };
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return false;
  }

  const date = parseDateInputValue(value);

  return !Number.isNaN(date.getTime()) && formatDateInputValue(date) === value;
}

window.state = loadStateFromStorage();
const state = window.state;

if (!isDateInCurrentWeek(state.selectedDate)) {
  state.selectedDate = getTodayString();
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Не удалось сохранить состояние планировщика:", error);
  }
}

function createTask(taskData) {
  const normalizedTask = normalizeTask({
    id: createId(),
    text: taskData.text,
    date: taskData.date || state.selectedDate || getTodayString(),
    category: taskData.category || "other",
    priority: taskData.priority || "medium",
    isCompleted: false,
    isMainTask: taskData.isMainTask,
    isCritical: taskData.isCritical,
    isCyclic: taskData.isCyclic,
    cyclePeriodDays: taskData.cyclePeriodDays,
    nextReminderDate: taskData.nextReminderDate,
    postponeCount: 0,
    createdAt: new Date().toISOString(),
    completedAt: null
  });

  if (!normalizedTask || !normalizedTask.text) {
    return null;
  }

  if (normalizedTask.isCyclic && normalizedTask.cyclePeriodDays <= 0) {
    showTaskWarning("Укажите период цикла больше 0 дней");
    return null;
  }

  if (normalizedTask.isMainTask && !canAddMainTaskToDate(normalizedTask.date)) {
    showTaskWarning("Не более 3 главных задач на день");
    return null;
  }

  state.tasks.push(normalizedTask);
  saveToStorage();
  renderCurrentDayTasks();
  renderWeekNavigation();
  renderCyclicReminders();
  renderCounters();

  return normalizedTask;
}

function addTaskFromQuickInput(text) {
  return createTask({
    text,
    date: state.selectedDate,
    category: "other",
    priority: "medium",
    isMainTask: false,
    isCritical: false,
    isCyclic: false,
    cyclePeriodDays: 0,
    nextReminderDate: ""
  });
}

function addTaskFromModal(form) {
  const formData = new FormData(form);
  const text = String(formData.get("title") || "").trim();

  if (!text) {
    const titleInput = form.elements.title;
    titleInput.setCustomValidity("Введите название задачи");
    titleInput.reportValidity();
    titleInput.addEventListener("input", () => titleInput.setCustomValidity(""), {
      once: true
    });

    return null;
  }

  const date = formData.get("date") || state.selectedDate || getTodayString();
  const isCyclic = formData.has("is-recurring");
  const cyclePeriodDays = Number(formData.get("cycle-period")) || 0;
  const isMainTask = formData.has("is-main");

  if (isCyclic && cyclePeriodDays <= 0) {
    const cycleInput = form.elements["cycle-period"];
    showTaskWarning("Укажите период цикла больше 0 дней", form);

    if (cycleInput) {
      cycleInput.setCustomValidity("Укажите период цикла больше 0 дней");
      cycleInput.reportValidity();
      cycleInput.addEventListener("input", () => cycleInput.setCustomValidity(""), {
        once: true
      });
    }

    return null;
  }

  if (isMainTask && !canAddMainTaskToDate(date)) {
    const mainTaskInput = form.elements["is-main"];
    showTaskWarning("Не более 3 главных задач на день", form);

    if (mainTaskInput) {
      mainTaskInput.setCustomValidity("Не более 3 главных задач на день");
      mainTaskInput.reportValidity();
      mainTaskInput.addEventListener("change", () => mainTaskInput.setCustomValidity(""), {
        once: true
      });
    }

    return null;
  }

  return createTask({
    text,
    date,
    category: CATEGORY_CODES.includes(formData.get("category"))
      ? formData.get("category")
      : "other",
    priority: formData.get("priority") || "medium",
    isMainTask,
    isCritical: formData.has("is-critical"),
    isCyclic,
    cyclePeriodDays,
    nextReminderDate: isCyclic && cyclePeriodDays > 0
      ? getCycleReminderDate(date, cyclePeriodDays)
      : ""
  });
}

function deleteTaskById(taskId) {
  const initialLength = state.tasks.length;
  state.tasks = state.tasks.filter((task) => task.id !== taskId);
  window.state = state;

  if (state.tasks.length === initialLength) {
    return;
  }

  saveToStorage();
  renderCurrentDayTasks();
  renderWeekNavigation();
  renderCyclicReminders();
  renderCounters();
}

function toggleTaskCompleted(taskId, isCompleted) {
  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    return;
  }

  task.isCompleted = Boolean(isCompleted);
  task.completedAt = task.isCompleted ? new Date().toISOString() : null;

  saveToStorage();
  renderCurrentDayTasks();
  renderWeekNavigation();
  renderCyclicReminders();
  renderCounters();
}

function postponeTask(taskId, daysFromSelectedDate) {
  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    return;
  }

  task.date = addDays(state.selectedDate, daysFromSelectedDate);
  task.postponeCount += 1;

  saveToStorage();
  renderApp();
}

function makeTaskCyclic(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    return;
  }

  task.isCyclic = true;
  task.cyclePeriodDays = task.cyclePeriodDays > 0 ? task.cyclePeriodDays : 7;
  task.nextReminderDate = getCycleReminderDate(task.date, task.cyclePeriodDays);

  saveToStorage();
  renderCurrentDayTasks();
  renderWeekNavigation();
  renderCyclicReminders();
}

function renderCurrentDayTasks() {
  const taskLists = document.querySelectorAll(".task-section .task-list");

  if (taskLists.length < 2) {
    return;
  }

  const [mainTaskList, otherTaskList] = taskLists;
  const tasksForDay = state.tasks
    .filter((task) => task.date === state.selectedDate)
    .sort(sortTasksForDay);
  const visibleTasksForDay = filterTasksByResource(tasksForDay);
  const hiddenLowPriorityCount = tasksForDay.length - visibleTasksForDay.length;
  const mainTasks = visibleTasksForDay.filter((task) => task.isMainTask);
  const otherTasks = visibleTasksForDay.filter((task) => !task.isMainTask);
  const allMainTasksDone = mainTasks.length === 0
    || mainTasks.every((task) => task.isCompleted);

  renderDayNotices(tasksForDay.length, hiddenLowPriorityCount);

  if (allMainTasksDone) {
    renderCompletedMainTasksBlock(mainTaskList, mainTasks);
  } else {
    renderTaskList(mainTaskList, mainTasks, "Главное на сегодня уже сделано 🌿");
  }

  renderTaskList(otherTaskList, otherTasks, "На этот день задач пока нет");

  const mainTaskSection = document.querySelectorAll(".task-section")[0];
  const mainBadge = mainTaskSection ? mainTaskSection.querySelector(".soft-badge") : null;
  if (mainBadge) {
    mainBadge.textContent = `${mainTasks.length}/3 задачи`;
  }
}

function filterTasksByResource(tasks) {
  if (!isLowResourceMode()) {
    return tasks;
  }

  return tasks.filter((task) => task.priority !== "low");
}

function isLowResourceMode() {
  return state.currentResourceLevel <= 2;
}

function isTaskOverdue(task) {
  return task.date < getTodayString() && !task.isCompleted;
}

function renderDayNotices(totalTasksCount, hiddenLowPriorityCount) {
  const container = getDayNoticesContainer();

  if (!container) {
    return;
  }

  container.innerHTML = "";

  if (totalTasksCount > 15) {
    container.append(createNotice(
      "load-warning strong",
      "Такой объем может быть тяжело выполнить за один день. Предлагаем выбрать главное, перенести часть задач или включить режим низкого ресурса."
    ));
  } else if (totalTasksCount > 10) {
    container.append(createNotice(
      "load-warning",
      "Сегодня список довольно насыщенный."
    ));
  }

  if (isLowResourceMode()) {
    const hiddenText = hiddenLowPriorityCount > 0
      ? ` Низкоприоритетные задачи скрыты: ${hiddenLowPriorityCount}.`
      : "";
    container.append(createNotice(
      "resource-recommendation",
      `Низкий ресурс: оставьте только самое важное, перенесите необязательное и запланируйте паузу.${hiddenText}`
    ));
  }

  container.hidden = !container.children.length;
}

function getDayNoticesContainer() {
  let container = document.querySelector(".day-notices");

  if (container) {
    return container;
  }

  const dayCard = document.querySelector(".day-card");

  if (!dayCard) {
    return null;
  }

  container = document.createElement("section");
  container.className = "day-notices";
  container.setAttribute("aria-label", "Рекомендации дня");
  dayCard.after(container);

  return container;
}

function createNotice(className, text) {
  const notice = document.createElement("p");
  notice.className = `day-notice ${className}`;
  notice.textContent = text;

  return notice;
}

function canAddMainTaskToDate(dateString) {
  return state.tasks.filter((task) => (
    task.date === dateString && task.isMainTask
  )).length < 3;
}

function sortTasksForDay(taskA, taskB) {
  if (taskA.isCompleted !== taskB.isCompleted) {
    return Number(taskA.isCompleted) - Number(taskB.isCompleted);
  }

  const priorityWeight = { high: 0, medium: 1, low: 2 };

  return priorityWeight[taskA.priority] - priorityWeight[taskB.priority]
    || Number(taskB.isCritical) - Number(taskA.isCritical)
    || taskA.createdAt.localeCompare(taskB.createdAt);
}

function renderTaskList(container, tasks, emptyText) {
  container.innerHTML = "";

  if (!tasks.length) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-state";
    emptyMessage.textContent = emptyText;
    container.append(emptyMessage);
    return;
  }

  tasks.forEach((task) => {
    container.append(createTaskElement(task));
  });
}

function renderCompletedMainTasksBlock(container, tasks) {
  container.innerHTML = "";

  const emptyMessage = document.createElement("p");
  emptyMessage.className = "empty-state";
  emptyMessage.textContent = "Главное на сегодня уже сделано 🌿";
  container.append(emptyMessage);

  tasks.forEach((task) => {
    container.append(createTaskElement(task));
  });
}

function showTaskWarning(message, form) {
  const warningContainer = form || document.querySelector(".task-form");
  const modalOverlay = document.querySelector(".modal-overlay");

  if (!warningContainer || (!form && modalOverlay && modalOverlay.classList.contains("is-hidden"))) {
    window.alert(message);
    return;
  }

  let warning = warningContainer.querySelector(".form-warning");

  if (!warning) {
    warning = document.createElement("p");
    warning.className = "form-warning";

    const modalActions = warningContainer.querySelector(".modal-actions");
    warningContainer.insertBefore(warning, modalActions || null);
  }

  warning.textContent = message;
  warning.hidden = false;
}

function clearTaskWarning() {
  const warning = document.querySelector(".form-warning");

  if (warning) {
    warning.hidden = true;
    warning.textContent = "";
  }
}

function createTaskElement(task) {
  const item = document.createElement("article");
  const isOverdue = isTaskOverdue(task);
  item.className = [
    "task-item",
    task.isMainTask ? "main-task" : "",
    isOverdue ? "is-overdue" : ""
  ].filter(Boolean).join(" ");
  item.dataset.taskId = task.id;

  const checkLabel = document.createElement("label");
  checkLabel.className = "task-check";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.isCompleted;
  checkbox.dataset.action = "toggle-task";
  checkbox.dataset.taskId = task.id;

  const checkVisual = document.createElement("span");
  checkLabel.append(checkbox, checkVisual);

  const content = document.createElement("div");
  const title = document.createElement("h3");
  title.textContent = task.text;

  if (task.isCompleted) {
    title.style.textDecoration = "line-through";
    title.style.opacity = "0.65";
  }

  const meta = document.createElement("p");
  meta.textContent = getTaskMetaText(task);
  content.append(title, meta);

  if (isOverdue && task.postponeCount > 5) {
    const hint = document.createElement("p");
    hint.className = "task-hint";
    hint.textContent = "Возможно, сейчас эта задача не является приоритетной";
    content.append(hint);
  }

  const actions = createTaskActions(task, isOverdue);

  item.append(checkLabel, content, actions);

  return item;
}

function createTaskActions(task, isOverdue) {
  const actions = document.createElement("div");
  actions.className = "task-item-actions";

  if (isOverdue && task.postponeCount > 5) {
    actions.append(
      createTaskActionButton("Перенести еще раз", "postpone-task", task.id, "1"),
      createTaskActionButton("Удалить", "delete-task", task.id)
    );

    if (!task.isCyclic) {
      actions.append(createTaskActionButton("Сделать цикличной", "make-cyclic", task.id));
    }

    return actions;
  }

  if (isOverdue) {
    actions.append(
      createTaskActionButton("На завтра", "postpone-task", task.id, "1"),
      createTaskActionButton("На следующую неделю", "postpone-task", task.id, "7")
    );
    return actions;
  }

  actions.append(createTaskActionButton("Удалить", "delete-task", task.id));

  return actions;
}

function createTaskActionButton(text, action, taskId, days) {
  const button = document.createElement("button");
  button.className = "text-button task-action-button";
  button.type = "button";
  button.textContent = text;
  button.dataset.action = action;
  button.dataset.taskId = taskId;

  if (days) {
    button.dataset.days = days;
  }

  return button;
}

function getTaskMetaText(task) {
  const flags = [];

  if (task.isCritical) {
    flags.push("критичная");
  }

  if (task.isCyclic) {
    flags.push(`цикл ${task.cyclePeriodDays || 0} дн.`);
  }

  return [
    CATEGORY_LABELS[task.category] || CATEGORY_LABELS.other,
    PRIORITY_LABELS[task.priority] || PRIORITY_LABELS.medium,
    ...flags
  ].join(" · ");
}

function renderSelectedDayInfo() {
  const selectedDate = parseDateInputValue(state.selectedDate);
  const dayEyebrow = document.querySelector(".day-header .eyebrow");
  const dateChip = document.querySelector(".date-chip");

  if (dayEyebrow) {
    dayEyebrow.textContent = WEEKDAY_FULL[selectedDate.getDay()];
  }

  if (dateChip) {
    dateChip.textContent = `${selectedDate.getDate()} ${MONTHS_GENITIVE[selectedDate.getMonth()]}`;
  }
}

function renderWeekNavigation() {
  const weekButtons = document.querySelectorAll(".week-days .day-button");
  const weekBadge = document.querySelector(".week-card .soft-badge");

  if (!weekButtons.length) {
    return;
  }

  const weekDates = getCurrentWeekDates();

  weekButtons.forEach((button, index) => {
    const currentDate = weekDates[index];
    const dateString = formatDateInputValue(currentDate);
    const tasksForDate = state.tasks.filter((task) => task.date === dateString);
    const tasksCount = tasksForDate.length;
    const hasOverdueTasks = dateString < getTodayString()
      && tasksForDate.some((task) => !task.isCompleted);

    button.dataset.date = dateString;
    button.classList.toggle("active", dateString === state.selectedDate);
    button.classList.toggle("has-overdue", hasOverdueTasks);
    button.setAttribute(
      "aria-label",
      `${WEEKDAY_FULL[currentDate.getDay()]}, ${currentDate.getDate()} ${MONTHS_GENITIVE[currentDate.getMonth()]}, задач: ${tasksCount}${hasOverdueTasks ? ", есть просроченные дела" : ""}`
    );

    renderWeekDayButtonContent(button, currentDate, tasksCount, hasOverdueTasks);
  });

  if (weekBadge && weekDates.length) {
    const monday = weekDates[0];
    const sunday = weekDates[6];
    weekBadge.textContent = `${monday.getDate()}-${sunday.getDate()} ${MONTHS_GENITIVE[sunday.getMonth()]}`;
  }
}

function renderWeekDayButtonContent(button, date, tasksCount, hasOverdueTasks) {
  button.innerHTML = "";

  const dateBlock = document.createElement("span");
  dateBlock.className = "day-button-date";

  const weekday = document.createElement("span");
  weekday.textContent = WEEKDAY_SHORT[date.getDay()];

  const dayNumber = document.createElement("strong");
  dayNumber.textContent = String(date.getDate());

  dateBlock.append(weekday, dayNumber);

  const metaBlock = document.createElement("span");
  metaBlock.className = "day-button-meta";

  if (hasOverdueTasks) {
    const overdueMarker = document.createElement("span");
    overdueMarker.className = "overdue-dot";
    overdueMarker.setAttribute("aria-hidden", "true");
    metaBlock.append(overdueMarker);
  }

  const counter = document.createElement("span");
  counter.className = "day-task-count";
  counter.textContent = String(tasksCount);
  counter.title = `Задач: ${tasksCount}`;
  metaBlock.append(counter);

  button.append(dateBlock, metaBlock);
}

function renderCyclicReminders() {
  const reminderCard = document.querySelector(".reminder-card");

  if (!reminderCard) {
    return;
  }

  const reminders = getActiveCyclicReminders();
  reminderCard.innerHTML = "";

  const heading = document.createElement("h2");
  heading.textContent = "Пора записаться";
  reminderCard.append(heading);

  if (!reminders.length) {
    const emptyText = document.createElement("p");
    emptyText.textContent = "Когда до регулярной процедуры останется неделя, напоминание появится здесь.";
    reminderCard.append(emptyText);
    return;
  }

  const intro = document.createElement("p");
  intro.textContent = "Регулярные процедуры, к которым уже пора подобрать время.";
  reminderCard.append(intro);

  reminders.forEach((task) => {
    reminderCard.append(createCyclicReminderElement(task));
  });
}

function getActiveCyclicReminders() {
  return state.tasks
    .filter(shouldShowCyclicReminder)
    .sort((taskA, taskB) => (
      getCycleTargetDate(taskA.date, taskA.cyclePeriodDays)
        .localeCompare(getCycleTargetDate(taskB.date, taskB.cyclePeriodDays))
    ));
}

function shouldShowCyclicReminder(task) {
  if (!task.isCyclic || task.isCompleted || task.cyclePeriodDays <= 0) {
    return false;
  }

  const reminderDate = task.nextReminderDate
    || getCycleReminderDate(task.date, task.cyclePeriodDays);

  return getTodayString() >= reminderDate;
}

function createCyclicReminderElement(task) {
  const targetDate = getCycleTargetDate(task.date, task.cyclePeriodDays);
  const daysLeft = Math.max(0, getDaysBetweenDates(getTodayString(), targetDate));

  const reminder = document.createElement("article");
  reminder.className = "cyclic-reminder";
  reminder.dataset.taskId = task.id;

  const title = document.createElement("h3");
  title.textContent = task.text;

  const visitDate = document.createElement("p");
  visitDate.textContent = `Дата визита: ${formatHumanDate(targetDate)}`;

  const daysText = document.createElement("p");
  daysText.className = "cyclic-reminder-days";
  daysText.textContent = `Осталось дней: ${daysLeft}`;

  const button = document.createElement("button");
  button.className = "primary-button";
  button.type = "button";
  button.textContent = "Я записалась";
  button.dataset.action = "confirm-cyclic-booking";
  button.dataset.taskId = task.id;

  reminder.append(title, visitDate, daysText, button);

  return reminder;
}

function confirmCyclicBooking(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    removeCyclicReminderElement(taskId);
    return;
  }

  if (!shouldShowCyclicReminder(task)) {
    removeCyclicReminderElement(taskId);
    return;
  }

  const targetDate = getCycleTargetDate(task.date, task.cyclePeriodDays);
  const now = new Date().toISOString();

  task.isCompleted = true;
  task.completedAt = now;

  const nextTask = normalizeTask({
    ...task,
    id: createId(),
    date: targetDate,
    isCompleted: false,
    postponeCount: 0,
    createdAt: now,
    completedAt: null,
    nextReminderDate: getCycleReminderDate(targetDate, task.cyclePeriodDays)
  });

  if (nextTask) {
    state.tasks.push(nextTask);
  }

  saveToStorage();
  renderApp();
}

function removeCyclicReminderElement(taskId) {
  const reminder = document.querySelector(`.cyclic-reminder[data-task-id="${taskId}"]`);

  if (reminder) {
    reminder.remove();
  }
}

function formatHumanDate(dateString) {
  const date = parseDateInputValue(dateString);

  return `${date.getDate()} ${MONTHS_GENITIVE[date.getMonth()]} ${date.getFullYear()}`;
}

function renderCounters() {
  const counterValues = document.querySelectorAll(".counter-item strong");
  const todayTasks = state.tasks.filter((task) => task.date === state.selectedDate);

  if (counterValues[0]) {
    const mainTotal = todayTasks.filter((task) => task.isMainTask).length;
    const mainCompleted = todayTasks.filter((task) => task.isMainTask && task.isCompleted).length;
    counterValues[0].textContent = `${mainCompleted}/${mainTotal}`;
  }

  if (counterValues[1]) {
    counterValues[1].textContent = String(
      todayTasks.filter((task) => task.isCritical && !task.isCompleted).length
    );
  }

  if (counterValues[2]) {
    counterValues[2].textContent = String(
      todayTasks.filter((task) => !task.isCritical && !task.isCompleted).length
    );
  }
}

function syncResourceControls() {
  document.querySelectorAll(".resource-button").forEach((button) => {
    const isSelected = Number(button.dataset.level) === state.currentResourceLevel;

    button.classList.toggle("active", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
}

function renderResourceControls() {
  const resourceOptions = document.querySelector(".resource-options");

  if (!resourceOptions) {
    return;
  }

  resourceOptions.innerHTML = "";

  RESOURCE_LEVELS.forEach((resource) => {
    const button = document.createElement("button");
    button.className = "resource-button";
    button.type = "button";
    button.dataset.level = String(resource.level);
    button.setAttribute("aria-label", `${resource.level}: ${resource.label}`);

    const icon = document.createElement("span");
    icon.className = "resource-icon";
    icon.textContent = resource.icon;

    const label = document.createElement("span");
    label.className = "resource-label";
    label.textContent = resource.label;

    button.append(icon, label);
    resourceOptions.append(button);
  });
}

function setupModalForm() {
  const modalOverlay = document.querySelector(".modal-overlay");
  const form = document.querySelector(".task-form");
  const closeButton = document.querySelector(".modal-header .icon-button");
  const cancelButton = document.querySelector(".modal-actions .secondary-button");
  const openButton = document.querySelector(".task-section .section-heading .text-button");
  const categorySelect = document.querySelector('select[name="category"]');

  if (categorySelect) {
    [...categorySelect.options].forEach((option, index) => {
      option.value = CATEGORY_CODES[index] || "other";
    });
  }

  if (openButton) {
    openButton.textContent = "Добавить";
    openButton.addEventListener("click", openTaskModal);
  }

  if (closeButton) {
    closeButton.addEventListener("click", closeTaskModal);
  }

  if (cancelButton) {
    cancelButton.addEventListener("click", closeTaskModal);
  }

  if (modalOverlay) {
    modalOverlay.addEventListener("click", (event) => {
      if (event.target === modalOverlay) {
        closeTaskModal();
      }
    });
  }

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const createdTask = addTaskFromModal(form);

      if (createdTask) {
        closeTaskModal();
      }
    });
  }
}

function openTaskModal() {
  const modalOverlay = document.querySelector(".modal-overlay");
  const form = document.querySelector(".task-form");

  if (!modalOverlay || !form) {
    return;
  }

  form.reset();
  clearTaskWarning();
  form.elements.date.value = state.selectedDate;
  form.elements.category.value = "other";
  form.elements.priority.value = "medium";
  modalOverlay.classList.remove("is-hidden");
  modalOverlay.setAttribute("aria-hidden", "false");
  form.elements.title.focus();
}

function closeTaskModal() {
  const modalOverlay = document.querySelector(".modal-overlay");

  if (!modalOverlay) {
    return;
  }

  clearTaskWarning();
  modalOverlay.classList.add("is-hidden");
  modalOverlay.setAttribute("aria-hidden", "true");
}

function setupQuickAdd() {
  const quickAddInput = document.querySelector(".quick-add input");

  if (!quickAddInput) {
    return;
  }

  quickAddInput.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();

    const text = quickAddInput.value.trim();

    if (!text) {
      return;
    }

    addTaskFromQuickInput(text);
    quickAddInput.value = "";
  });
}

function setupTaskListActions() {
  document.querySelectorAll(".task-section .task-list").forEach((taskList) => {
    taskList.addEventListener("change", (event) => {
      const target = event.target;

      if (target.dataset.action === "toggle-task") {
        toggleTaskCompleted(target.dataset.taskId, target.checked);
      }
    });

    taskList.addEventListener("click", (event) => {
      const target = event.target;

      if (target.dataset.action === "delete-task") {
        deleteTaskById(target.dataset.taskId);
      }

      if (target.dataset.action === "postpone-task") {
        postponeTask(target.dataset.taskId, Number(target.dataset.days) || 1);
      }

      if (target.dataset.action === "make-cyclic") {
        makeTaskCyclic(target.dataset.taskId);
      }
    });
  });
}

function setupWeekNavigation() {
  document.querySelectorAll(".week-days .day-button").forEach((button) => {
    button.addEventListener("click", () => {
      if (!button.dataset.date) {
        return;
      }

      state.selectedDate = button.dataset.date;
      saveToStorage();
      renderApp();
    });
  });
}

function setupResourceControls() {
  const resourceOptions = document.querySelector(".resource-options");

  if (!resourceOptions) {
    return;
  }

  resourceOptions.addEventListener("click", (event) => {
    const button = event.target.closest(".resource-button");

    if (!button) {
      return;
    }

    state.currentResourceLevel = normalizeResourceLevel(button.dataset.level);
    saveToStorage();
    renderApp();
  });
}

function setupReminderActions() {
  const reminderCard = document.querySelector(".reminder-card");

  if (!reminderCard) {
    return;
  }

  reminderCard.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");

    if (!button) {
      return;
    }

    if (button.dataset.action === "confirm-cyclic-booking") {
      confirmCyclicBooking(button.dataset.taskId);
    }
  });
}

function renderApp() {
  renderSelectedDayInfo();
  renderResourceControls();
  renderWeekNavigation();
  renderCurrentDayTasks();
  renderCounters();
  renderCyclicReminders();
  syncResourceControls();
}

window.saveToStorage = saveToStorage;
window.createTask = createTask;
window.addTaskFromQuickInput = addTaskFromQuickInput;
window.addTaskFromModal = addTaskFromModal;
window.deleteTaskById = deleteTaskById;
window.toggleTaskCompleted = toggleTaskCompleted;
window.postponeTask = postponeTask;
window.makeTaskCyclic = makeTaskCyclic;
window.confirmCyclicBooking = confirmCyclicBooking;
window.renderCurrentDayTasks = renderCurrentDayTasks;
window.renderCyclicReminders = renderCyclicReminders;

setupModalForm();
setupQuickAdd();
setupTaskListActions();
setupWeekNavigation();
setupResourceControls();
setupReminderActions();
renderApp();
saveToStorage();
