"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseMaybeJson = parseMaybeJson;
/**
 * MCP クライアントが JSON オブジェクトを文字列化して送信する問題への共通対策.
 * スキーマに type が未宣言のオブジェクト引数は文字列で届く場合がある.
 */
function parseMaybeJson(value) {
    if (typeof value === "string") {
        try {
            return JSON.parse(value);
        }
        catch ( /* string のまま */_a) { /* string のまま */ }
    }
    return value;
}
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidXRpbHMuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi9zb3VyY2UvdXRpbHMudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6Ijs7QUFJQSx3Q0FLQztBQVREOzs7R0FHRztBQUNILFNBQWdCLGNBQWMsQ0FBVSxLQUFVO0lBQzlDLElBQUksT0FBTyxLQUFLLEtBQUssUUFBUSxFQUFFLENBQUM7UUFDNUIsSUFBSSxDQUFDO1lBQUMsT0FBTyxJQUFJLENBQUMsS0FBSyxDQUFDLEtBQUssQ0FBQyxDQUFDO1FBQUMsQ0FBQztRQUFDLFFBQVEsZ0JBQWdCLElBQWxCLENBQUMsQ0FBQyxnQkFBZ0IsQ0FBQyxDQUFDO0lBQ2hFLENBQUM7SUFDRCxPQUFPLEtBQUssQ0FBQztBQUNqQixDQUFDIiwic291cmNlc0NvbnRlbnQiOlsiLyoqXG4gKiBNQ1Ag44Kv44Op44Kk44Ki44Oz44OI44GMIEpTT04g44Kq44OW44K444Kn44Kv44OI44KS5paH5a2X5YiX5YyW44GX44Gm6YCB5L+h44GZ44KL5ZWP6aGM44G444Gu5YWx6YCa5a++562WLlxuICog44K544Kt44O844Oe44GrIHR5cGUg44GM5pyq5a6j6KiA44Gu44Kq44OW44K444Kn44Kv44OI5byV5pWw44Gv5paH5a2X5YiX44Gn5bGK44GP5aC05ZCI44GM44GC44KLLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VNYXliZUpzb248VCA9IGFueT4odmFsdWU6IGFueSk6IFQge1xuICAgIGlmICh0eXBlb2YgdmFsdWUgPT09IFwic3RyaW5nXCIpIHtcbiAgICAgICAgdHJ5IHsgcmV0dXJuIEpTT04ucGFyc2UodmFsdWUpOyB9IGNhdGNoIHsgLyogc3RyaW5nIOOBruOBvuOBviAqLyB9XG4gICAgfVxuICAgIHJldHVybiB2YWx1ZTtcbn1cbiJdfQ==