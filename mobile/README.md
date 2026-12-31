# Spark Board for Android

The board as a native app, in Flutter. It uses the same API and the same accounts as the web app, in the same look and themes: `src/styles.css` is the reference for sizes and motion, `src/themes.css` for colours (`npm run themes` writes them to `lib/ui/themes.dart`).

- `lib/core/`: the API, the store (one `Store` for the whole app), models, dates, and every text in Arabic and English (`strings.dart`).
- `lib/ui/`: the shared parts: theme and grain, sheets, pickers, files, motion, the bar at the bottom.
- `lib/pages/`: one file per screen.
- `android/`: `MainActivity.kt` is the Android half of `lib/core/native.dart`, `Push.kt` receives notifications.

What was last loaded is kept on the phone, so the app opens at once and can be read without a connection. Changes need one.

## Run and check

Needs Flutter 3.47 and the Android SDK.

```sh
flutter pub get
flutter run                                   # against the live board
flutter run --dart-define=BASE=http://10.0.2.2:8787 --android-project-arg=plainHttp=true   # against `npm run dev:api`, from an emulator

dart analyze lib test tool
flutter test                                  # drives the whole app against a made-up board
```

`tool/shots_test.dart` draws every screen to a picture, without a phone:

```sh
OUT=/tmp/shots LANGS=ar,en THEMES=light,dark LOOKS=spark,classic flutter test tool/shots_test.dart
```

`SIZE=360x640` changes the phone and `ONLY=home,task` picks screens.

## Build an APK

1. Put `spark-board.jks` and `key.properties` in `android/`. They are kept outside this public repo. An APK signed with any other key does not install over the one people have.
2. Raise `version` in `pubspec.yaml`: the number after the `+` must go up each time.
3. Build:

```sh
flutter build apk --release --target-platform android-arm64,android-arm --dart-define=VERSION=1.2.0
```

It lands in `build/app/outputs/flutter-apk/app-release.apk`.

## Notifications

The server sends web push, the same as to a browser. On the phone, [UnifiedPush](https://unifiedpush.org)'s library asks Google's service for an address without a Firebase project, `Push.kt` gives that address to `/api/push/subscribe`, and only the app can open what the server seals for it. A phone without Google's service can use any UnifiedPush app instead; with neither, the setting is hidden.
