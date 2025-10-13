export default function getAppUrl() {
  if (!process.env.NEXT_PUBLIC_APP_URL) {
    throw new Error(
      "App URL not defined. Please set NEXT_PUBLIC_APP_URL in your environment."
    );
  }
  return process.env.NEXT_PUBLIC_APP_URL;
}
