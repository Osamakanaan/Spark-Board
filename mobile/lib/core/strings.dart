/// Every word in the app, Arabic beside English, as on the web (src/i18n.ts).
library;

/// Arabic counts change the noun: one, two, 3 to 10, then 11 and up.
String _arN(int n, String one, String two, String few, String many) => n == 1
    ? one
    : n == 2
    ? two
    : _few(n)
    ? '$n $few'
    : '$n $many';
bool _few(int n) => n % 100 >= 3 && n % 100 <= 10;
String _enN(int n, String one, String many) => '$n ${n == 1 ? one : many}';

String _arDays(int n) => _arN(n, 'يوم واحد', 'يومان', 'أيام', 'يوماً');

/// After "late by" / "in".
String _arDaysBy(int n) => _arN(n, 'يوماً', 'يومين', 'أيام', 'يوماً');
String _arTasks(int n) => n == 0 ? 'لا مهام' : _arN(n, 'مهمة واحدة', 'مهمتان', 'مهام', 'مهمة');

class S {
  const S._(this.ar);
  factory S.of(String lang) => lang == 'en' ? en : arabic;

  final bool ar;
  static const arabic = S._(true), en = S._(false);

  String get lang => ar ? 'ar' : 'en';
  String _(String a, String e) => ar ? a : e;

  String get brand => _('سبارك بورد', 'Spark Board');

  // places
  String get overview => _('نظرة عامة', 'Overview');
  String get board => _('المهام', 'Tasks');
  String get projects => _('المشاريع', 'Projects');
  String get calendar => _('التقويم', 'Calendar');
  String get team => _('الفريق', 'Team');
  String get billing => _('الفواتير', 'Billing');
  String get account => _('حسابي', 'My account');
  String get more => _('المزيد', 'More');
  String get cats => _('الأقسام', 'Categories');

  // common words
  String get add => _('إضافة', 'Add');
  String get cancel => _('إلغاء', 'Cancel');
  String get save => _('حفظ', 'Save');
  String get del => _('حذف', 'Delete');
  String get close => _('إغلاق', 'Close');
  String get undo => _('تراجع', 'Undo');
  String get retry => _('حاول مجدداً', 'Try again');
  String get choose => _('اختر', 'Choose');
  String get showAll => _('عرض الكل', 'Show all');
  String showMore(int n) => _('عرض $n أخرى', 'Show $n more');
  String get newTask => _('مهمة جديدة', 'New task');
  String get newProject => _('مشروع جديد', 'New project');
  String get signOut => _('تسجيل الخروج', 'Sign out');
  String get language => _('اللغة', 'Language');
  String get theme => _('المظهر', 'Theme');
  String get themeAuto => _('تلقائي', 'Auto');
  String get themeLight => _('فاتح', 'Light');
  String get themeDark => _('داكن', 'Dark');

  /// A theme's name.
  String look(String x) => switch (x) {
    'classic' => _('كلاسيكي', 'Classic'),
    'ink' => _('حبر', 'Ink'),
    'sea' => _('بحر', 'Sea'),
    'fairuz' => _('فيروز', 'Teal'),
    'olive' => _('زيتون', 'Olive'),
    'berry' => _('توت', 'Berry'),
    'violet' => _('بنفسج', 'Violet'),
    _ => _('سبارك', 'Spark'),
  };

  // search
  String get find => _('ابحث', 'Search');
  String get findPh => _('ابحث عن مهمة أو مشروع أو شخص', 'Find a task, project or person');
  String get findNone => _('لا نتائج.', 'No results.');
  String get findGo => _('انتقل إلى', 'Go to');
  String get findDo => _('أنشئ', 'Create');

  // categories
  String get addCat => _('قسم جديد', 'New category');
  String get editCat => _('تعديل القسم', 'Edit category');
  String get catName => _('اسم القسم', 'Category name');
  String get catNamePh => _('مثلاً: التصوير', 'e.g. Photography');
  String get confirmDel => _('تأكيد الحذف', 'Confirm delete');
  String deleteCatWarn(int n, String target) => n == 0
      ? _('لا توجد مهام في هذا القسم.', 'There are no tasks in this category.')
      : _('${n == 1 ? 'ستُنقل' : 'سيتم نقل'} ${_arTasks(n)} إلى «$target».', '${_enN(n, 'task', 'tasks')} will move to "$target".');
  String get tCat => _('أُضيف القسم', 'Category added');
  String get tCatDeleted => _('حُذف القسم', 'Category deleted');

