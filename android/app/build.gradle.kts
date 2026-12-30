plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "info.nexttrainhome.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "info.nexttrainhome.app"
        // 28 = Android 9, which is what Fire OS 7 is built on. LineageOS 18.1 is 30.
        minSdk = 28
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"

        // The site the app shows. The app holds no API keys: the site's own
        // /api routes talk to WMATA from the server.
        buildConfigField("String", "SITE_URL", "\"https://nexttrainhome.info/\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}
