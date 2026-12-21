pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "AuraDrive"

// :core  — pure Kotlin (no Android): voice-command parsing, place search, routing, navigation.
//          Builds and tests on any JVM, so the logic can be developed without a device.
// :app   — Android app: UI, map, microphone, speech output, GPS.
include(":core")
include(":app")
