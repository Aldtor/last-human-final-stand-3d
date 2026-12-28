plugins {
    id("com.android.application")
}

android {
    namespace = "com.lasthuman.finalstand"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.lasthuman.finalstand"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
        debug {
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    androidResources {
        noCompress += listOf("glb", "gltf", "bin")
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
