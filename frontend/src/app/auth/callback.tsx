import { Redirect } from 'expo-router';

/**
 * Google sign-in returns to `<scheme>://auth/callback?code=…`. AuthContext reads the code straight from
 * the in-app browser's result, so this route only needs to exist and send the user on (the router can
 * also be handed this URL on Android).
 */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
