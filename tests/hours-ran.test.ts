import { expect, test } from 'vitest';
import { aggregate, deriveRun, parseTime, readFilters, UNKNOWN_BENCHMAN, type ChangeInput } from '../src/lib/reports/hours-ran';
const row: ChangeInput = { sawId: 'a', timeOn: '06/22/22, 07:55 AM', timeOff: '06/22/22, 12:55 PM', createdAt: '06/22/2022', benchman: ' ab ' };
test.each(['5:00 AM','4:01 PM','06/22/22, 07:55 AM','06/22/22, 04:17 PM','02/09/23, 03:08\u202fPM','09/05/23,  9:50 PM','02/04/2022','11/21/2022, 10:20:58 AM','11/21/2022, 3:34:14 PM','12/1/2022, 1:23:52 AM','12/1/2022, 10:16:37 PM','1/11/2023, 2:45:00 PM','1/27/2023, 11:29:00 PM','2/9/2023, 12:14:25 AM','2/9/2023, 3:08:20\u202fPM'])('parses observed format %s',value=>expect(parseTime(value)).not.toBeNull());
test.each(['Invalid Date','','02/30/2023','13/01/2023','02/29/2023','00:30 AM','13:00 PM','5:60 AM','02/19/202',null])('rejects invalid value %s',value=>expect(parseTime(value)).toBeNull());
test('derives hours, zero runs, midnight and clock-only overnight without timezone dependence',()=>{
 expect(deriveRun(row)).toMatchObject({ hours: 5, day: '2022-06-22', benchman: 'name:AB' });
 expect(deriveRun({...row,timeOn:'11:00 PM',timeOff:'1:30 AM',benchman:null})).toMatchObject({hours:2.5,benchman:UNKNOWN_BENCHMAN});
 expect(deriveRun({...row,timeOn:'12:00 AM',timeOff:'12:00 PM'})?.hours).toBe(5);
 expect(deriveRun({...row,timeOff:row.timeOn})?.hours).toBe(0);
 expect(deriveRun({...row,timeOff:'06/23/22, 07:55 AM'})?.hours).toBe(5);
 expect(deriveRun({...row,timeOff:'06/21/22, 07:55 AM'})).toBeNull();
 expect(deriveRun({...row,timeOff:'5:00 PM'})).toBeNull();
 expect(deriveRun({...row,createdAt:'Invalid Date'})).toBeNull();
});
test('aggregates both metrics, excludes bad records, and combines inclusive createdAt/saw/benchman filters',()=>{
 const rows=[row,{...row,timeOff:row.timeOn},{...row,sawId:'b',benchman:null},{...row,timeOn:'Invalid Date'},{...row,createdAt:null},{...row,createdAt:'06/23/2022'}];
 const filters={saw:'a',benchman:'name:AB',startDate:'2022-06-22',endDate:'2022-06-22'};
 const result=aggregate(rows,filters);
 expect(result.summaries).toEqual([{sawId:'a',times:2,hours:5,longest:5}]);
 expect(result.trends[0]).toMatchObject({hours:5,average:2.5,minutes:300});
 expect(result.excluded).toBe(1);expect(result.undated).toBe(1);
 expect(aggregate(rows,{...filters,benchman:UNKNOWN_BENCHMAN}).trends).toEqual([]);
 expect(aggregate(rows,{...filters,saw:'b',benchman:UNKNOWN_BENCHMAN}).summaries[0].times).toBe(1);
});
test('validates URL dates and reversed ranges',()=>{
 expect(readFilters({startDate:'2023-02-30'}).error).toBeTruthy();
 expect(readFilters({startDate:'2023-03-02',endDate:'2023-03-01'}).error).toBeTruthy();
 expect(readFilters({startDate:'2024-02-29'}).error).toBeUndefined();
});

test('caps elapsed runs at five hours before totals, averages and maxima without excluding runs',()=>{
 const longRun={...row,timeOff:'07/05/22, 08:11 AM'};
 expect(deriveRun(longRun)?.hours).toBe(5);
 expect(deriveRun({...row,timeOff:'06/22/22, 12:54 PM'})?.hours).toBe(299/60);
 expect(deriveRun({...row,timeOff:'06/22/22, 12:55 PM'})?.hours).toBe(5);
 expect(deriveRun({...row,timeOff:'06/22/22, 12:56 PM'})?.hours).toBe(5);
 expect(deriveRun({...row,timeOn:'5:00 PM',timeOff:'4:00 AM'})?.hours).toBe(5);
 const result=aggregate([row,longRun],{saw:'',benchman:'',startDate:'',endDate:''});
 expect(result.summaries).toEqual([{sawId:'a',times:2,hours:10,longest:5}]);
 expect(result.trends[0]).toMatchObject({times:2,hours:10,average:5,minutes:600});
 expect(result.excluded).toBe(0);expect(result.undated).toBe(0);
});
