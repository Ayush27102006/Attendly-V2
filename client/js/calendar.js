const student = requireAuth();
initLayout(student,'calendar');
const picker = document.getElementById('month');
const container = document.getElementById('calendar-grid-container');
const detail = document.getElementById('day-detail');
const today = new Date();
picker.value = new Date(+today - today.getTimezoneOffset()*60000).toISOString().slice(0,7);
async function loadMonth() {
  const month = picker.value;
  if (!month) return;
  try {
    const {marks} = await getCalendar(student.rollNumber,month);
    if (picker.value !== month) return;
    const [year,m] = month.split('-').map(Number);
    const grid = document.createElement('div');
    grid.className = 'calendar-grid';
    for (const day of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']) {
      const heading = document.createElement('span');
      heading.textContent = day;
      grid.append(heading);
    }
    for (let i=0; i<new Date(year,m-1,1).getDay(); i++) grid.append(document.createElement('span'));
    for (let d=1; d<=new Date(year,m,0).getDate(); d++) {
      const date = month + '-' + String(d).padStart(2,'0');
      const entries = marks.filter(mark => mark.class_date === date);
      const button = document.createElement('button');
      button.textContent = d;
      button.className = 'cal-day';
      if (entries.length) button.classList.add(entries.every(e=>e.present) ? 'cal-present' :
        entries.every(e=>!e.present) ? 'cal-absent' : 'cal-partial');
      button.onclick = () => {
        detail.replaceChildren();
        const title = document.createElement('h3');
        title.textContent = date;
        detail.append(title);
        if (!entries.length) detail.append('No classes recorded.');
        for (const mark of entries) {
          const line = document.createElement('p');
          line.textContent = mark.name + ' · ' + (mark.present ? 'Present' : 'Absent');
          detail.append(line);
        }
      };
      grid.append(button);
    }
    container.replaceChildren(grid);
    detail.textContent = 'Select a day to see recorded classes.';
  } catch (error) { container.textContent = error.message; }
}
picker.onchange = loadMonth;
loadMonth();
