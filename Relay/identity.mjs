// 32 symbols with ambiguous characters omitted. A room invitation is never
// interchangeable with a session credential, even during a reconnect.
export const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const codePattern=/^[A-HJ-NP-Z2-9]{7}$/;
function randomBytes(n){return crypto.getRandomValues(new Uint8Array(n));}
export function code(){return Array.from(randomBytes(7),v=>alphabet[v&31]).join('');}
export function token(){return Array.from(randomBytes(24),v=>v.toString(16).padStart(2,'0')).join('');}
export function seed(){return crypto.getRandomValues(new Uint32Array(1))[0];}
