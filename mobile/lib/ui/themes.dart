// Written by `npm run themes` from src/themes.css. Change the colours there, not here.
// dart format off
import 'package:flutter/painting.dart';

import 'theme.dart';

/// Every theme's light side, in the order the picker shows them.
const lightThemes = <String, Pal>{
  'spark': Pal('spark', [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff5f5f6), Color(0xffffffff), Color(0xfff2f2f4), Color(0xffe9e9ed), Color(0xffe8e8eb), Color(0xffd8d8de),
    // fg, fg-2, muted, faint
    Color(0xff141416), Color(0xff3d3d44), Color(0xff6e6e78), Color(0xffa9a9b3),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff1c1c1f), Color(0xff28282c), Color(0xff36363c), Color(0xffd9d9de), Color(0xff9b9ba5),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xffff7a1a), Color(0xffffffff), Color(0xfffff1e6), Color(0xffb4500a), Color(0xffff7a1a), Color(0xffffffff), Color(0xffff7a1a), Color(0xffff7a1a), Color(0xffff7a1a),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
  'classic': Pal('classic', flat: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff5f5f6), Color(0xffffffff), Color(0xfff2f2f4), Color(0xffe9e9ed), Color(0xffe8e8eb), Color(0xffd8d8de),
    // fg, fg-2, muted, faint
    Color(0xff141416), Color(0xff3d3d44), Color(0xff8b8b94), Color(0xffa9a9b3),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff1c1c1f), Color(0xff28282c), Color(0xff323237), Color(0xffd9d9de), Color(0xff8e8e97),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xffff7a1a), Color(0xffffffff), Color(0xfffff1e6), Color(0xffb4500a), Color(0xffff7a1a), Color(0xffffffff), Color(0xffff7a1a), Color(0xffff7a1a), Color(0xffff7a1a),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
  'ink': Pal('ink', [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff4f4f4), Color(0xffffffff), Color(0xfff1f1f1), Color(0xffe6e6e6), Color(0xffe6e6e6), Color(0xffd2d2d2),
    // fg, fg-2, muted, faint
    Color(0xff0e0e0e), Color(0xff383838), Color(0xff696969), Color(0xffa3a3a3),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff0e0e0e), Color(0xff1d1d1d), Color(0xff303030), Color(0xffdcdcdc), Color(0xff999999),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff111111), Color(0xffffffff), Color(0xffe9e9e9), Color(0xff262626), Color(0xffffffff), Color(0xff0e0e0e), Color(0xffffffff), Color(0xff8a8a8a), Color(0xffa0a0a0),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
  'sea': Pal('sea', [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff3f5f8), Color(0xffffffff), Color(0xffeff2f7), Color(0xffe4e9f1), Color(0xffe4e9ef), Color(0xffd0d9e4),
    // fg, fg-2, muted, faint
    Color(0xff0d151f), Color(0xff2c3e54), Color(0xff5e6f85), Color(0xff9baabd),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff111e37), Color(0xff1a2b49), Color(0xff273a5f), Color(0xffcfdcee), Color(0xff8ba0c1),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff1d78f1), Color(0xffffffff), Color(0xffe7f1ff), Color(0xff1957bb), Color(0xff3d94f9), Color(0xffffffff), Color(0xff3d94f9), Color(0xff1d78f1), Color(0xff3d94f9),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
  'fairuz': Pal('fairuz', [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff2f6f6), Color(0xffffffff), Color(0xffedf3f3), Color(0xffe1eaea), Color(0xffe2eaea), Color(0xffccdbda),
    // fg, fg-2, muted, faint
    Color(0xff0b1717), Color(0xff294242), Color(0xff5a7374), Color(0xff98adad),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff06262a), Color(0xff0e3439), Color(0xff1a464c), Color(0xffcbe0e1), Color(0xff86a7aa),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff048b88), Color(0xffffffff), Color(0xffe0f5f3), Color(0xff006262), Color(0xff40d0c6), Color(0xff06262a), Color(0xff40d0c6), Color(0xff048b88), Color(0xff40d0c6),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
  'olive': Pal('olive', [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff5f5f2), Color(0xffffffff), Color(0xfff1f2ec), Color(0xffe8e9e1), Color(0xffe7e8e1), Color(0xffd7d9cc),
    // fg, fg-2, muted, faint
    Color(0xff15160f), Color(0xff3e4030), Color(0xff6d7060), Color(0xffa8ab9a),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff1f2413), Color(0xff2b311d), Color(0xff3a4129), Color(0xffdadfcd), Color(0xff9fa58b),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff667a20), Color(0xffffffff), Color(0xffeff4de), Color(0xff495b0d), Color(0xffb5cf55), Color(0xff1f2413), Color(0xffb5cf55), Color(0xff667a20), Color(0xffb5cf55),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
  'berry': Pal('berry', [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff8f5f6), Color(0xffffffff), Color(0xfff5f0f2), Color(0xffeee6e9), Color(0xffede6e8), Color(0xffe0d4d9),
    // fg, fg-2, muted, faint
    Color(0xff1a1216), Color(0xff4a3940), Color(0xff7b6871), Color(0xffb5a3ab),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff2e1524), Color(0xff3e2031), Color(0xff522d43), Color(0xffeed6e1), Color(0xffba93a7),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xffc52c7c), Color(0xffffffff), Color(0xfffbebf2), Color(0xff9e1e5e), Color(0xffec4d98), Color(0xffffffff), Color(0xffec4d98), Color(0xffc52c7c), Color(0xffec4d98),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
  'violet': Pal('violet', [
    // frame, card, card-2, card-3, line, line-2
    Color(0xfff5f5f8), Color(0xffffffff), Color(0xfff1f1f7), Color(0xffe8e8f1), Color(0xffe7e7ef), Color(0xffd7d7e4),
    // fg, fg-2, muted, faint
    Color(0xff14131f), Color(0xff3c3a54), Color(0xff6c6a85), Color(0xffa7a6bd),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff201937), Color(0xff2c2449), Color(0xff3c335f), Color(0xffdcd9ee), Color(0xffa09ac1),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff7455e3), Color(0xffffffff), Color(0xfff1effe), Color(0xff5b3cbc), Color(0xff917cf4), Color(0xffffffff), Color(0xff917cf4), Color(0xff7455e3), Color(0xff917cf4),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xfffdecee), Color(0xffb3212c), Color(0xfffff4df), Color(0xff90550a), Color(0xffe4f6ed), Color(0xff0f7247),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xffe7efff), Color(0xff2e5bc9), Color(0xfffde9f2), Color(0xffbf2e70), Color(0xffe3f6ec), Color(0xff167f52), Color(0xfffff0e3), Color(0xffc25705),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xfff0eaff), Color(0xff6842d4), Color(0xffe2f5f7), Color(0xff127c89), Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]),
};

