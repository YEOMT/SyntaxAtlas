// Combine the real Hall policy with one audited path in memory, for emulator tests only.
// firebase.json never points at this fixture. Other games need independent review.
import {readFileSync} from 'node:fs';

export function emulatorRules(withSoccer) {
 const hall = readFileSync(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
 if (!withSoccer) return hall;
 const fallback = '  match /{document=**} { allow read, write: if false; }';
 if (hall.split(fallback).length !== 2) throw Error('Check the Hall rules fallback before composing the fixture.');
 const soccer = readFileSync(new URL('./fixtures/dssoccer-v1.rules', import.meta.url), 'utf8');
 return hall.replace(fallback, () => soccer + fallback);
}
