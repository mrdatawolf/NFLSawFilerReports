import { mkdirSync } from 'node:fs';
import { buildDatabase } from './build-test-db.mjs';

const users = [
  ['A', 'TA'], ['B', 'TB'], ['C', 'TC'], ['E', 'TE'],
  ['F', 'TF'], ['G', 'TG'], ['X1', 'TX'], ['X2', 'TX'],
];

// Fixed-seed 32-bit linear congruential generator, used only for demo data.
let seed = 20261218;
function randomInt(limit) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed / 2 ** 32 * limit);
}

function clock(minutes) {
  const hour = Math.floor(minutes / 60) % 24;
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

function populateDemo(db) {
  const saw = db.prepare("INSERT INTO Saw(id,sawNumber,dateAdded,dateRemoved) VALUES (?,?,'1/1/2024','')");
  const form = db.prepare('INSERT INTO Form(id,date,userId) VALUES (?,?,?)');
  const comment = db.prepare("INSERT INTO Comment(id,formType,name,description) VALUES (?,'demo',?,?)");
  const reasons = ['Scheduled change', 'Shift change', 'Edge wear', 'Cut quality'];
  reasons.forEach((reason, i) => comment.run('reason-'+i, reason, 'Demo inspection: '+reason));

  const fields = 'formId,sawId,createdAt,timeOn,timeOff,changedEarly,deviation,commentId,extraComment';
  const horizontal = db.prepare(`INSERT INTO SawChangeHorizontal(${fields},benchman,fitter)
    VALUES (?,?,?,?,?,?,?,?,'',?,?)`);
  const vertical = db.prepare(`INSERT INTO SawChangeVertical(${fields}) VALUES (?,?,?,?,?,?,?,?,'')`);
  const grind = db.prepare(`INSERT INTO SideGrinding
    (formId,sawId,createdAt,filer,sideClearanceLeft,sideClearanceRight,kerf) VALUES (?,?,?,?,?,?,?)`);
  const clearance = () => ((15 + randomInt(11)) / 1000).toFixed(3);

  let count = 0;
  for (let i = 1; i <= 16; i++) {
    const number = 'DEMO-' + String(i).padStart(2, '0');
    const sawId = 'saw-' + number;
    saw.run(sawId, number);
    // Vary usage, early-change rates and typical duration across saws.
    for (let day = 0; day < 455; day++) {
      if (randomInt(100) >= 35 + i) continue;
      const d = new Date(Date.UTC(2024, 0, 1 + day));
      const date = `${d.getUTCMonth()+1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
      const [user, initials] = users[randomInt(users.length)];
      const id = 'change-' + ++count;
      form.run(id, date, 'user-'+user);
      const start = (6 + 8 * randomInt(3)) * 60 + randomInt(4) * 15;
      const early = Number(randomInt(100) < 10 + i);
      const duration = 60 + 15 * randomInt(early ? 8 : 21 - i % 5);
      const on = count % 521 === 0 ? 'Invalid Date' : clock(start);
      const deviation = (randomInt(61) / 1000).toFixed(3);
      const reason = 'reason-' + (early * 2 + randomInt(2));
      const values = [id, sawId, date, on, clock(start + duration), early, deviation, reason];
      if (randomInt(4) === 0) vertical.run(...values);
      else horizontal.run(...values, initials, users[randomInt(users.length)][1]);

      if (randomInt(5) === 0) {
        const grindId = 'grind-' + count;
        form.run(grindId, date, 'user-'+user);
        const kerf = ((105 + randomInt(26)) / 1000).toFixed(3);
        grind.run(grindId, sawId, date, initials, clearance(), randomInt(50) ? clearance() : '', kerf);
      }
    }
  }
}

mkdirSync('data', { recursive: true });
buildDatabase('data/fake-db.sqlite3', users, db => db.transaction(populateDemo)(db));
console.log('Run the dashboard with SAW_DB_PATH=data/fake-db.sqlite3 npm run dev');
console.log('The command-line SAW_DB_PATH overrides the value in .env for this process.');
