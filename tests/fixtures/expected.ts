// Hand-calculated from the literal changes, independent of report logic.
const a = { sawId:'saw-A', times:3, hours:10, longest:5, early:1, known:3 };
const b = { sawId:'saw-B', times:2, hours:5, longest:4, early:2, known:2 };
const c = { sawId:'saw-C', times:4, hours:12, longest:4, early:1, known:3 };
const first = { ...a, times:1, hours:5, known:1 };
const day = { startDate:'2023-01-01', endDate:'2023-01-01' };
export const reportCases = [
  [{}, [a,b,c]],
  [{ saw:a.sawId }, [a]],
  [{ benchman:'name:TA' }, [first, { ...c, times:1, hours:2, longest:2, early:0, known:1 }]],
  [day, [first, { ...b, times:1, hours:4, early:1, known:1 }]],
  [{ ...day, saw:a.sawId, benchman:'name:TA' }, [first]],
] as const;
