(function () {
  if (document.body.dataset.page !== 'students' || !SMS.app.isLoggedIn()) return;
  const D = SMS.data;
  SMS.ui.crudPage({
    key: 'students', label: 'Student', uniq: 'admissionNo', uniqLabel: 'Admission number', defaults: { status: 'Active' },
    hint: 'Search by name or admission number', search: ['fullName', 'admissionNo'], filterField: 'className', filterOptions: D.classNames(),
    fields: [
      { name: 'admissionNo', label: 'Admission Number', req: 1, ph: 'e.g. ADM001 or 2026/001' },
      { name: 'fullName', label: 'Full Name', req: 1 },
      { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female'], req: 1 },
      { name: 'className', label: 'Class', type: 'select', options: D.classNames(), req: 1 },
      { name: 'dob', label: 'Date of Birth', type: 'date', req: 1, noFuture: 1 },
      { name: 'guardianName', label: 'Guardian Name', req: 1 },
      { name: 'guardianPhone', label: 'Guardian Phone Number', pattern: /^\+?[0-9 ]{9,15}$/, msg: 'Enter a valid phone number' }],
    cols: [['Admission No.', 'admissionNo'], ['Full Name', 'fullName'], ['Gender', 'gender'], ['Class', 'className'], ['Guardian', 'guardianName'], ['Guardian Phone', 'guardianPhone']]
  });
})();
