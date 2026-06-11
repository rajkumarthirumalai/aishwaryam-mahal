#!/bin/bash
set -e

echo "🚀 Starting local APK build for Aishwaryam Mahal..."

# Install dependencies if missing
npm install

# Generate the android native project (prebuild)
echo "📦 Generating Android project..."
npx expo prebuild -p android --clean

# Build the APK
echo "🔨 Building release APK..."
cd android
./gradlew assembleRelease

# Move the APK to the root directory
cd ..
cp android/app/build/outputs/apk/release/app-release.apk ./AishwaryamMahal.apk

echo "✅ Build complete! You can find your APK at ./AishwaryamMahal.apk"
