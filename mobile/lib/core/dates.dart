/// Calendar days are 'YYYY-MM-DD' text, as the server keeps them: they compare and sort as text.
library;

import 'strings.dart';

String _two(int n) => n.toString().padLeft(2, '0');

String toDay(DateTime d) => '${d.year}-${_two(d.month)}-${_two(d.day)}';

DateTime fromDay(String day) {
  final p = day.split('-').map(int.parse).toList();
  return DateTime(p[0], p[1], p[2]);
}

String addDays(String day, int n) {
  final d = fromDay(day);
  return toDay(DateTime(d.year, d.month, d.day + n));
}

DateTime _utc(String day) {
  final d = fromDay(day);
  return DateTime.utc(d.year, d.month, d.day);
}

/// Whole days from a to b.
int daysBetween(String a, String b) => _utc(b).difference(_utc(a)).inDays;

enum Due { late, today, soon, later, done }

typedef DueState = ({Due kind, int days});

DueState dueState(String due, bool done, String today) {
  if (done) return (kind: Due.done, days: 0);
  final n = daysBetween(today, due);
  if (n < 0) return (kind: Due.late, days: -n);
  if (n == 0) return (kind: Due.today, days: 0);
  return (kind: n <= 7 ? Due.soon : Due.later, days: n);
}

/// The deadline is asked for with these: today, tomorrow, the coming Friday, in one week and in two.
List<({String day, String label})> quickDays(S t, String today) {
  final friday = (5 - fromDay(today).weekday % 7 + 7) % 7;
  final out = <({String day, String label})>[];
  for (final (i, n) in [0, 1, friday == 0 ? 7 : friday, 7, 14].indexed) {
    final day = addDays(today, n);
    // On a Thursday "Friday" is also "Tomorrow": keep the first name only.
    if (out.every((q) => q.day != day)) out.add((day: day, label: t.quick[i]));
  }
  return out;
}

const _monthsAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const _monthsEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/// Dates in words, always with Western digits.
extension Dates on S {
  String monthName(DateTime d) => (ar ? _monthsAr : _monthsEn)[d.month - 1];
  String _mon(DateTime d) => ar ? _monthsAr[d.month - 1] : _monthsEn[d.month - 1].substring(0, 3);

  String weekday(DateTime d) => weekdays[d.weekday % 7];
  String weekdayShort(DateTime d) => weekdaysShort[d.weekday % 7];

  /// 5 Dec
  String short(DateTime d) => '${d.day} ${_mon(d)}';
  String shortDay(String day) => short(fromDay(day));
  String shortAt(int ms) => short(DateTime.fromMillisecondsSinceEpoch(ms));

  /// 5 Dec 2026
  String mid(DateTime d) => '${short(d)} ${d.year}';

  /// Saturday 5 December
  String long(DateTime d) => '${weekday(d)}${ar ? '،' : ''} ${d.day} ${monthName(d)}';

  /// Saturday 5 December 2026
  String full(DateTime d) => '${long(d)} ${d.year}';

  /// Sat 5 Dec 2026
  String picked(DateTime d) => '${ar ? '${weekday(d)}،' : weekdayShort(d)} ${mid(d)}';

  /// December 2026
  String month(DateTime d) => '${monthName(d)} ${d.year}';

  /// Weeks start on Saturday in Arabic and on Monday in English (Sunday is 0).
  int get weekStart => ar ? 6 : 1;

  /// The short weekday names in the order the week runs.
  List<String> get week => [for (var i = 0; i < 7; i++) weekdaysShort[(i + weekStart) % 7]];

  /// Whole weeks that cover a month.
  List<DateTime> monthCells(DateTime month) {
    final shift = (DateTime(month.year, month.month).weekday % 7 - weekStart + 7) % 7;
    final out = <DateTime>[];
    for (var i = 0; i < 42; i++) {
      final d = DateTime(month.year, month.month, 1 - shift + i);
      if (i >= 28 && i % 7 == 0 && d.month != month.month) break;
      out.add(d);
    }
    return out;
  }

  /// "Active now", "Last seen 5m ago", "Last seen 3 Dec".
  String lastSeen(int? ms, DateTime now) {
    if (ms == null) return seenNever;
    final ago = now.difference(DateTime.fromMillisecondsSinceEpoch(ms));
    if (ago < seenOnline) return seenNow;
    if (ago.inMinutes < 60) return seenMin(ago.inMinutes);
    if (ago.inHours < 24) return seenHour(ago.inHours);
    if (ago.inDays < 7) return seenDay(ago.inDays);
    final d = DateTime.fromMillisecondsSinceEpoch(ms);
    return seenDate(d.year == now.year ? short(d) : mid(d));
  }
}

const seenOnline = Duration(minutes: 5);
