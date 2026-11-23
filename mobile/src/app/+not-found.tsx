import { Redirect } from 'expo-router';

// Any unknown link (old share links, typos) just opens the app.
export default function NotFound() {
  return <Redirect href="/" />;
}
