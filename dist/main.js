"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.methods = void 0;
exports.load = load;
exports.unload = unload;
const mcp_server_1 = require("./mcp-server");
const scene_tools_1 = require("./tools/scene-tools");
const node_tools_1 = require("./tools/node-tools");
const component_tools_1 = require("./tools/component-tools");
const prefab_tools_1 = require("./tools/prefab-tools");
const project_tools_1 = require("./tools/project-tools");
const debug_tools_1 = require("./tools/debug-tools");
const scene_advanced_tools_1 = require("./tools/scene-advanced-tools");
const scene_view_tools_1 = require("./tools/scene-view-tools");
const asset_tools_1 = require("./tools/asset-tools");
const preferences_tools_1 = require("./tools/preferences-tools");
const server_tools_1 = require("./tools/server-tools");
const builder_tools_1 = require("./tools/builder-tools");
const reference_image_tools_1 = require("./tools/reference-image-tools");
const types_1 = require("./types");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
let server = null;
function getSettingsPath() {
    return path_1.default.join(Editor.Project.path, "settings", "cocos-creator-mcp.json");
}
function loadConfig() {
    try {
        const p = getSettingsPath();
        if (fs_1.default.existsSync(p)) {
            const data = JSON.parse(fs_1.default.readFileSync(p, "utf-8"));
            return Object.assign(Object.assign({}, types_1.DEFAULT_CONFIG), data);
        }
    }
    catch (e) {
        console.warn("[cocos-creator-mcp] Failed to load settings, using defaults");
    }
    return Object.assign({}, types_1.DEFAULT_CONFIG);
}
function saveConfig(config) {
    try {
        const p = getSettingsPath();
        const dir = path_1.default.dirname(p);
        if (!fs_1.default.existsSync(dir))
            fs_1.default.mkdirSync(dir, { recursive: true });
        fs_1.default.writeFileSync(p, JSON.stringify(config, null, 2), "utf-8");
    }
    catch (e) {
        console.error("[cocos-creator-mcp] Failed to save settings:", e);
    }
}
function createServer(config) {
    const s = new mcp_server_1.McpServer(config);
    s.register(new scene_tools_1.SceneTools());
    s.register(new node_tools_1.NodeTools());
    const componentTools = new component_tools_1.ComponentTools();
    s.register(componentTools);
    s.register(new prefab_tools_1.PrefabTools(componentTools));
    s.register(new project_tools_1.ProjectTools());
    s.register(new debug_tools_1.DebugTools());
    s.register(new scene_advanced_tools_1.SceneAdvancedTools());
    s.register(new scene_view_tools_1.SceneViewTools());
    s.register(new asset_tools_1.AssetTools());
    s.register(new preferences_tools_1.PreferencesTools());
    s.register(new server_tools_1.ServerTools());
    s.register(new builder_tools_1.BuilderTools());
    s.register(new reference_image_tools_1.ReferenceImageTools());
    return s;
}
exports.methods = {
    openPanel() {
        Editor.Panel.open("cocos-creator-mcp");
    },
    openRecorder() {
        Editor.Panel.open("cocos-creator-mcp.recorder");
    },
    async startServer() {
        if (server === null || server === void 0 ? void 0 : server.isRunning)
            return { running: true, port: server.port };
        const config = loadConfig();
        server = createServer(config);
        await server.start();
        return { running: true, port: server.port };
    },
    async stopServer() {
        if (server) {
            await server.stop();
            server = null;
        }
        return { running: false };
    },
    async updatePort(_port) {
        var _a;
        const config = loadConfig();
        config.port = _port;
        saveConfig(config);
        // Restart server if running
        if (server === null || server === void 0 ? void 0 : server.isRunning) {
            await server.stop();
            server = createServer(config);
            await server.start();
        }
        return { port: _port, running: (_a = server === null || server === void 0 ? void 0 : server.isRunning) !== null && _a !== void 0 ? _a : false };
    },
    getServerStatus() {
        var _a, _b, _c, _d;
        return {
            running: (_a = server === null || server === void 0 ? void 0 : server.isRunning) !== null && _a !== void 0 ? _a : false,
            port: (_b = server === null || server === void 0 ? void 0 : server.port) !== null && _b !== void 0 ? _b : loadConfig().port,
            toolCount: (_c = server === null || server === void 0 ? void 0 : server.getAllTools().length) !== null && _c !== void 0 ? _c : 0,
            toolNames: (_d = server === null || server === void 0 ? void 0 : server.getAllTools().map((t) => t.name).sort()) !== null && _d !== void 0 ? _d : [],
        };
    },
};
async function load() {
    console.log("[cocos-creator-mcp] Extension loaded");
    const config = loadConfig();
    server = createServer(config);
    if (config.autoStart) {
        try {
            await server.start();
            console.log(`[cocos-creator-mcp] Auto-started on port ${config.port}`);
        }
        catch (e) {
            console.error("[cocos-creator-mcp] Auto-start failed:", e);
        }
    }
}
async function unload() {
    if (server) {
        await server.stop();
        server = null;
    }
    console.log("[cocos-creator-mcp] Extension unloaded");
}
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibWFpbi5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uL3NvdXJjZS9tYWluLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiI7Ozs7OztBQW1IQSxvQkFhQztBQUVELHdCQU1DO0FBeElELDZDQUF5QztBQUN6QyxxREFBaUQ7QUFDakQsbURBQStDO0FBQy9DLDZEQUF5RDtBQUN6RCx1REFBbUQ7QUFDbkQseURBQXFEO0FBQ3JELHFEQUFpRDtBQUNqRCx1RUFBa0U7QUFDbEUsK0RBQTBEO0FBQzFELHFEQUFpRDtBQUNqRCxpRUFBNkQ7QUFDN0QsdURBQW1EO0FBQ25ELHlEQUFxRDtBQUNyRCx5RUFBb0U7QUFDcEUsbUNBQXVEO0FBQ3ZELGdEQUF3QjtBQUN4Qiw0Q0FBb0I7QUFFcEIsSUFBSSxNQUFNLEdBQXFCLElBQUksQ0FBQztBQUVwQyxTQUFTLGVBQWU7SUFDcEIsT0FBTyxjQUFJLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxPQUFPLENBQUMsSUFBSSxFQUFFLFVBQVUsRUFBRSx3QkFBd0IsQ0FBQyxDQUFDO0FBQ2hGLENBQUM7QUFFRCxTQUFTLFVBQVU7SUFDZixJQUFJLENBQUM7UUFDRCxNQUFNLENBQUMsR0FBRyxlQUFlLEVBQUUsQ0FBQztRQUM1QixJQUFJLFlBQUUsQ0FBQyxVQUFVLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQztZQUNuQixNQUFNLElBQUksR0FBRyxJQUFJLENBQUMsS0FBSyxDQUFDLFlBQUUsQ0FBQyxZQUFZLENBQUMsQ0FBQyxFQUFFLE9BQU8sQ0FBQyxDQUFDLENBQUM7WUFDckQsdUNBQVksc0JBQWMsR0FBSyxJQUFJLEVBQUc7UUFDMUMsQ0FBQztJQUNMLENBQUM7SUFBQyxPQUFPLENBQUMsRUFBRSxDQUFDO1FBQ1QsT0FBTyxDQUFDLElBQUksQ0FBQyw2REFBNkQsQ0FBQyxDQUFDO0lBQ2hGLENBQUM7SUFDRCx5QkFBWSxzQkFBYyxFQUFHO0FBQ2pDLENBQUM7QUFFRCxTQUFTLFVBQVUsQ0FBQyxNQUFvQjtJQUNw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QyxDQUFDLEVBQUUsRUFBRSxDQUFDLENBQUMsQ0FBQyxJQUFJLEVBQUUsSUFBSSxFQUFFLG1DQUFJLEVBQUU7U0FDbkUsQ0FBQztJQUNOLENBQUM7Q0FDSixDQUFDO0FBRUssS0FBSyxVQUFVLElBQUk7SUFDdEIsT0FBTyxDQUFDLEdBQUcsQ0FBQyxzQ0FBc0MsQ0FBQyxDQUFDO0lBQ3BELE1BQU0sTUFBTSxHQUFHLFVBQVUsRUFBRSxDQUFDO0lBQzVCLE1BQU0sR0FBRyxZQUFZLENBQUMsTUFBTSxDQUFDLENBQUM7SUFFOUIsSUFBSSxNQUFNLENBQUMsU0FBUyxFQUFFLENBQUM7UUFDbkIsSUFBSSxDQUFDO1lBQ0QsTUFBTSxNQUFNLENBQUMsS0FBSyxFQUFFLENBQUM7WUFDckIsT0FBTyxDQUFDLEdBQUcsQ0FBQyw0Q0FBNEMsTUFBTSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUM7UUFDM0UsQ0FBQztRQUFDLE9BQU8sQ0FBQyxFQUFFLENBQUM7WUFDVCxPQUFPLENBQUMsS0FBSyxDQUFDLHdDQUF3QyxFQUFFLENBQUMsQ0FBQyxDQUFDO1FBQy9ELENBQUM7SUFDTCxDQUFDO0FBQ0wsQ0FBQztBQUVNLEtBQUssVUFBVSxNQUFNO0lBQ3hCLElBQUksTUFBTSxFQUFFLENBQUM7UUFDVCxNQUFNLE1BQU0sQ0FBQyxJQUFJLEVBQUUsQ0FBQztRQUNwQixNQUFNLEdBQUcsSUFBSSxDQUFDO0lBQ2xCLENBQUM7SUFDRCxPQUFPLENBQUMsR0FBRyxDQUFDLHdDQUF3QyxDQUFDLENBQUM7QUFDMUQsQ0FBQyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IE1jcFNlcnZlciB9IGZyb20gXCIuL21jcC1zZXJ2ZXJcIjtcbmltcG9ydCB7IFNjZW5lVG9vbHMgfSBmcm9tIFwiLi90b29scy9zY2VuZS10b29sc1wiO1xuaW1wb3J0IHsgTm9kZVRvb2xzIH0gZnJvbSBcIi4vdG9vbHMvbm9kZS10b29sc1wiO1xuaW1wb3J0IHsgQ29tcG9uZW50VG9vbHMgfSBmcm9tIFwiLi90b29scy9jb21wb25lbnQtdG9vbHNcIjtcbmltcG9ydCB7IFByZWZhYlRvb2xzIH0gZnJvbSBcIi4vdG9vbHMvcHJlZmFiLXRvb2xzXCI7XG5pbXBvcnQgeyBQcm9qZWN0VG9vbHMgfSBmcm9tIFwiLi90b29scy9wcm9qZWN0LXRvb2xzXCI7XG5pbXBvcnQgeyBEZWJ1Z1Rvb2xzIH0gZnJvbSBcIi4vdG9vbHMvZGVidWctdG9vbHNcIjtcbmltcG9ydCB7IFNjZW5lQWR2YW5jZWRUb29scyB9IGZyb20gXCIuL3Rvb2xzL3NjZW5lLWFkdmFuY2VkLXRvb2xzXCI7XG5pbXBvcnQgeyBTY2VuZVZpZXdUb29scyB9IGZyb20gXCIuL3Rvb2xzL3NjZW5lLXZpZXctdG9vbHNcIjtcbmltcG9ydCB7IEFzc2V0VG9vbHMgfSBmcm9tIFwiLi90b29scy9hc3NldC10b29sc1wiO1xuaW1wb3J0IHsgUHJlZmVyZW5jZXNUb29scyB9IGZyb20gXCIuL3Rvb2xzL3ByZWZlcmVuY2VzLXRvb2xzXCI7XG5pbXBvcnQgeyBTZXJ2ZXJUb29scyB9IGZyb20gXCIuL3Rvb2xzL3NlcnZlci10b29sc1wiO1xuaW1wb3J0IHsgQnVpbGRlclRvb2xzIH0gZnJvbSBcIi4vdG9vbHMvYnVpbGRlci10b29sc1wiO1xuaW1wb3J0IHsgUmVmZXJlbmNlSW1hZ2VUb29scyB9IGZyb20gXCIuL3Rvb2xzL3JlZmVyZW5jZS1pbWFnZS10b29sc1wiO1xuaW1wb3J0IHsgU2VydmVyQ29uZmlnLCBERUZBVUxUX0NPTkZJRyB9IGZyb20gXCIuL3R5cGVzXCI7XG5pbXBvcnQgcGF0aCBmcm9tIFwicGF0aFwiO1xuaW1wb3J0IGZzIGZyb20gXCJmc1wiO1xuXG5sZXQgc2VydmVyOiBNY3BTZXJ2ZXIgfCBudWxsID0gbnVsbDtcblxuZnVuY3Rpb24gZ2V0U2V0dGluZ3NQYXRoKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHBhdGguam9pbihFZGl0b3IuUHJvamVjdC5wYXRoLCBcInNldHRpbmdzXCIsIFwiY29jb3MtY3JlYXRvci1tY3AuanNvblwiKTtcbn1cblxuZnVuY3Rpb24gbG9hZENvbmZpZygpOiBTZXJ2ZXJDb25maWcge1xuICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHAgPSBnZXRTZXR0aW5nc1BhdGgoKTtcbiAgICAgICAgaWYgKGZzLmV4aXN0c1N5bmMocCkpIHtcbiAgICAgICAgICAgIGNvbnN0IGRhdGEgPSBKU09OLnBhcnNlKGZzLnJlYWRGaWxlU3luYyhwLCBcInV0Zi04XCIpKTtcbiAgICAgICAgICAgIHJldHVybiB7IC4uLkRFRkFVTFRfQ09ORklHLCAuLi5kYXRhIH07XG4gICAgICAgIH1cbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIGNvbnNvbGUud2FybihcIltjb2Nvcy1jcmVhdG9yLW1jcF0gRmFpbGVkIHRvIGxvYWQgc2V0dGluZ3MsIHVzaW5nIGRlZmF1bHRzXCIpO1xuICAgIH1cbiAgICByZXR1cm4geyAuLi5ERUZBVUxUX0NPTkZJRyB9O1xufVxuXG5mdW5jdGlvbiBzYXZlQ29uZmlnKGNvbmZpZzogU2VydmVyQ29uZmlnKTogdm9pZCB7XG4gICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcCA9IGdldFNldHRpbmdzUGF0aCgpO1xuICAgICAgICBjb25zdCBkaXIgPSBwYXRoLmRpcm5hbWUocCk7XG4gICAgICAgIGlmICghZnMuZXhpc3RzU3luYyhkaXIpKSBmcy5ta2RpclN5bmMoZGlyLCB7IHJlY3Vyc2l2ZTogdHJ1ZSB9KTtcbiAgICAgICAgZnMud3JpdGVGaWxlU3luYyhwLCBKU09OLnN0cmluZ2lmeShjb25maWcsIG51bGwsIDIpLCBcInV0Zi04XCIpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgY29uc29sZS5lcnJvcihcIltjb2Nvcy1jcmVhdG9yLW1jcF0gRmFpbGVkIHRvIHNhdmUgc2V0dGluZ3M6XCIsIGUpO1xuICAgIH1cbn1cblxuZnVuY3Rpb24gY3JlYXRlU2VydmVyKGNvbmZpZzogU2VydmVyQ29uZmlnKTogTWNwU2VydmVyIHtcbiAgICBjb25zdCBzID0gbmV3IE1jcFNlcnZlcihjb25maWcpO1xuICAgIHMucmVnaXN0ZXIobmV3IFNjZW5lVG9vbHMoKSk7XG4gICAgcy5yZWdpc3RlcihuZXcgTm9kZVRvb2xzKCkpO1xuICAgIGNvbnN0IGNvbXBvbmVudFRvb2xzID0gbmV3IENvbXBvbmVudFRvb2xzKCk7XG4gICAgcy5yZWdpc3Rlcihjb21wb25lbnRUb29scyk7XG4gICAgcy5yZWdpc3RlcihuZXcgUHJlZmFiVG9vbHMoY29tcG9uZW50VG9vbHMpKTtcbiAgICBzLnJlZ2lzdGVyKG5ldyBQcm9qZWN0VG9vbHMoKSk7XG4gICAgcy5yZWdpc3RlcihuZXcgRGVidWdUb29scygpKTtcbiAgICBzLnJlZ2lzdGVyKG5ldyBTY2VuZUFkdmFuY2VkVG9vbHMoKSk7XG4gICAgcy5yZWdpc3RlcihuZXcgU2NlbmVWaWV3VG9vbHMoKSk7XG4gICAgcy5yZWdpc3RlcihuZXcgQXNzZXRUb29scygpKTtcbiAgICBzLnJlZ2lzdGVyKG5ldyBQcmVmZXJlbmNlc1Rvb2xzKCkpO1xuICAgIHMucmVnaXN0ZXIobmV3IFNlcnZlclRvb2xzKCkpO1xuICAgIHMucmVnaXN0ZXIobmV3IEJ1aWxkZXJUb29scygpKTtcbiAgICBzLnJlZ2lzdGVyKG5ldyBSZWZlcmVuY2VJbWFnZVRvb2xzKCkpO1xuICAgIHJldHVybiBzO1xufVxuXG5leHBvcnQgY29uc3QgbWV0aG9kczogUmVjb3JkPHN0cmluZywgKC4uLmFyZ3M6IGFueVtdKSA9PiBhbnk+ID0ge1xuICAgIG9wZW5QYW5lbCgpIHtcbiAgICAgICAgRWRpdG9yLlBhbmVsLm9wZW4oXCJjb2Nvcy1jcmVhdG9yLW1jcFwiKTtcbiAgICB9LFxuXG4gICAgb3BlblJlY29yZGVyKCkge1xuICAgICAgICBFZGl0b3IuUGFuZWwub3BlbihcImNvY29zLWNyZWF0b3ItbWNwLnJlY29yZGVyXCIpO1xuICAgIH0sXG5cbiAgICBhc3luYyBzdGFydFNlcnZlcigpIHtcbiAgICAgICAgaWYgKHNlcnZlcj8uaXNSdW5uaW5nKSByZXR1cm4geyBydW5uaW5nOiB0cnVlLCBwb3J0OiBzZXJ2ZXIucG9ydCB9O1xuICAgICAgICBjb25zdCBjb25maWcgPSBsb2FkQ29uZmlnKCk7XG4gICAgICAgIHNlcnZlciA9IGNyZWF0ZVNlcnZlcihjb25maWcpO1xuICAgICAgICBhd2FpdCBzZXJ2ZXIuc3RhcnQoKTtcbiAgICAgICAgcmV0dXJuIHsgcnVubmluZzogdHJ1ZSwgcG9ydDogc2VydmVyLnBvcnQgfTtcbiAgICB9LFxuXG4gICAgYXN5bmMgc3RvcFNlcnZlcigpIHtcbiAgICAgICAgaWYgKHNlcnZlcikge1xuICAgICAgICAgICAgYXdhaXQgc2VydmVyLnN0b3AoKTtcbiAgICAgICAgICAgIHNlcnZlciA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHsgcnVubmluZzogZmFsc2UgfTtcbiAgICB9LFxuXG4gICAgYXN5bmMgdXBkYXRlUG9ydChfcG9ydDogbnVtYmVyKSB7XG4gICAgICAgIGNvbnN0IGNvbmZpZyA9IGxvYWRDb25maWcoKTtcbiAgICAgICAgY29uZmlnLnBvcnQgPSBfcG9ydDtcbiAgICAgICAgc2F2ZUNvbmZpZyhjb25maWcpO1xuICAgICAgICAvLyBSZXN0YXJ0IHNlcnZlciBpZiBydW5uaW5nXG4gICAgICAgIGlmIChzZXJ2ZXI/LmlzUnVubmluZykge1xuICAgICAgICAgICAgYXdhaXQgc2VydmVyLnN0b3AoKTtcbiAgICAgICAgICAgIHNlcnZlciA9IGNyZWF0ZVNlcnZlcihjb25maWcpO1xuICAgICAgICAgICAgYXdhaXQgc2VydmVyLnN0YXJ0KCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHsgcG9ydDogX3BvcnQsIHJ1bm5pbmc6IHNlcnZlcj8uaXNSdW5uaW5nID8/IGZhbHNlIH07XG4gICAgfSxcblxuICAgIGdldFNlcnZlclN0YXR1cygpIHtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICAgIHJ1bm5pbmc6IHNlcnZlcj8uaXNSdW5uaW5nID8/IGZhbHNlLFxuICAgICAgICAgICAgcG9ydDogc2VydmVyPy5wb3J0ID8/IGxvYWRDb25maWcoKS5wb3J0LFxuICAgICAgICAgICAgdG9vbENvdW50OiBzZXJ2ZXI/LmdldEFsbFRvb2xzKCkubGVuZ3RoID8/IDAsXG4gICAgICAgICAgICB0b29sTmFtZXM6IHNlcnZlcj8uZ2V0QWxsVG9vbHMoKS5tYXAoKHQpID0+IHQubmFtZSkuc29ydCgpID8/IFtdLFxuICAgICAgICB9O1xuICAgIH0sXG59O1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZCgpIHtcbiAgICBjb25zb2xlLmxvZyhcIltjb2Nvcy1jcmVhdG9yLW1jcF0gRXh0ZW5zaW9uIGxvYWRlZFwiKTtcbiAgICBjb25zdCBjb25maWcgPSBsb2FkQ29uZmlnKCk7XG4gICAgc2VydmVyID0gY3JlYXRlU2VydmVyKGNvbmZpZyk7XG5cbiAgICBpZiAoY29uZmlnLmF1dG9TdGFydCkge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgYXdhaXQgc2VydmVyLnN0YXJ0KCk7XG4gICAgICAgICAgICBjb25zb2xlLmxvZyhgW2NvY29zLWNyZWF0b3ItbWNwXSBBdXRvLXN0YXJ0ZWQgb24gcG9ydCAke2NvbmZpZy5wb3J0fWApO1xuICAgICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW2NvY29zLWNyZWF0b3ItbWNwXSBBdXRvLXN0YXJ0IGZhaWxlZDpcIiwgZSk7XG4gICAgICAgIH1cbiAgICB9XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiB1bmxvYWQoKSB7XG4gICAgaWYgKHNlcnZlcikge1xuICAgICAgICBhd2FpdCBzZXJ2ZXIuc3RvcCgpO1xuICAgICAgICBzZXJ2ZXIgPSBudWxsO1xuICAgIH1cbiAgICBjb25zb2xlLmxvZyhcIltjb2Nvcy1jcmVhdG9yLW1jcF0gRXh0ZW5zaW9uIHVubG9hZGVkXCIpO1xufVxuIl19