plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val ambienteAssinatura = listOf(
    "MOVSEG_ANDROID_STORE_FILE",
    "MOVSEG_ANDROID_STORE_PASSWORD",
    "MOVSEG_ANDROID_KEY_ALIAS",
    "MOVSEG_ANDROID_KEY_PASSWORD",
).associateWith { providers.environmentVariable(it).orNull }
val assinaturaConfigurada = ambienteAssinatura.values.all { !it.isNullOrBlank() }

android {
    namespace = "br.com.movseg.movseg_mobile"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "br.com.movseg.movseg_mobile"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = maxOf(36, flutter.targetSdkVersion)
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (assinaturaConfigurada) {
            create("upload") {
                storeFile = file(ambienteAssinatura.getValue("MOVSEG_ANDROID_STORE_FILE")!!)
                storePassword = ambienteAssinatura.getValue("MOVSEG_ANDROID_STORE_PASSWORD")
                keyAlias = ambienteAssinatura.getValue("MOVSEG_ANDROID_KEY_ALIAS")
                keyPassword = ambienteAssinatura.getValue("MOVSEG_ANDROID_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            if (assinaturaConfigurada) signingConfig = signingConfigs.getByName("upload")
        }
    }
}

tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    doFirst {
        check(assinaturaConfigurada) {
            "Configure a chave de upload pelas variáveis MOVSEG_ANDROID_* antes de gerar o release."
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
