"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ok = ok;
exports.err = err;
exports.validateUuid = validateUuid;
exports.checkUuid = checkUuid;
/** Helper to create a successful text result */
function ok(data) {
    return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
}
/** Helper to create an error result */
function err(message) {
    return {
        content: [{ type: "text", text: JSON.stringify({ error: message }) }],
        isError: true,
    };
}
/** Validate that a string looks like a CocosCreator UUID (not empty, reasonable format) */
function validateUuid(uuid, label = "uuid") {
    if (!uuid || typeof uuid !== "string") {
        return `${label} is required`;
    }
    if (uuid.trim().length === 0) {
        return `${label} cannot be empty`;
    }
    // CocosCreator UUIDs: either standard format (8-4-4-4-12) or compressed (22 chars with +/=)
    // Be permissive — just reject obviously wrong values
    if (uuid.length < 10) {
        return `${label} "${uuid}" is too short to be a valid UUID`;
    }
    return null; // valid
}
/** Validate UUID and return err() if invalid, null if valid */
function checkUuid(uuid, label = "uuid") {
    const error = validateUuid(uuid, label);
    return error ? err(error) : null;
}
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidG9vbC1iYXNlLmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vc291cmNlL3Rvb2wtYmFzZS50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiOztBQUdBLGdCQUlDO0FBR0Qsa0JBS0M7QUFHRCxvQ0FhQztBQUdELDhCQUdDO0FBbkNELGdEQUFnRDtBQUNoRCxTQUFnQixFQUFFLENBQUMsSUFBUztJQUN4QixPQUFPO1FBQ0gsT0FBTyxFQUFFLENBQUMsRUFBRSxJQUFJLEVBQUUsTUFBTSxFQUFFLElBQUksRUFBRSxJQUFJLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSxJQUFJLEVBQUUsQ0FBQyxDQUFDLEVBQUUsQ0FBQztLQUNuRSxDQUFDO0FBQ04sQ0FBQztBQUVELHVDQUF1QztBQUN2QyxTQUFnQixHQUFHLENBQUMsT0FBZTtJQUMvQixPQUFPO1FBQ0gsT0FBTyxFQUFFLENBQUMsRUFBRSxJQUFJLEVBQUUsTUFBTSxFQUFFLElBQUksRUFBRSxJQUFJLENBQUMsU0FBUyxDQUFDLEVBQUUsS0FBSyxFQUFFLE9BQU8sRUFBRSxDQUFDLEVBQUUsQ0FBQztRQUNyRSxPQUFPLEVBQUUsSUFBSTtLQUNoQixDQUFDO0FBQ04sQ0FBQztBQUVELDJGQUEyRjtBQUMzRixTQUFnQixZQUFZLENBQUMsSUFBWSxFQUFFLFFBQWdCLE1BQU07SUFDN0QsSUFBSSxDQUFDLElBQUksSUFBSSxPQUFPLElBQUksS0FBSyxRQUFRLEVBQUUsQ0FBQztRQUNwQyxPQUFPLEdBQUcsS0FBSyxjQUFjLENBQUM7SUFDbEMsQ0FBQztJQUNELElBQUksSUFBSSxDQUFDLElBQUksRUFBRSxDQUFDLE1BQU0sS0FBSyxDQUFDLEVBQUUsQ0FBQztRQUMzQixPQUFPLEdBQUcsS0FBSyxrQkFBa0IsQ0FBQztJQUN0QyxDQUFDO0lBQ0QsNEZBQTRGO0lBQzVGLHFEQUFxRDtJQUNyRCxJQUFJLElBQUksQ0FBQyxNQUFNLEdBQUcsRUFBRSxFQUFFLENBQUM7UUFDbkIsT0FBTyxHQUFHLEtBQUssS0FBSyxJQUFJLG1DQUFtQyxDQUFDO0lBQ2hFLENBQUM7SUFDRCxPQUFPLElBQUksQ0FBQyxDQUFDLFFBQVE7QUFDekIsQ0FBQztBQUVELCtEQUErRDtBQUMvRCxTQUFnQixTQUFTLENBQUMsSUFBWSxFQUFFLFFBQWdCLE1BQU07SUFDMUQsTUFBTSxLQUFLLEdBQUcsWUFBWSxDQUFDLElBQUksRUFBRSxLQUFLLENBQUMsQ0FBQztJQUN4QyxPQUFPLEtBQUssQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUMsQ0FBQyxJQUFJLENBQUM7QUFDckMsQ0FBQyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IFRvb2xSZXN1bHQgfSBmcm9tIFwiLi90eXBlc1wiO1xuXG4vKiogSGVscGVyIHRvIGNyZWF0ZSBhIHN1Y2Nlc3NmdWwgdGV4dCByZXN1bHQgKi9cbmV4cG9ydCBmdW5jdGlvbiBvayhkYXRhOiBhbnkpOiBUb29sUmVzdWx0IHtcbiAgICByZXR1cm4ge1xuICAgICAgICBjb250ZW50OiBbeyB0eXBlOiBcInRleHRcIiwgdGV4dDogSlNPTi5zdHJpbmdpZnkoZGF0YSwgbnVsbCwgMikgfV0sXG4gICAgfTtcbn1cblxuLyoqIEhlbHBlciB0byBjcmVhdGUgYW4gZXJyb3IgcmVzdWx0ICovXG5leHBvcnQgZnVuY3Rpb24gZXJyKG1lc3NhZ2U6IHN0cmluZyk6IFRvb2xSZXN1bHQge1xuICAgIHJldHVybiB7XG4gICAgICAgIGNvbnRlbnQ6IFt7IHR5cGU6IFwidGV4dFwiLCB0ZXh0OiBKU09OLnN0cmluZ2lmeSh7IGVycm9yOiBtZXNzYWdlIH0pIH1dLFxuICAgICAgICBpc0Vycm9yOiB0cnVlLFxuICAgIH07XG59XG5cbi8qKiBWYWxpZGF0ZSB0aGF0IGEgc3RyaW5nIGxvb2tzIGxpa2UgYSBDb2Nvc0NyZWF0b3IgVVVJRCAobm90IGVtcHR5LCByZWFzb25hYmxlIGZvcm1hdCkgKi9cbmV4cG9ydCBmdW5jdGlvbiB2YWxpZGF0ZVV1aWQodXVpZDogc3RyaW5nLCBsYWJlbDogc3RyaW5nID0gXCJ1dWlkXCIpOiBzdHJpbmcgfCBudWxsIHtcbiAgICBpZiAoIXV1aWQgfHwgdHlwZW9mIHV1aWQgIT09IFwic3RyaW5nXCIpIHtcbiAgICAgICAgcmV0dXJuIGAke2xhYmVsfSBpcyByZXF1aXJlZGA7XG4gICAgfVxuICAgIGlmICh1dWlkLnRyaW0oKS5sZW5ndGggPT09IDApIHtcbiAgICAgICAgcmV0dXJuIGAke2xhYmVsfSBjYW5ub3QgYmUgZW1wdHlgO1xuICAgIH1cbiAgICAvLyBDb2Nvc0NyZWF0b3IgVVVJRHM6IGVpdGhlciBzdGFuZGFyZCBmb3JtYXQgKDgtNC00LTQtMTIpIG9yIGNvbXByZXNzZWQgKDIyIGNoYXJzIHdpdGggKy89KVxuICAgIC8vIEJlIHBlcm1pc3NpdmUg4oCUIGp1c3QgcmVqZWN0IG9idmlvdXNseSB3cm9uZyB2YWx1ZXNcbiAgICBpZiAodXVpZC5sZW5ndGggPCAxMCkge1xuICAgICAgICByZXR1cm4gYCR7bGFiZWx9IFwiJHt1dWlkfVwiIGlzIHRvbyBzaG9ydCB0byBiZSBhIHZhbGlkIFVVSURgO1xuICAgIH1cbiAgICByZXR1cm4gbnVsbDsgLy8gdmFsaWRcbn1cblxuLyoqIFZhbGlkYXRlIFVVSUQgYW5kIHJldHVybiBlcnIoKSBpZiBpbnZhbGlkLCBudWxsIGlmIHZhbGlkICovXG5leHBvcnQgZnVuY3Rpb24gY2hlY2tVdWlkKHV1aWQ6IHN0cmluZywgbGFiZWw6IHN0cmluZyA9IFwidXVpZFwiKTogVG9vbFJlc3VsdCB8IG51bGwge1xuICAgIGNvbnN0IGVycm9yID0gdmFsaWRhdGVVdWlkKHV1aWQsIGxhYmVsKTtcbiAgICByZXR1cm4gZXJyb3IgPyBlcnIoZXJyb3IpIDogbnVsbDtcbn1cbiJdfQ==