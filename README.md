# Vibe Space

## Firebase setup

1. Copy `.env.example` to `.env.local`. Verify the values match the web app configuration in **Firebase Console → Project settings → General → Your apps**.
2. In Firebase Console, enable **Authentication → Google** and add the app's local and production hostnames to Authorized domains.
3. Deploy the Firestore rules in `firestore.rules` to the project selected by `VITE_FIREBASE_PROJECT_ID`:

   ```sh
   firebase deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
   ```

   This replaces the project's current Firestore rules. Review and merge the rules first if the project already uses other collections or policies.
4. Install dependencies and start the app:

   ```sh
   npm install
   npm run dev
   ```

The app signs users in with Google. The Trade Desk is available only when the verified Firebase account email matches `akatwijukaronald6@gmail.com`. Trade items are stored in Firestore and seeded with the starter catalog when the owner first signs in and the collection is empty.

The `VITE_` variables are included in the client bundle and are not secrets. Restrict the Firebase API key to the required Google APIs and authorized websites in Google Cloud.

The current chat and call data model does not associate room IDs with authenticated participants. The included rules therefore allow any signed-in user to access chat and call documents. Add participant-bound room membership before using those collections for private conversations.
