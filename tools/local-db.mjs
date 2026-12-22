import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

// Thin adapter to run the same SQL as D1 without requiring a cloud account.
export function database(path=':memory:') {
  const sqlite=new DatabaseSync(path);
  sqlite.exec('PRAGMA busy_timeout=5000;');
  sqlite.exec(readFileSync(new URL('../migrations/0001_cases.sql',import.meta.url),'utf8'));
  return {
    close:()=>sqlite.close(),
    prepare(sql) {
      const stmt=sqlite.prepare(sql);
      return {
        bind(...args) {
          const params=sql.includes('?1') ? [Object.fromEntries(args.map((arg,i)=>['?'+(i+1),arg]))] : args;
          return {
            first:()=>stmt.get(...params)??null,
            all:()=>({results:stmt.all(...params)}),
            run:()=>({meta:stmt.run(...params)})
          };
        }
      };
    }
  };
}