  // time words
  String dLate(int n, [bool masc = false]) => _('${masc ? 'متأخر' : 'متأخرة'} ${_arDaysBy(n)}', '${_enN(n, 'day', 'days')} late');
  String get dToday => _('اليوم', 'Today');
  String get dTom => _('غداً', 'Tomorrow');
  String get deadline => _('الموعد', 'Deadline');
  String get bToday => _('الموعد اليوم', 'Due today');
  String get bTom => _('الموعد غداً', 'Due tomorrow');
  String bIn(int n) => _('باقي ${_arDays(n)}', '${_enN(n, 'day', 'days')} left');
  String bDone(bool masc) => _(masc ? 'أُنجز' : 'أُنجزت', 'Done');
  String leftWord(int n) => _(
    n == 0
        ? 'الموعد اليوم'
        : n == 1
        ? 'يوم متبقٍ'
        : n == 2
        ? 'يومان متبقيان'
        : _few(n)
        ? 'أيام متبقية'
        : 'يوماً متبقياً',
    n == 0 ? 'due today' : (n == 1 ? 'day left' : 'days left'),
  );

  // overview
  String welcome(String name) => _('أهلاً، $name', 'Welcome, $name');
  String subWeek(int n) => _(
    n == 0
        ? 'لا مواعيد هذا الأسبوع'
        : '${n == 1
              ? 'مهمة واحدة مستحقة'
              : n == 2
              ? 'مهمتان مستحقتان'
              : '${_arTasks(n)} مستحقة'} هذا الأسبوع',
    n == 0 ? 'Nothing due this week' : '${_enN(n, 'task', 'tasks')} due this week',
  );
  String subLate(int n) => _(
    n == 1
        ? 'مهمة متأخرة، ابدأ بها'
        : n == 2
        ? 'مهمتان متأخرتان، ابدأ بهما'
        : '${_arTasks(n)} متأخرة، ابدأ بها',
    n == 1 ? '1 is late, start there' : '$n are late, start there',
  );
  String get focus => _('أقرب موعد كبير', 'Closest big deadline');
  String get focusDone => _('كل مهام المشروع منجزة.', 'Every task in this project is done.');
  String get focusNone => _('لا توجد مهام في المشروع بعد.', 'No tasks in this project yet.');
  String get kToday => _('مستحقة اليوم', 'Due today');
  String get kDoing => _('قيد التنفيذ', 'In progress');
  String get kLate => _('متأخرة', 'Late');
  String get kDone => _('أُنجزت هذا الشهر', 'Done this month');
  String taskWord(int n) => _(n == 0 || _few(n) ? 'مهام' : 'مهمة', n == 1 ? 'task' : 'tasks');
  String get thisWeek => _('هذا الأسبوع', 'This week');
  String get nothingDay => _('لا شيء مستحق في هذا اليوم.', 'Nothing due on this day.');
  String get addHere => _('أضف مهمة لهذا اليوم', 'Add a task for this day');
  String get completion => _('المنجز يومياً', 'Done per day');
  String get in7 => _('في 7 أيام', 'in 7 days');
  String get lateList => _('المتأخرة', 'Late');
  String get nextList => _('القادمة', 'Next up');
  String get noLate => _('لا شيء متأخر', 'Nothing is late');
  String get split => _('العمل المفتوح حسب القسم', 'Open work by category');
  String get noOpen => _('لا توجد مهام مفتوحة.', 'No open tasks.');

  // task lists
  String get list => _('قائمة', 'List');
  String get boardV => _('لوحة', 'Board');
  String get calV => _('تقويم', 'Calendar');
  String get allCats => _('كل الأقسام', 'All categories');
  String get all => _('الكل', 'All');
  String get allProjects => _('كل المشاريع', 'All projects');
  String get noProject => _('بلا مشروع', 'No project');
  String get everyone => _('كل الفريق', 'Everyone');
  String get mine => _('مهامي', 'My tasks');
  String get options => _('خيارات العرض', 'View options');
  String get sortBy => _('الترتيب', 'Sort');
  String get sDue => _('الموعد', 'Deadline');
  String get sPrio => _('الأولوية', 'Priority');
  String get sNew => _('الأحدث', 'Newest');
  String get gTomorrow => _('غداً', 'Tomorrow');
  String get gLater => _('لاحقاً', 'Later');
  String get gDone => _('منجزة', 'Done');
  String get empty => _('لا مهام هنا', 'No tasks here');
  String get dropHere => _('أفلت المهمة هنا', 'Drop the task here');
  String get noTasks => _('لا توجد مهام هنا بعد.', 'No tasks here yet.');
  String get noMatch => _('لا توجد مهام تطابق هذا الفرز.', 'No tasks match these filters.');
  String get clearFilters => _('إزالة الفرز', 'Clear filters');

  /// A task's step on the board.
  String status(String s) => switch (s) {
    'todo' => _('للتنفيذ', 'To do'),
    'doing' => _('قيد التنفيذ', 'In progress'),
    'review' => _('مراجعة', 'Review'),
    _ => _('منجزة', 'Done'),
  };

  // task fields
  String get title => _('المهمة', 'Task');
  String get category => _('القسم', 'Category');
  String get project => _('المشروع', 'Project');
  String get assignee => _('المسؤولون', 'Assignees');
  String get lead => _('المسؤولون', 'Leads');
  String get statusL => _('الحالة', 'Status');
  String get priority => _('الأولوية', 'Priority');
  String prio(String p) => switch (p) {
    'high' => _('عالية', 'High'),
    'normal' => _('عادية', 'Normal'),
    _ => _('منخفضة', 'Low'),
  };
  String get tTitle => _('عنوان المهمة', 'Task title');
  String get tTitlePh => _('ما المطلوب إنجازه؟', 'What needs doing?');
  String get tDesc => _('الوصف', 'Description');
  String get tDescPh => _('أضف تفاصيل (اختياري)', 'Add details (optional)');
  String get tDue => _('متى الموعد؟', 'When is it due?');
  String get tDueReq => _('اختر موعداً. كل مهمة تحتاج واحداً.', 'Pick a deadline. Every task needs one.');
  String get create => _('إنشاء', 'Create');
  String get errTitle => _('اكتب عنواناً.', 'Give it a title.');

  // the open task
  String get checklist => _('الخطوات', 'Steps');
  String get addStep => _('أضف خطوة', 'Add a step');
  String get activity => _('السجل', 'Activity');
  String get comment => _('اكتب تعليقاً', 'Write a comment');
  String get send => _('إرسال', 'Send');
  String get markDone => _('تم الإنجاز', 'Mark done');
  String get reopen => _('إعادة فتح', 'Reopen');
  String get move => _('تأجيل الموعد', 'Move deadline');
  String moved(int n) => _(
    n == 1
        ? 'تأجّل الموعد مرة'
        : n == 2
        ? 'تأجّل الموعد مرتين'
        : 'تأجّل الموعد $n مرات',
    n == 1
        ? 'Deadline moved once'
        : n == 2
        ? 'Deadline moved twice'
        : 'Deadline moved $n times',
  );
  String get moveT => _('تأجيل الموعد يحتاج سبباً', 'Moving a deadline needs a reason');
  String get moveN => _('يُسجَّل كل تأجيل ويراه الفريق.', 'Every move is logged and the team sees it.');
  String get newDate => _('الموعد الجديد', 'New deadline');
  String get reason => _('السبب', 'Reason');
  String get reasonPh => _('ما الذي تغيّر؟ مثلاً: بانتظار ملفات العميل', 'What changed? e.g. waiting for client files');
  String get errReason => _('اكتب سبباً قصيراً.', 'Write a short reason.');
  String get errDate => _('اختر تاريخاً بعد الموعد الحالي.', 'Pick a date after the current deadline.');
  String hCreated(bool project) => project ? _('بدأ المشروع', 'started the project') : _('أنشأها', 'created this');
  String hMoved(String a, String b) => _('أجّل الموعد من $a إلى $b', 'moved the deadline from $a to $b');
  String hDone(bool project) => project ? _('أُنجز المشروع', 'Project done') : _('أُنجزت', 'Done');
  String afterProject(String d) => _('هذا الموعد بعد موعد المشروع ($d)', 'This is after the project deadline ($d)');
  String get attachFiles => _('إرفاق ملفات', 'Attach files');
  String get takePhoto => _('التقاط صورة', 'Take a photo');
  String get fromGallery => _('من المعرض', 'From the gallery');
  String get aFile => _('ملف', 'A file');
  String get uploading => _('جارٍ الرفع…', 'Uploading…');
  String get opening => _('جارٍ الفتح…', 'Opening…');
  String get openWith => _('فتح في تطبيق آخر', 'Open in another app');
  String get noPicture => _('لا يمكن عرض هذه الصورة هنا. افتحها بتطبيق آخر.', "This picture can't be shown here. Open it in another app.");
  String get noApp => _('لا يوجد تطبيق يفتح هذا الملف.', 'No app on this phone opens this file.');
  String get removeAttachment => _('حذف المرفق', 'Remove attachment');
  String get completeTask => _('إتمام المهمة', 'Finish task');
  String get doneNote => _('ملاحظة الإنجاز', 'Finishing note');
  String get doneNotePh => _('ماذا أُنجز؟ (اختياري)', 'What got done? (optional)');
  List<String> get quick =>
      ar ? const ['اليوم', 'غداً', 'الجمعة', 'بعد أسبوع', 'بعد أسبوعين'] : const ['Today', 'Tomorrow', 'Friday', 'In a week', 'In 2 weeks'];
  String get pick => _('اختر تاريخاً', 'Pick a date');
  String get otherDate => _('تاريخ آخر', 'Other date');
  String get tCreated => _('أُنشئت المهمة', 'Task created');
  String get tPCreated => _('أُنشئ المشروع', 'Project created');
  String get tMoved => _('تأجّل الموعد وسُجّل السبب', 'Deadline moved and logged');
  String get tDone => _('تم الإنجاز', 'Done');
  String tStatus(String s) => _('نُقلت إلى «$s»', 'Moved to $s');
  String get tSaved => _('تم الحفظ', 'Saved');
  List<String> get weekdays => ar
      ? const ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : const ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  List<String> get weekdaysShort =>
      ar ? const ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] : const ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  String get prev => _('الشهر السابق', 'Previous month');
  String get next => _('الشهر التالي', 'Next month');

  // projects
  String projectStatus(String s) => switch (s) {
    'active' => _('نشط', 'Active'),
    'coming' => _('قادم', 'Coming'),
    'on_hold' => _('متوقف', 'On hold'),
    'postponed' => _('مؤجّل', 'Postponed'),
    _ => _('منجز', 'Done'),
  };
  String tasksDone(int a, int b) => b == 0
      ? _('بلا مهام بعد', 'No tasks yet')
      : _(
          '$a من ${b == 1
              ? 'مهمة'
              : b == 2
              ? 'مهمتين'
              : _few(b)
              ? '$b مهام'
              : '$b مهمة'}',
          '$a of ${_enN(b, 'task', 'tasks')}',
        );
  String lateTasks(int n) => _(
    n == 1
        ? 'مهمة متأخرة'
        : n == 2
        ? 'مهمتان متأخرتان'
        : '${_arTasks(n)} متأخرة',
    _enN(n, 'late task', 'late tasks'),
  );
  String nLate(int n) => _('$n متأخرة', '$n late');
  String get noProjects => _('لا توجد مشاريع بعد. أنشئ أول مشروع.', 'No projects yet. Create the first one.');
  String get noProjectsHere => _('لا توجد مشاريع بهذه الحالة.', 'No projects with this status.');
  String get pTasks => _('مهام المشروع', 'Project tasks');
  String get pName => _('اسم المشروع', 'Project name');
  String get pNamePh => _('ما اسم المشروع؟', 'What is the project called?');
  String get pDueReq => _('اختر موعداً. كل مشروع يحتاج واحداً.', 'Pick a deadline. Every project needs one.');
  String get pLog => _('سجل الموعد', 'Deadline log');
  String get people => _('الفريق', 'People');

  // sign in
  String get signIn => _('تسجيل الدخول', 'Sign in');
  String get signInSub => _('لوحة مشاريع فريق سبارك لايت', 'The SparkLight team board');
  String get signInLine => _('كل موعد واضح.\nكل مهمة لها صاحب.', 'Every deadline clear.\nEvery task owned.');
  String get email => _('البريد الإلكتروني', 'Email');
  String get password => _('كلمة المرور', 'Password');
  String get showPw => _('إظهار كلمة المرور', 'Show password');

  // team and account
  String get addPerson => _('إضافة شخص', 'Add person');
  String get name => _('الاسم', 'Name');
  String get startPw => _('كلمة مرور أولية', 'Starting password');
  String get startPwNote => _('سلّمها للشخص، ويمكنه تغييرها لاحقاً.', 'Hand it over; they can change it later.');
  String get role => _('الدور', 'Role');
  String roleOf(bool admin) => admin ? _('مدير', 'Admin') : _('عضو', 'Member');
  String get off => _('موقوف', 'Turned off');
  String get turnOff => _('إيقاف الحساب', 'Turn account off');
  String get turnOn => _('تفعيل الحساب', 'Turn account on');
  String get makeAdmin => _('اجعله مديراً', 'Make admin');
  String get makeMember => _('اجعله عضواً', 'Make member');
  String get you => _('أنت', 'You');
  String get curPw => _('كلمة المرور الحالية', 'Current password');
  String get newPw => _('كلمة المرور الجديدة', 'New password');
  String get changePw => _('تغيير كلمة المرور', 'Change password');
  String get color => _('اللون', 'Colour');
  String get personMenu => _('خيارات', 'Options');
  String get changePhoto => _('تغيير الصورة', 'Change photo');
  String get uploadPhoto => _('رفع صورة', 'Upload photo');
  String get removePhoto => _('إزالة الصورة', 'Remove photo');
  String get tPhotoSaved => _('تحدّثت الصورة', 'Photo updated');
  String get tPhotoRemoved => _('أُزيلت الصورة', 'Photo removed');
  String get seenNow => _('نشط الآن', 'Active now');
  String seenMin(int n) => _('آخر ظهور منذ $n د', 'Last seen ${n}m ago');
  String seenHour(int n) => _('آخر ظهور منذ $n س', 'Last seen ${n}h ago');
  String seenDay(int n) => _('آخر ظهور منذ ${_arN(n, 'يوم', 'يومين', 'أيام', 'يوماً')}', 'Last seen ${n}d ago');
  String seenDate(String d) => _('آخر ظهور $d', 'Last seen $d');
  String get seenNever => _('لم يظهر بعد', 'Not seen yet');
  String get wOpen => _('مفتوحة', 'open');
  String get wLate => _('متأخرة', 'late');
  String get wDone => _('أُنجزت هذا الشهر', 'done this month');
  String get freeNow => _('لا مهام مفتوحة', 'No open tasks');
  String get notifications => _('الإشعارات', 'Notifications');
  String get notifDesc =>
      _('تنبيه عند إسناد مهمة لك أو إنجازها أو تأجيل موعدها أو التعليق عليها.', 'An alert when a task is assigned to you, finished, moved or commented on.');
  String get testNotif => _('إشعار تجريبي', 'Send a test');
  String get notifOn => _('الإشعارات مفعّلة', 'Notifications are on');
  String get notifOff => _('توقفت الإشعارات', 'Notifications turned off');
  String get notifDenied => _('الإشعارات محظورة. اسمح بها من إعدادات الهاتف.', 'Notifications are blocked. Allow them in the phone settings.');
  String get notifFailed =>
      _('تعذّر تفعيل الإشعارات. تحتاج خدمات Google واتصالاً بالإنترنت.', 'Could not turn on notifications. They need Google Play services and a connection.');
  String get notifTestSent => _('أُرسل إشعار تجريبي', 'Test notification sent');
  String get version => _('الإصدار', 'Version');

  // billing
  String get newSub => _('اشتراك جديد', 'New subscription');
  String get editSub => _('تعديل الاشتراك', 'Edit subscription');
  String billingSub(int n, int w) {
    if (n == 0) return _('لا اشتراكات فعّالة', 'No active subscriptions');
    final a = _arN(n, 'اشتراك واحد فعّال', 'اشتراكان فعّالان', 'اشتراكات فعّالة', 'اشتراكاً فعّالاً');
    final aw = w == 0
        ? 'لا شيء يتجدد هذا الأسبوع'
        : w == 1
        ? 'واحد يتجدد خلال 7 أيام'
        : w == 2
        ? 'اثنان يتجددان خلال 7 أيام'
        : '$w تتجدد خلال 7 أيام';
    final e = _enN(n, 'active subscription', 'active subscriptions');
    return _('$a، $aw', '$e, ${w == 0 ? 'nothing renews this week' : '$w renewing in 7 days'}');
  }

  String get perMonth => _('التكلفة الشهرية', 'Monthly cost');
  String get dueWeek => _('تتجدد خلال 7 أيام', 'Renews in 7 days');
  String get paidMonth => _('مدفوع هذا الشهر', 'Paid this month');
  String subsN(int n) => _(
    n == 0 ? 'لا اشتراكات' : _arN(n, 'اشتراك واحد', 'اشتراكان', 'اشتراكات', 'اشتراكاً'),
    n == 0 ? 'No subscriptions' : _enN(n, 'subscription', 'subscriptions'),
  );
  String share(int p) => _('$p% من الشهري', '$p% of monthly');
  String yearlyEq(String x) => _('≈ $x شهرياً', '≈ $x a month');
  String renewsIn(int n) => n == 1 ? _('غداً', 'tomorrow') : _('بعد ${_arDaysBy(n)}', 'in ${_enN(n, 'day', 'days')}');
  String get subs => _('الاشتراكات', 'Subscriptions');
  String get whoPays => _('من يدفع', 'Who pays');
  String get recentPays => _('آخر الدفعات', 'Recent payments');
  String get service => _('الخدمة', 'Service');
  String get servicePh => _('Claude، Gemini، Cloudflare…', 'Claude, Gemini, Cloudflare…');
  String get amount => _('المبلغ', 'Amount');
  String get cycle => _('الدورة', 'Cycle');
  String get monthly => _('شهري', 'Monthly');
  String get yearly => _('سنوي', 'Yearly');
  String get perMo => _('/ شهر', '/ month');
  String get perYr => _('/ سنة', '/ year');
  String get renewsOn => _('التجديد القادم', 'Next renewal');
  String get payer => _('يدفعها', 'Paid by');
  String get note => _('ملاحظة', 'Note');
  String get notePh => _('البطاقة، الحساب، الخطة…', 'Card, account, plan…');
  String get markPaid => _('تم الدفع', 'Mark paid');
  String tPaid(String name) => _('سُجّلت دفعة \u2068$name\u2069', 'Payment logged for \u2068$name\u2069');
  String get tUndone => _('أُلغيت الدفعة', 'Payment removed');
  String get stopSub => _('إيقاف الاشتراك', 'Stop subscription');
  String get resumeSub => _('استئناف', 'Resume');
  String get stopped => _('متوقفة', 'Stopped');
  String get tStopped => _('توقّف الاشتراك', 'Subscription stopped');
  String get tSubAdded => _('أُضيف الاشتراك', 'Subscription added');
  String get noSubs => _('لا توجد اشتراكات بعد. أضف أول اشتراك.', 'No subscriptions yet. Add the first one.');
  String get noPays => _('لم تُسجَّل أي دفعة بعد.', 'No payments logged yet.');
  String get errName => _('اكتب اسم الخدمة.', 'Name the service.');
  String get errAmount => _('اكتب مبلغاً أكبر من صفر.', 'Enter an amount above zero.');
  String get errRenew => _('اختر يوم التجديد.', 'Pick the renewal day.');
  String get nobodyPays => _('لا أحد يدفع شيئاً بعد.', 'Nobody is paying for anything yet.');

  /// The API answers with a code; people read a sentence.
  String error(String code) => switch (code) {
    'bad_request' => _('هناك خطأ في المدخلات.', 'Something in the form is wrong.'),
    'unauthorized' => _('انتهت الجلسة. سجّل الدخول مجدداً.', 'Your session ended. Sign in again.'),
    'forbidden' => _('هذا متاح للمدير فقط.', 'Only an admin can do this.'),
    'not_found' => _('غير موجود.', 'Not found.'),
    'invalid_login' => _('البريد أو كلمة المرور غير صحيحة.', 'Wrong email or password.'),
    'locked' => _('محاولات كثيرة. حاول بعد 15 دقيقة.', 'Too many tries. Wait 15 minutes.'),
    'due_required' => _('الموعد النهائي مطلوب.', 'A deadline is required.'),
    'due_in_past' => _('الموعد في الماضي.', 'That deadline is in the past.'),
    'reason_required' => errReason,
    'date_not_later' => errDate,
    'title_required' => _('العنوان مطلوب.', 'A title is required.'),
    'name_required' => _('الاسم مطلوب.', 'A name is required.'),
    'email_taken' => _('هذا البريد مستخدم.', 'That email is already used.'),
    'password_too_short' => _('كلمة المرور 10 أحرف على الأقل.', 'Passwords need at least 10 characters.'),
    'cross_site' => _('طلب مرفوض.', 'Request refused.'),
    'file_too_large' => _('الملف كبير جداً.', 'File is too large.'),
    'invalid_file_type' => _('نوع الملف غير مدعوم. استخدم JPG أو PNG أو WebP أو GIF.', 'Unsupported file type. Use JPG, PNG, WebP or GIF.'),
    'last_category' => _('لا يمكن حذف آخر قسم مفعّل.', 'Cannot remove the last active category.'),
    'amount_required' => errAmount,
    'offline' => _('لا يوجد اتصال.', 'No connection.'),
    _ => _('حدث خطأ. حاول مجدداً.', 'Something went wrong. Try again.'),
  };
}
