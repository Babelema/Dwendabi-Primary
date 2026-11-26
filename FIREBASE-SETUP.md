# Firebase setup (about 10 minutes)

1. Go to https://console.firebase.google.com and click **Add project**.
2. **Build > Firestore Database > Create database** (production mode, choose a region close to Ghana such as `europe-west1`).
3. **Build > Authentication > Get started > Sign-in method > Email/Password > Enable.**
4. **Authentication > Users > Add user**: create the administrator (email + password).
5. **Project settings (gear) > Your apps > Web (</>)**: register the app and copy the `firebaseConfig` values into `js/firebase-config.js`.
6. **Firestore Database > Rules**: paste the rules below, put your admin email(s) in the list, and **Publish**.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null
        && request.auth.token.email in ['admin@yourschool.com'];
    }
  }
}
```

The email list matters: it stops anyone else who finds your public project keys from creating an account and reading student data.

7. Authentication > Settings > Authorized domains: add the domain where you host the app (not needed for the Android app wrapper if it uses a hosted https link already listed).

Offline: after the first sign-in and first data load, the app can keep working offline; changes upload when the phone reconnects.
The first time the dashboard opens, a card offers to upload any data saved by the old version in that browser.
