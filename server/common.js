function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}
function route(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
function summary(rows) {
  const percent = (a, h) => h ? Math.round(1000 * a / h) / 10 : 0;
  const subjects = rows.map(row => ({
    ...row, missed: row.held - row.attended,
    percentage: percent(row.attended, row.held),
    status: !row.held ? 'Pending' : row.attended * 100 >= row.held * 75 ? 'Safe'
      : row.attended * 100 >= row.held * 65 ? 'Warning' : 'Danger',
    teacher: 'Personal record'
  }));
  const totalHeld = rows.reduce((sum, s) => sum + s.held, 0);
  const totalAttended = rows.reduce((sum, s) => sum + s.attended, 0);
  return {subjects, subjectCount: rows.length, totalHeld, totalAttended,
    totalMissed: totalHeld - totalAttended, overallPercentage: percent(totalAttended, totalHeld)};
}
module.exports = {fail, route, summary};
