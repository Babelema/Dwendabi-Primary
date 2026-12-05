(function () {
  if (document.body.dataset.page !== 'teachers' || !SMS.app.isLoggedIn()) return;
  const D = SMS.data;
  SMS.ui.crudPage({
    key: 'teachers', label: 'Teacher', uniq: 'teacherId', uniqLabel: 'Teacher ID', defaults: {},
    hint: 'Search by name, ID or subject', search: ['fullName', 'teacherId', 'subject'], filterField: 'assignedClass', filterOptions: D.classNames(),
    fields: [
      { name: 'teacherId', label: 'Teacher ID', req: 1 },
      { name: 'fullName', label: 'Full Name', req: 1 },
      { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female'], req: 1 },
      { name: 'phone', label: 'Phone Number', req: 1, pattern: /^\+?[0-9 ]{9,15}$/, msg: 'Enter a valid phone number' },
      { name: 'email', label: 'Email Address', type: 'email', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, msg: 'Enter a valid email' },
      { name: 'subject', label: 'Subject Specialization', req: 1 },
      { name: 'assignedClass', label: 'Assigned Class', type: 'select', options: D.classNames(), first: 'None' },
      { name: 'dateEmployed', label: 'Date Employed', type: 'date', noFuture: 1 }],
    cols: [['Teacher ID', 'teacherId'], ['Full Name', 'fullName'], ['Subject', 'subject'], ['Class', 'assignedClass'], ['Phone', 'phone'], ['Email', 'email']]
  });
})();
