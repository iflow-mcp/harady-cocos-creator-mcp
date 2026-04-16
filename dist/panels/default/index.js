"use strict";
const { createApp } = require("vue");
const panelDataMap = new WeakMap();
module.exports = Editor.Panel.define({
    template: `
<div id="app">
    <h2>Cocos Creator MCP</h2>
    <div class="status">
        <span>Status: <strong :class="running ? 'on' : 'off'">{{ running ? 'Running' : 'Stopped' }}</strong></span>
    </div>
    <div class="port-row">
        <label>Port:</label>
        <input type="number" v-model.number="editPort" :disabled="running" min="1024" max="65535" />
        <ui-button v-if="!running && editPort !== port" @confirm="applyPort" class="small-btn">Apply</ui-button>
    </div>
    <div class="actions">
        <ui-button v-if="!running" @confirm="start">Start Server</ui-button>
        <ui-button v-if="running" @confirm="stop">Stop Server</ui-button>
    </div>
    <div v-if="running" class="info">
        <p>Endpoint: <code>http://127.0.0.1:{{ port }}/mcp</code></p>
        <p>Tools: <strong>{{ toolCount }}</strong></p>
    </div>
    <div v-if="error" class="error">{{ error }}</div>
</div>
    `,
    style: `
#app { padding: 12px; font-family: sans-serif; color: #ccc; }
h2 { margin: 0 0 8px 0; font-size: 16px; }
.status { margin: 8px 0; }
.on { color: #4f4; }
.off { color: #f66; }
.port-row { margin: 8px 0; display: flex; align-items: center; gap: 8px; }
.port-row label { font-size: 12px; }
.port-row input { width: 80px; padding: 3px 6px; background: #222; color: #ccc; border: 1px solid #444; border-radius: 3px; font-size: 12px; }
.port-row input:disabled { opacity: 0.5; }
.actions { margin: 8px 0; }
.info { margin: 8px 0; padding: 8px; background: var(--color-normal-fill-emphasis); border-radius: 4px; }
.info p { margin: 4px 0; font-size: 12px; }
.info code { background: #333; padding: 2px 6px; border-radius: 3px; font-size: 11px; }
.error { margin: 8px 0; color: #f66; font-size: 12px; }
    `,
    $: { app: "#app" },
    ready() {
        if (!this.$.app)
            return;
        const app = createApp({
            data() {
                return {
                    running: false,
                    port: 3000,
                    editPort: 3000,
                    toolCount: 0,
                    error: "",
                };
            },
            methods: {
                async start() {
                    try {
                        this.error = "";
                        const result = await Editor.Message.request("cocos-creator-mcp", "start-server");
                        this.running = result.running;
                        this.port = result.port;
                        this.editPort = result.port;
                        await this.refresh();
                    }
                    catch (e) {
                        this.error = e.message || String(e);
                    }
                },
                async stop() {
                    try {
                        await Editor.Message.request("cocos-creator-mcp", "stop-server");
                        this.running = false;
                        this.toolCount = 0;
                    }
                    catch (e) {
                        this.error = e.message || String(e);
                    }
                },
                async applyPort() {
                    try {
                        this.error = "";
                        const result = await Editor.Message.request("cocos-creator-mcp", "update-port", this.editPort);
                        this.port = result.port;
                        this.running = result.running;
                        if (this.running)
                            await this.refresh();
                    }
                    catch (e) {
                        this.error = e.message || String(e);
                    }
                },
                async refresh() {
                    try {
                        const status = await Editor.Message.request("cocos-creator-mcp", "get-server-status");
                        this.running = status.running;
                        this.port = status.port;
                        this.editPort = status.port;
                        this.toolCount = status.toolCount;
                    }
                    catch (e) {
                        console.warn("[cocos-creator-mcp] refresh failed:", e);
                    }
                },
            },
            async mounted() {
                try {
                    await this.refresh();
                }
                catch (e) {
                    console.warn("[cocos-creator-mcp] mounted refresh failed:", e);
                }
            },
        });
        app.mount(this.$.app);
        panelDataMap.set(this, app);
    },
    close() {
        const app = panelDataMap.get(this);
        if (app)
            app.unmount();
    },
});
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi9zb3VyY2UvcGFuZWxzL2RlZmF1bHQvaW5kZXgudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IjtBQUFBLE1BQU0sRUFBRSxTQUFTLEVBQUUsR0FBRyxPQUFPLENBQUMsS0FBSyxDQUFDLENBQUM7QUFFckMsTUFBTSxZQUFZLEdBQUcsSUFBSSxPQUFPLEVBQVksQ0FBQztBQUU3QyxNQUFNLENBQUMsT0FBTyxHQUFHLE1BQU0sQ0FBQyxLQUFLLENBQUMsTUFBTSxDQUFDO0lBQ2pDLFFBQVEsRUFBRTs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0tBcUJUO0lBQ0QsS0FBSyxFQUFFOzs7Ozs7Ozs7Ozs7Ozs7S0FlTjtJQUNELENBQUMsRUFBRSxFQUFFLEdBQUcsRUFBRSxNQUFNLEVBQUU7SUFDbEIsS0FBSztRQUNELElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLEdBQUc7WUFBRSxPQUFPO1FBQ3hCLE1BQU0sR0FBRyxHQUFHLFNBQVMsQ0FBQztZQUNsQixJQUFJO2dCQUNBLE9BQU87b0JBQ0gsT0FBTyxFQUFFLEtBQUs7b0JBQ2QsSUFBSSxFQUFFLElBQUk7b0JBQ1YsUUFBUSxFQUFFLElBQUk7b0JBQ2QsU0FBUyxFQUFFLENBQUM7b0JBQ1osS0FBSyxFQUFFLEVBQUU7aUJBQ1osQ0FBQztZQUNOLENBQUM7WUFDRCxPQUFPLEVBQUU7Z0JBQ0wsS0FBSyxDQUFDLEtBQUs7b0JBQ1AsSUFBSSxDQUFDO3dCQUNELElBQUksQ0FBQyxLQUFLLEdBQUcsRUFBRSxDQUFDO3dCQUNoQixNQUFNLE1BQU0sR0FBRyxNQUFNLE1BQU0sQ0FBQyxPQUFPLENBQUMsT0FBTyxDQUFDLG1CQUFtQixFQUFFLGNBQWMsQ0FBQyxDQUFDO3dCQUNqRixJQUFJLENBQUMsT0FBTyxHQUFHLE1BQU0sQ0FBQyxPQUFPLENBQUM7d0JBQzlCLElBQUksQ0FBQyxJQUFJLEdBQUcsTUFBTSxDQUFDLElBQUksQ0FBQzt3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QUMsQ0FBQztRQUNuQyxJQUFJLEdBQUc7WUFBRSxHQUFHLENBQUMsT0FBTyxFQUFFLENBQUM7SUFDM0IsQ0FBQztDQUNKLENBQUMsQ0FBQyIsInNvdXJjZXNDb250ZW50IjpbImNvbnN0IHsgY3JlYXRlQXBwIH0gPSByZXF1aXJlKFwidnVlXCIpO1xuXG5jb25zdCBwYW5lbERhdGFNYXAgPSBuZXcgV2Vha01hcDxhbnksIGFueT4oKTtcblxubW9kdWxlLmV4cG9ydHMgPSBFZGl0b3IuUGFuZWwuZGVmaW5lKHtcbiAgICB0ZW1wbGF0ZTogYFxuPGRpdiBpZD1cImFwcFwiPlxuICAgIDxoMj5Db2NvcyBDcmVhdG9yIE1DUDwvaDI+XG4gICAgPGRpdiBjbGFzcz1cInN0YXR1c1wiPlxuICAgICAgICA8c3Bhbj5TdGF0dXM6IDxzdHJvbmcgOmNsYXNzPVwicnVubmluZyA/ICdvbicgOiAnb2ZmJ1wiPnt7IHJ1bm5pbmcgPyAnUnVubmluZycgOiAnU3RvcHBlZCcgfX08L3N0cm9uZz48L3NwYW4+XG4gICAgPC9kaXY+XG4gICAgPGRpdiBjbGFzcz1cInBvcnQtcm93XCI+XG4gICAgICAgIDxsYWJlbD5Qb3J0OjwvbGFiZWw+XG4gICAgICAgIDxpbnB1dCB0eXBlPVwibnVtYmVyXCIgdi1tb2RlbC5udW1iZXI9XCJlZGl0UG9ydFwiIDpkaXNhYmxlZD1cInJ1bm5pbmdcIiBtaW49XCIxMDI0XCIgbWF4PVwiNjU1MzVcIiAvPlxuICAgICAgICA8dWktYnV0dG9uIHYtaWY9XCIhcnVubmluZyAmJiBlZGl0UG9ydCAhPT0gcG9ydFwiIEBjb25maXJtPVwiYXBwbHlQb3J0XCIgY2xhc3M9XCJzbWFsbC1idG5cIj5BcHBseTwvdWktYnV0dG9uPlxuICAgIDwvZGl2PlxuICAgIDxkaXYgY2xhc3M9XCJhY3Rpb25zXCI+XG4gICAgICAgIDx1aS1idXR0b24gdi1pZj1cIiFydW5uaW5nXCIgQGNvbmZpcm09XCJzdGFydFwiPlN0YXJ0IFNlcnZlcjwvdWktYnV0dG9uPlxuICAgICAgICA8dWktYnV0dG9uIHYtaWY9XCJydW5uaW5nXCIgQGNvbmZpcm09XCJzdG9wXCI+U3RvcCBTZXJ2ZXI8L3VpLWJ1dHRvbj5cbiAgICA8L2Rpdj5cbiAgICA8ZGl2IHYtaWY9XCJydW5uaW5nXCIgY2xhc3M9XCJpbmZvXCI+XG4gICAgICAgIDxwPkVuZHBvaW50OiA8Y29kZT5odHRwOi8vMTI3LjAuMC4xOnt7IHBvcnQgfX0vbWNwPC9jb2RlPjwvcD5cbiAgICAgICAgPHA+VG9vbHM6IDxzdHJvbmc+e3sgdG9vbENvdW50IH19PC9zdHJvbmc+PC9wPlxuICAgIDwvZGl2PlxuICAgIDxkaXYgdi1pZj1cImVycm9yXCIgY2xhc3M9XCJlcnJvclwiPnt7IGVycm9yIH19PC9kaXY+XG48L2Rpdj5cbiAgICBgLFxuICAgIHN0eWxlOiBgXG4jYXBwIHsgcGFkZGluZzogMTJweDsgZm9udC1mYW1pbHk6IHNhbnMtc2VyaWY7IGNvbG9yOiAjY2NjOyB9XG5oMiB7IG1hcmdpbjogMCAwIDhweCAwOyBmb250LXNpemU6IDE2cHg7IH1cbi5zdGF0dXMgeyBtYXJnaW46IDhweCAwOyB9XG4ub24geyBjb2xvcjogIzRmNDsgfVxuLm9mZiB7IGNvbG9yOiAjZjY2OyB9XG4ucG9ydC1yb3cgeyBtYXJnaW46IDhweCAwOyBkaXNwbGF5OiBmbGV4OyBhbGlnbi1pdGVtczogY2VudGVyOyBnYXA6IDhweDsgfVxuLnBvcnQtcm93IGxhYmVsIHsgZm9udC1zaXplOiAxMnB4OyB9XG4ucG9ydC1yb3cgaW5wdXQgeyB3aWR0aDogODBweDsgcGFkZGluZzogM3B4IDZweDsgYmFja2dyb3VuZDogIzIyMjsgY29sb3I6ICNjY2M7IGJvcmRlcjogMXB4IHNvbGlkICM0NDQ7IGJvcmRlci1yYWRpdXM6IDNweDsgZm9udC1zaXplOiAxMnB4OyB9XG4ucG9ydC1yb3cgaW5wdXQ6ZGlzYWJsZWQgeyBvcGFjaXR5OiAwLjU7IH1cbi5hY3Rpb25zIHsgbWFyZ2luOiA4cHggMDsgfVxuLmluZm8geyBtYXJnaW46IDhweCAwOyBwYWRkaW5nOiA4cHg7IGJhY2tncm91bmQ6IHZhcigtLWNvbG9yLW5vcm1hbC1maWxsLWVtcGhhc2lzKTsgYm9yZGVyLXJhZGl1czogNHB4OyB9XG4uaW5mbyBwIHsgbWFyZ2luOiA0cHggMDsgZm9udC1zaXplOiAxMnB4OyB9XG4uaW5mbyBjb2RlIHsgYmFja2dyb3VuZDogIzMzMzsgcGFkZGluZzogMnB4IDZweDsgYm9yZGVyLXJhZGl1czogM3B4OyBmb250LXNpemU6IDExcHg7IH1cbi5lcnJvciB7IG1hcmdpbjogOHB4IDA7IGNvbG9yOiAjZjY2OyBmb250LXNpemU6IDEycHg7IH1cbiAgICBgLFxuICAgICQ6IHsgYXBwOiBcIiNhcHBcIiB9LFxuICAgIHJlYWR5KCkge1xuICAgICAgICBpZiAoIXRoaXMuJC5hcHApIHJldHVybjtcbiAgICAgICAgY29uc3QgYXBwID0gY3JlYXRlQXBwKHtcbiAgICAgICAgICAgIGRhdGEoKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgICAgICAgICAgcnVubmluZzogZmFsc2UsXG4gICAgICAgICAgICAgICAgICAgIHBvcnQ6IDMwMDAsXG4gICAgICAgICAgICAgICAgICAgIGVkaXRQb3J0OiAzMDAwLFxuICAgICAgICAgICAgICAgICAgICB0b29sQ291bnQ6IDAsXG4gICAgICAgICAgICAgICAgICAgIGVycm9yOiBcIlwiLFxuICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgbWV0aG9kczoge1xuICAgICAgICAgICAgICAgIGFzeW5jIHN0YXJ0KHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5lcnJvciA9IFwiXCI7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwiY29jb3MtY3JlYXRvci1tY3BcIiwgXCJzdGFydC1zZXJ2ZXJcIik7XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnJ1bm5pbmcgPSByZXN1bHQucnVubmluZztcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMucG9ydCA9IHJlc3VsdC5wb3J0O1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5lZGl0UG9ydCA9IHJlc3VsdC5wb3J0O1xuICAgICAgICAgICAgICAgICAgICAgICAgYXdhaXQgdGhpcy5yZWZyZXNoKCk7XG4gICAgICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5lcnJvciA9IGUubWVzc2FnZSB8fCBTdHJpbmcoZSk7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIGFzeW5jIHN0b3AodGhpczogYW55KSB7XG4gICAgICAgICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwiY29jb3MtY3JlYXRvci1tY3BcIiwgXCJzdG9wLXNlcnZlclwiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMucnVubmluZyA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy50b29sQ291bnQgPSAwO1xuICAgICAgICAgICAgICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMuZXJyb3IgPSBlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBhc3luYyBhcHBseVBvcnQodGhpczogYW55KSB7XG4gICAgICAgICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmVycm9yID0gXCJcIjtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IEVkaXRvci5NZXNzYWdlLnJlcXVlc3QoXCJjb2Nvcy1jcmVhdG9yLW1jcFwiLCBcInVwZGF0ZS1wb3J0XCIsIHRoaXMuZWRpdFBvcnQpO1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5wb3J0ID0gcmVzdWx0LnBvcnQ7XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnJ1bm5pbmcgPSByZXN1bHQucnVubmluZztcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmICh0aGlzLnJ1bm5pbmcpIGF3YWl0IHRoaXMucmVmcmVzaCgpO1xuICAgICAgICAgICAgICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMuZXJyb3IgPSBlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBhc3luYyByZWZyZXNoKHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3Qgc3RhdHVzID0gYXdhaXQgRWRpdG9yLk1lc3NhZ2UucmVxdWVzdChcImNvY29zLWNyZWF0b3ItbWNwXCIsIFwiZ2V0LXNlcnZlci1zdGF0dXNcIik7XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnJ1bm5pbmcgPSBzdGF0dXMucnVubmluZztcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMucG9ydCA9IHN0YXR1cy5wb3J0O1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5lZGl0UG9ydCA9IHN0YXR1cy5wb3J0O1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy50b29sQ291bnQgPSBzdGF0dXMudG9vbENvdW50O1xuICAgICAgICAgICAgICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnNvbGUud2FybihcIltjb2Nvcy1jcmVhdG9yLW1jcF0gcmVmcmVzaCBmYWlsZWQ6XCIsIGUpO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBhc3luYyBtb3VudGVkKHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgICAgIGF3YWl0IHRoaXMucmVmcmVzaCgpO1xuICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc29sZS53YXJuKFwiW2NvY29zLWNyZWF0b3ItbWNwXSBtb3VudGVkIHJlZnJlc2ggZmFpbGVkOlwiLCBlKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9LFxuICAgICAgICB9KTtcbiAgICAgICAgYXBwLm1vdW50KHRoaXMuJC5hcHApO1xuICAgICAgICBwYW5lbERhdGFNYXAuc2V0KHRoaXMsIGFwcCk7XG4gICAgfSxcbiAgICBjbG9zZSgpIHtcbiAgICAgICAgY29uc3QgYXBwID0gcGFuZWxEYXRhTWFwLmdldCh0aGlzKTtcbiAgICAgICAgaWYgKGFwcCkgYXBwLnVubW91bnQoKTtcbiAgICB9LFxufSk7XG4iXX0=