import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// The signing key stays out of the repository: android/key.properties says where it is (see mobile/README.md).
val key = Properties().apply { rootProject.file("key.properties").takeIf { it.exists() }?.inputStream()?.use(::load) }

android {
    namespace = "com.thesparklight.board"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "com.thesparklight.board"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        // Only a test build may talk to a board on the same computer: flutter build … --android-project-arg=plainHttp=true
        manifestPlaceholders["plainHttp"] = findProperty("plainHttp") ?: "false"
    }

    signingConfigs {
        if (!key.isEmpty) {
            create("release") {
                storeFile = rootProject.file(key.getProperty("storeFile"))
                storePassword = key.getProperty("storePassword")
                keyAlias = key.getProperty("keyAlias")
                keyPassword = key.getProperty("keyPassword")
            }
        }
    }

    // The app is handed out as one file, so a small download counts for more than the room it takes afterwards.
    packaging { jniLibs { useLegacyPackaging = true } }

    buildTypes {
        release {
            // Without the key, a build still runs, but can't be installed over a real one.
            signingConfig = signingConfigs.getByName(if (key.isEmpty) "debug" else "release")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

dependencies {
    implementation("androidx.core:core:1.13.1")
    // Web push without a Firebase project: the connector unseals messages, the distributor gets them from Google's service.
    implementation("org.unifiedpush.android:connector:3.3.6")
    implementation("org.unifiedpush.android:embedded-fcm-distributor:3.1.0")
}

flutter {
    source = "../.."
}
