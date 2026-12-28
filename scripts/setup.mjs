import {randomBytes} from 'node:crypto'
import {writeFileSync,existsSync} from 'node:fs'
if(!existsSync('.env'))writeFileSync('.env',['DB_PASS','ROOT_PASS'].map(k=>k+'='+randomBytes(24).toString('hex')).join('\n')+'\n',{flag:'wx',mode:0o600})
