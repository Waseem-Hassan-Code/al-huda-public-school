// Messages for when the Campusly service (the mobile app's server) cannot be used.
// Shared by the API routes (lib/campusly.ts) and the pages (components/AppServiceError.tsx),
// which recognise them and show a proper "service unavailable" panel.
export const APP_SERVICE_DOWN = "The mobile app service is not responding right now. Please try again in a few minutes.";
export const APP_SERVICE_NOT_SET_UP = "The mobile app service has not been connected to this system yet.";
