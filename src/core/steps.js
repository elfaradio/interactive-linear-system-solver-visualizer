// Step records produced by the direct methods. The UI replays these to animate the work.
export function autoRecordMode(n) {
    if (n <= 8)
        return 'full';
    if (n <= 60)
        return 'summary';
    return 'none';
}
/** Copy a matrix (used when saving a step). */
export function copyOf(a) {
    const c = [];
    for (let i = 0; i < a.length; i++)
        c.push(a[i].slice());
    return c;
}