/// And its dark side.
const darkThemes = <String, Pal>{
  'spark': Pal('spark', dark: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff131316), Color(0xff1b1b1f), Color(0xff232328), Color(0xff2c2c32), Color(0xff29292f), Color(0xff3a3a43),
    // fg, fg-2, muted, faint
    Color(0xfff3f3f5), Color(0xffc8c8cf), Color(0xff9a9aa5), Color(0xff62626d),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff1b1b1f), Color(0xff26262b), Color(0xff34343b), Color(0xffd9d9de), Color(0xff9b9ba5),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xffff7a1a), Color(0xffffffff), Color(0xff38220f), Color(0xffffae70), Color(0xffff7a1a), Color(0xffffffff), Color(0xffff7a1a), Color(0xffff7a1a), Color(0xffff7a1a),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]),
  'classic': Pal('classic', dark: true, flat: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff131316), Color(0xff1b1b1f), Color(0xff232328), Color(0xff2c2c32), Color(0xff29292f), Color(0xff36363e),
    // fg, fg-2, muted, faint
    Color(0xfff3f3f5), Color(0xffc8c8cf), Color(0xff8c8c96), Color(0xff62626d),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff18181b), Color(0xff252529), Color(0xff2f2f35), Color(0xffd9d9de), Color(0xff8e8e97),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xffff7a1a), Color(0xffffffff), Color(0xff38220f), Color(0xffffae70), Color(0xffff7a1a), Color(0xffffffff), Color(0xffff7a1a), Color(0xffff7a1a), Color(0xffff7a1a),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff29292f), Color(0xffb4b4bd),
  ]),
  'ink': Pal('ink', dark: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff000000), Color(0xff121212), Color(0xff1b1b1b), Color(0xff262626), Color(0xff222222), Color(0xff363636),
    // fg, fg-2, muted, faint
    Color(0xfff5f5f5), Color(0xffcccccc), Color(0xff9a9a9a), Color(0xff606060),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff121212), Color(0xff1e1e1e), Color(0xff2e2e2e), Color(0xffdcdcdc), Color(0xff999999),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xfff5f5f5), Color(0xff0e0e0e), Color(0xff2a2a2a), Color(0xffe4e4e4), Color(0xffffffff), Color(0xff0e0e0e), Color(0xff0e0e0e), Color(0xff8a8a8a), Color(0xffa0a0a0),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]),
  'sea': Pal('sea', dark: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff0e1319), Color(0xff161c24), Color(0xff1d2530), Color(0xff25303d), Color(0xff232c38), Color(0xff303f52),
    // fg, fg-2, muted, faint
    Color(0xfff1f4f8), Color(0xffbcc9d9), Color(0xff8c9db3), Color(0xff55667b),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff141d2f), Color(0xff1c293f), Color(0xff283852), Color(0xffcfdcee), Color(0xff8ba0c1),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff2f86f6), Color(0xffffffff), Color(0xff192b49), Color(0xff8cc2fe), Color(0xff3d94f9), Color(0xffffffff), Color(0xff2f86f6), Color(0xff2f86f6), Color(0xff3d94f9),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]),
  'fairuz': Pal('fairuz', dark: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff0e1414), Color(0xff141d1d), Color(0xff1b2626), Color(0xff233131), Color(0xff212d2d), Color(0xff2d4141),
    // fg, fg-2, muted, faint
    Color(0xfff0f5f5), Color(0xffbbcccc), Color(0xff8aa2a2), Color(0xff536a6a),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff0f2325), Color(0xff173033), Color(0xff224145), Color(0xffcbe0e1), Color(0xff86a7aa),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff0d9691), Color(0xffffffff), Color(0xff0b2f2f), Color(0xff6fd9d0), Color(0xff40d0c6), Color(0xff06262a), Color(0xff0d9691), Color(0xff0d9691), Color(0xff40d0c6),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]),
  'olive': Pal('olive', dark: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff13130e), Color(0xff1b1c14), Color(0xff23241a), Color(0xff2d2e22), Color(0xff292a1f), Color(0xff3b3d2d),
    // fg, fg-2, muted, faint
    Color(0xfff4f4ef), Color(0xffc9cbbd), Color(0xff9b9e8b), Color(0xff636653),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff1d2114), Color(0xff282d1c), Color(0xff373d28), Color(0xffdadfcd), Color(0xff9fa58b),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff7c922f), Color(0xffffffff), Color(0xff262e13), Color(0xffc0d275), Color(0xffb5cf55), Color(0xff1f2413), Color(0xff7c922f), Color(0xff7c922f), Color(0xffb5cf55),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]),
  'berry': Pal('berry', dark: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff161114), Color(0xff20191d), Color(0xff292025), Color(0xff33282e), Color(0xff2f252b), Color(0xff43353d),
    // fg, fg-2, muted, faint
    Color(0xfff7f2f4), Color(0xffd2c4cb), Color(0xffa9969f), Color(0xff6f5c65),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff291721), Color(0xff36202d), Color(0xff472c3c), Color(0xffeed6e1), Color(0xffba93a7),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xffd8428f), Color(0xffffffff), Color(0xff401c2d), Color(0xfff99dc6), Color(0xffec4d98), Color(0xffffffff), Color(0xffd8428f), Color(0xffd8428f), Color(0xffec4d98),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]),
  'violet': Pal('violet', dark: true, [
    // frame, card, card-2, card-3, line, line-2
    Color(0xff131218), Color(0xff1b1a23), Color(0xff23222e), Color(0xff2d2b3b), Color(0xff292836), Color(0xff3b3950),
    // fg, fg-2, muted, faint
    Color(0xfff4f3f9), Color(0xffc9c7d9), Color(0xff9b98b3), Color(0xff63607b),
    // side, side-2, side-3, side-fg-2, side-muted
    Color(0xff1e1a2f), Color(0xff29233f), Color(0xff393152), Color(0xffdcd9ee), Color(0xffa09ac1),
    // accent, on-accent, accent-soft, accent-ink, side-accent, side-on-accent, fg-accent, glow, side-glow
    Color(0xff8268ee), Color(0xffffffff), Color(0xff2c234d), Color(0xffbfb1ff), Color(0xff917cf4), Color(0xffffffff), Color(0xff8268ee), Color(0xff8268ee), Color(0xff917cf4),
    // late-soft, late-ink, soon-soft, soon-ink, ok-soft, ok-ink
    Color(0xff3a161a), Color(0xffff8c94), Color(0xff38290e), Color(0xffffc266), Color(0xff10301f), Color(0xff6fe0a8),
    // t-blue, t-blue-i, t-pink, t-pink-i, t-green, t-green-i, t-orange, t-orange-i
    Color(0xff1b2640), Color(0xff93b2ff), Color(0xff391a29), Color(0xffff92c2), Color(0xff132d21), Color(0xff72dcab), Color(0xff382313), Color(0xffffad6e),
    // t-violet, t-violet-i, t-teal, t-teal-i, t-yellow, t-yellow-i, t-grey, t-grey-i
    Color(0xff261e44), Color(0xffb9a3ff), Color(0xff112f38), Color(0xff72d6e2), Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]),
};
