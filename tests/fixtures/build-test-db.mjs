import Database from 'better-sqlite3';
import { readFileSync, rmSync } from 'node:fs';

// 11 changes, 9 valid runs (27 hours), 1 malformed and 1 undated.
// A: 5+2+3, B: 4+1, C: 3+2+4+3. Early/known: 1/3, 2/2, 1/3.
// Null staff denotes vertical. Deviations sum to .9456 (one blank, one invalid).
const changes = [
  // saw, date, on, off, benchman, early, deviation
  ['A','1/1/2023','1:00 AM','9:00 AM','TA',1,'.1456'],
  ['A','1/2/2023','11:00 PM','1:00 AM',null,0,'.1'],
  ['A','1/3/2024','2:00 PM','5:00 PM','TX',0,',1'],
  ['B','1/1/2023','2:00 PM','6:00 PM','TB',1,'.1'],
  ['B','1/2/2023','2:00 PM','3:00 PM','',1,'.1'],
  ['C','1/4/2024','2:00 PM','5:00 PM',null,0,'.1'],
  ['C','1/2/2023','2:00 PM','4:00 PM',' ta ',0,'.1'],
  ['C','1/3/2024','2:00 PM','6:00 PM','TQ',1,'.1'],
  ['C','1/5/2024','1/5/24, 2:00:00 PM','1/5/24, 5:00:00 PM',null,null,'.1'],
  ['B','1/6/2024','Invalid Date','5:00 PM','TB',1,'bad'],
  ['C',null,'2:00 PM','5:00 PM','TB',1,''],
];

export function buildDatabase(filename, users, populate) {
  rmSync(filename, { force: true });
  const db = new Database(filename);
  try {
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    // Role is outside the dashboard schema. Only User inserts need this exception.
    db.pragma('foreign_keys = OFF');
    for (const [id, initials] of users) {
      db.prepare("INSERT INTO User(id,fullName,initials,pin,roleId) VALUES (?,?,?,'fake','test-role')")
        .run('user-'+id, 'Test Filer '+id, initials);
    }
    db.pragma('foreign_keys = ON');
    populate(db);
  } finally {
    db.close();
  }
}

export function buildTestDb(filename) {
  buildDatabase(filename, [['A','TA'],['B','TB'],['X1','TX'],['X2','TX']], db => {
    for (const saw of ['A','B','C']) {
      db.prepare("INSERT INTO Saw(id,sawNumber,dateAdded,dateRemoved) VALUES (?,?,'1/1/2022','')")
        .run('saw-'+saw, 'DEMO-'+saw);
    }
    for (const reason of ['Trial','Inspection']) {
      db.prepare("INSERT INTO Comment(id,formType,name,description) VALUES (?,'test',?,?)")
        .run(reason, 'Test '+reason, 'Demo reason for '+reason);
    }
    const form = db.prepare("INSERT INTO Form(id,date,userId) VALUES (?,?,'user-A')");
    changes.forEach(([saw,date,on,off,staff,early,deviation], i) => {
      const id = 'change-'+i;
      form.run(id, date ?? '1/7/2024');
      const vertical = staff === null;
      const table = vertical ? 'SawChangeVertical' : 'SawChangeHorizontal';
      db.prepare(`INSERT INTO ${table}
        (formId,sawId,createdAt,timeOn,timeOff,changedEarly,deviation,commentId,commentName,extraComment
        ${vertical ? '' : ',benchman,fitter'})
        VALUES (?,?,?,?,?,?,?,?,'Legacy test','Demo note'${vertical ? '' : ",?,'TB'"})`)
        .run(id,'saw-'+saw,date,on,off,early,deviation,i === 2 ? null : early ? 'Trial' : 'Inspection',
          ...(vertical ? [] : [staff]));
    });
    // Four records. Two each for A, TA and Jan 1, one at their intersection.
    for (const [i,[saw,date,filer,left,right,kerf]] of [
      ['A','1/1/2023','TA',' .012 ','.021','0.110'],
      ['B','1/1/2023','TB','.014','.023','0.120'],
      ['A','1/2/2023','','','.024',''],
      ['C','1/3/2024',' ta ','.017','','0.130'],
    ].entries()) {
      const id = 'grind-'+i;
      form.run(id,date);
      db.prepare(`INSERT INTO SideGrinding(formId,sawId,createdAt,filer,sideClearanceLeft,sideClearanceRight,kerf)
        VALUES (?,?,?,?,?,?,?)`).run(id,'saw-'+saw,date,filer,left,right,kerf);
    }
  });
}
