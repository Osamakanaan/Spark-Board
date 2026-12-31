/// What the API returns, kept as the JSON it came in: easy to save on the phone and to change in place.
library;

typedef Json = Map<String, dynamic>;

List<String> _ids(Object? v) => (v as List?)?.cast<String>() ?? const [];
List<Json> _rows(Object? v) => (v as List?)?.cast<Json>() ?? const [];

enum Tone { blue, pink, green, orange, violet, teal, yellow, grey }

Tone _tone(Object? v) => Tone.values.asNameMap()[v] ?? Tone.grey;

const taskStatuses = ['todo', 'doing', 'review', 'done'];
const projectStatuses = ['active', 'coming', 'on_hold', 'postponed', 'done'];
const priorities = ['high', 'normal', 'low'];

extension type Me(Json j) {
  String get id => j['id'];
  String get email => j['email'];
  String get name => j['name'];
  String get firstName => name.split(' ').first;
  bool get admin => j['role'] == 'admin';
  String get lang => j['lang'];
  String? get photo => j['photoUrl'];
}

extension type Person(Json j) {
  String get id => j['id'];
  String get name => j['name'];
  String get email => j['email'];
  bool get admin => j['role'] == 'admin';
  bool get active => j['active'];
  int get color => int.parse('ff${(j['color'] as String).substring(1)}', radix: 16);
  String? get photo => j['photoUrl'];

  /// Only an admin is told when people were last here.
  bool get seenKnown => j.containsKey('lastSeenAt');
  int? get seenAt => j['lastSeenAt'];
}

extension type Category(Json j) {
  String get id => j['id'];
  String get name => j['name'];
  Tone get tone => _tone(j['tone']);
  bool get active => j['active'];
}

extension type Move(Json j) {
  String get from => j['fromDate'];
  String get to => j['toDate'];
  String get reason => j['reason'];
  String get userId => j['userId'];
  int get at => j['createdAt'];
}

extension type Project(Json j) {
  String get id => j['id'];
  String get name => j['name'];
  String get description => j['description'];
  List<String> get categoryIds => _ids(j['categoryIds']);
  String get leadId => j['leadId'];
  List<String> get leadIds => _ids(j['leadIds']);
  List<String> get memberIds => _ids(j['memberIds']);
  String get due => j['due'];
  String get status => j['status'];
  bool get done => status == 'done';
  int get createdAt => j['createdAt'];
  int? get doneAt => j['doneAt'];
  int get taskCount => j['taskCount'];
  int get doneCount => j['doneCount'];
  int get lateCount => j['lateCount'];
  int get moveCount => j['moveCount'];
  int get percent => taskCount == 0 ? 0 : (doneCount / taskCount * 100).round();

  /// Only in the answer for one project.
  List<Move> get moves => _rows(j['moves']).map(Move.new).toList();
}

extension type Step(Json j) {
  String get id => j['id'];
  String get text => j['text'];
  bool get done => j['done'];
}

extension type Comment(Json j) {
  String get userId => j['userId'];
  String get body => j['body'];
  int get at => j['createdAt'];
}

extension type Attachment(Json j) {
  String get id => j['id'];
  bool get forDone => j['kind'] == 'done';
  String get name => j['name'];
  int get size => j['size'];
  String get type => j['contentType'];
  String get url => j['url'];
  String get uploadedBy => j['uploadedBy'];
  bool get isImage => type.startsWith('image/') && type != 'image/svg+xml';
}

/// A task, or the task with everything inside it (steps, comments, files, moves) once it has been opened.
extension type Task(Json j) {
  String get id => j['id'];
  String? get projectId => j['projectId'];
  String get categoryId => j['categoryId'];
  String get title => j['title'];
  String get description => j['description'];
  String get status => j['status'];
  bool get done => status == 'done';
  String get priority => j['priority'];
  bool get high => priority == 'high';
  int get rank => high ? 3 : (priority == 'normal' ? 2 : 1);
  String get assigneeId => j['assigneeId'];
  List<String> get assigneeIds => _ids(j['assigneeIds']);
  List<String> get memberIds => _ids(j['memberIds']);
  List<String> get everyone => {assigneeId, ...assigneeIds, ...memberIds}.toList();
  String get due => j['due'];
  int get createdAt => j['createdAt'];
  int? get doneAt => j['doneAt'];
  int get moveCount => j['moveCount'];
  int get commentCount => j['commentCount'];
  int get checkDone => j['checkDone'];
  int get checkTotal => j['checkTotal'];

  bool get full => j.containsKey('attachments');
  List<Step> get steps => _rows(j['checklist']).map(Step.new).toList();
  List<Comment> get comments => _rows(j['comments']).map(Comment.new).toList();
  List<Move> get moves => _rows(j['moves']).map(Move.new).toList();
  List<Attachment> get attachments => _rows(j['attachments']).map(Attachment.new).toList();
  String? get doneNote => j['doneNote'];
  String get createdBy => j['createdBy'];

  Task but(Json changes) => Task({...j, ...changes});

  /// Without what only the open task shows, for the lists.
  Task get row => Task({...j}..removeWhere((k, _) => const {'checklist', 'comments', 'moves', 'attachments', 'doneNote', 'createdBy'}.contains(k)));
}

extension type Subscription(Json j) {
  String get id => j['id'];
  String get name => j['name'];
  int get cents => j['amount'];
  bool get yearly => j['cycle'] == 'yearly';
  int get monthlyCents => yearly ? (cents / 12).round() : cents;
  String get renewsOn => j['renewsOn'];
  String get payerId => j['payerId'];
  Tone get tone => _tone(j['tone']);
  String get note => j['note'];
  bool get active => j['active'];
}

extension type Payment(Json j) {
  String get id => j['id'];
  String get subscriptionId => j['subscriptionId'];
  String get payerId => j['payerId'];
  int get cents => j['amount'];
  String get paidOn => j['paidOn'];
  String get createdBy => j['createdBy'];
}
