import { readFileSync } from 'node:fs';
import { buildDb } from '../../src/lib/data';
export const json = <T>(n: string) => JSON.parse(readFileSync(`public/data/${n}.json`, 'utf8')) as T;
export const db = buildDb(json('core'));
