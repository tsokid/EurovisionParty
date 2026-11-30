// The two messages the admin's load boundary shows. They live apart from the
// admin strings (i18n.ts, ~90 KB) because the boundary sits in the public
// bundle, around the lazy admin chunk: importing i18n.ts there shipped every
// admin string to every visitor (speed, 30 Nov).
export const ADMIN_LOAD_ERROR = 'Η διαχείριση δεν φορτώθηκε. Ίσως το site μόλις ενημερώθηκε.';
export const ADMIN_RUNTIME_ERROR = 'Κάτι πήγε στραβά στη διαχείριση';
