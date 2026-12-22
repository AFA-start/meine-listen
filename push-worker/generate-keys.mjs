// Run locally, never commit this output or share private values.
import {generateKeyPairSync,randomBytes} from 'node:crypto';
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const jwk=privateKey.export({format:'jwk'});
const pub=Buffer.concat([Buffer.from([4]),Buffer.from(jwk.x,'base64url'),Buffer.from(jwk.y,'base64url')]).toString('base64url');
console.log('VAPID_PUBLIC_KEY='+pub);
console.log('VAPID_PRIVATE_KEY='+jwk.d);
console.log('ENROLLMENT_CODE='+randomBytes(24).toString('base64url'));
