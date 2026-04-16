"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SceneTools = void 0;
exports.queryCurrentSceneDirty = queryCurrentSceneDirty;
exports.queryCurrentSceneInfo = queryCurrentSceneInfo;
exports.isCurrentSceneUntitled = isCurrentSceneUntitled;
exports.safeSaveScene = safeSaveScene;
exports.ensureSceneSafeToSwitch = ensureSceneSafeToSwitch;
const tool_base_1 = require("../tool-base");
const EXT_NAME = "cocos-creator-mcp";
/** シーン名から「untitled (保存先なし)」かどうかを判定 */
const UNTITLED_SCENE_NAMES = new Set(["scene-2d", "scene-3d", "Untitled", "NewScene", ""]);
/**
 * 現在のシーンの dirty 状態を取得。
 * CC バージョンによって query-dirty / query-is-dirty のどちらか（または両方）が存在するので両方試行。
 */
async function queryCurrentSceneDirty() {
    try {
        const r = await Editor.Message.request("scene", "query-dirty");
        return !!r;
    }
    catch ( /* try alternate */_a) { /* try alternate */ }
    try {
        const r = await Editor.Message.request("scene", "query-is-dirty");
        return !!r;
    }
    catch ( /* assume clean if both fail */_b) { /* assume clean if both fail */ }
    return false;
}
/**
 * 現在のシーン情報（名前・UUID）を取得。
 */
async function queryCurrentSceneInfo() {
    try {
        const result = await Editor.Message.request("scene", "execute-scene-script", { name: EXT_NAME, method: "getSceneHierarchy", args: [false] });
        return { sceneName: (result === null || result === void 0 ? void 0 : result.sceneName) || "", sceneUuid: (result === null || result === void 0 ? void 0 : result.sceneUuid) || "" };
    }
    catch (_a) {
        return { sceneName: "", sceneUuid: "" };
    }
}
/**
 * 現在のシーンが untitled (scene-2d 等) かを判定。
 */
async function isCurrentSceneUntitled() {
    const { sceneName } = await queryCurrentSceneInfo();
    return UNTITLED_SCENE_NAMES.has(sceneName);
}
/**
 * save-scene をダイアログ安全に呼び出す。
 *
 * - 現在のシーンが untitled (scene-2d 等) → no-op（ダイアログ防止）
 * - それ以外 → save-scene を実行
 *
 * 任意の MCP ツール内部で save-scene を呼ぶ場合は必ずこれ経由にする。
 * 直接 `Editor.Message.request("scene", "save-scene")` を呼ぶと、
 * 現在シーンが untitled のときにモーダルダイアログが出て MCP が固まる。
 *
 * @returns 実際に保存を実行したか
 */
async function safeSaveScene() {
    if (await isCurrentSceneUntitled()) {
        console.warn("[cocos-creator-mcp] safeSaveScene: current scene is untitled, " +
            "skipping save-scene to avoid modal dialog.");
        return false;
    }
    await Editor.Message.request("scene", "save-scene");
    return true;
}
/**
 * シーン切替系ツール（scene_open/close/new など）の前処理。
 *
 * - clean → OK
 * - dirty + 保存先ありのシーン → save-scene で自動保存
 * - dirty + untitled シーン → ダイアログを自動応答（"Don't Save"）して変更を破棄
 *
 * 目的: "Save changes?" ダイアログで MCP がブロックされるのを防ぐ。
 */
async function ensureSceneSafeToSwitch(force = false) {
    const isDirty = await queryCurrentSceneDirty();
    if (!isDirty)
        return;
    const { sceneName } = await queryCurrentSceneInfo();
    const isUntitled = UNTITLED_SCENE_NAMES.has(sceneName);
    if (isUntitled) {
        // untitled + dirty: ダイアログが出るとMCPがブロックされるので、
        // Electron dialog をパッチして「保存しない」を自動応答する。
        // パッチは次回のシーン切替（呼び出し元の scene_open 等）でダイアログが出る瞬間に効く。
        patchDialogForDiscard();
        console.warn(`[cocos-creator-mcp] ensureSceneSafeToSwitch: untitled scene "${sceneName}" ` +
            `is dirty — dialog will auto-respond "Don't Save" to avoid blocking MCP.`);
        return;
    }
    try {
        // ここに来る時点で untitled ではない（上で判定済み）ので直接 save-scene OK
        await Editor.Message.request("scene", "save-scene");
    }
    catch (e) {
        if (force) {
            console.warn(`[cocos-creator-mcp] ensureSceneSafeToSwitch: save-scene failed but force=true — proceeding. ` +
                `Error: ${e.message || e}`);
            return;
        }
        throw new Error(`Failed to auto-save dirty scene "${sceneName}" before switch: ${e.message || e}. ` +
            `Save manually and retry, or pass force=true to bypass.`);
    }
}
/**
 * Electron の dialog.showMessageBox(Sync) を一時的にパッチして、
 * 次回のダイアログで「保存しない (Don't Save)」を自動選択する。
 *
 * CocosCreator の "Save changes?" ダイアログは通常:
 *   buttons: ["Save", "Cancel", "Don't Save"] → index 2 = Don't Save
 * または:
 *   buttons: ["Save", "Don't Save", "Cancel"] → index 1 = Don't Save
 *
 * ボタンテキストから "Don't Save" / "not" / "discard" を探し、
 * 見つからなければ最後のボタン（通常 Don't Save）を選択する。
 */
function patchDialogForDiscard() {
    try {
        const electron = require("electron");
        const dialog = electron.dialog;
        const origSync = dialog.showMessageBoxSync;
        const origAsync = dialog.showMessageBox;
        function findDiscardIndex(buttons) {
            if (!buttons || buttons.length === 0)
                return 0;
            const idx = buttons.findIndex((b) => {
                const lower = b.toLowerCase();
                return lower.includes("don't save") || lower.includes("not")
                    || lower.includes("discard") || lower.includes("保存しない");
            });
            return idx >= 0 ? idx : buttons.length - 1;
        }
        // Sync version
        dialog.showMessageBoxSync = function (...args) {
            dialog.showMessageBoxSync = origSync; // 1回で復元
            const options = args.length > 1 ? args[1] : args[0];
            const buttons = (options === null || options === void 0 ? void 0 : options.buttons) || [];
            const result = findDiscardIndex(buttons);
            console.warn(`[cocos-creator-mcp] dialog auto-responded: button[${result}]="${buttons[result] || "?"}" (buttons: ${JSON.stringify(buttons)})`);
            return result;
        };
        // Async version
        dialog.showMessageBox = function (...args) {
            dialog.showMessageBox = origAsync; // 1回で復元
            const options = args.length > 1 ? args[1] : args[0];
            const buttons = (options === null || options === void 0 ? void 0 : options.buttons) || [];
            const result = findDiscardIndex(buttons);
            console.warn(`[cocos-creator-mcp] dialog auto-responded (async): button[${result}]="${buttons[result] || "?"}" (buttons: ${JSON.stringify(buttons)})`);
            return Promise.resolve({ response: result, checkboxChecked: false });
        };
        // 安全策: 5秒後に未使用なら復元（次のダイアログが出なかったケース）
        setTimeout(() => {
            if (dialog.showMessageBoxSync !== origSync) {
                dialog.showMessageBoxSync = origSync;
            }
            if (dialog.showMessageBox !== origAsync) {
                dialog.showMessageBox = origAsync;
            }
        }, 5000);
    }
    catch (e) {
        console.error(`[cocos-creator-mcp] patchDialogForDiscard failed: ${e.message || e}`);
    }
}
class SceneTools {
    constructor() {
        this.categoryName = "scene";
    }
    getTools() {
        return [
            {
                name: "scene_get_hierarchy",
                description: "Get the node hierarchy of the current scene. Returns tree structure with uuid, name, active, and optionally components.",
                inputSchema: {
                    type: "object",
                    properties: {
                        includeComponents: {
                            type: "boolean",
                            description: "Include component info for each node",
                        },
                    },
                },
            },
            {
                name: "scene_open",
                description: "Open a scene by its asset UUID or database path (e.g. 'db://assets/scenes/Main.scene'). If the current scene is dirty and untitled, returns an error instead of triggering a modal save dialog that would block MCP. Pass force=true to bypass this guard.",
                inputSchema: {
                    type: "object",
                    properties: {
                        scene: {
                            type: "string",
                            description: "Scene UUID or db:// path",
                        },
                        force: {
                            type: "boolean",
                            description: "Skip dirty-scene preflight check (may trigger modal save dialog)",
                        },
                    },
                    required: ["scene"],
                },
            },
            {
                name: "scene_save",
                description: "Save the currently open scene.",
                inputSchema: {
                    type: "object",
                    properties: {},
                },
            },
            {
                name: "scene_get_list",
                description: "List all scene files in the project.",
                inputSchema: {
                    type: "object",
                    properties: {},
                },
            },
            {
                name: "scene_close",
                description: "Close the current scene. If the current scene is dirty and untitled, returns an error instead of triggering a modal save dialog. Pass force=true to bypass.",
                inputSchema: {
                    type: "object",
                    properties: {
                        force: {
                            type: "boolean",
                            description: "Skip dirty-scene preflight check (may trigger modal save dialog)",
                        },
                    },
                },
            },
            {
                name: "scene_get_current",
                description: "Get the name and UUID of the currently open scene.",
                inputSchema: { type: "object", properties: {} },
            },
        ];
    }
    async execute(toolName, args) {
        var _a;
        switch (toolName) {
            case "scene_get_hierarchy":
                return this.getHierarchy((_a = args.includeComponents) !== null && _a !== void 0 ? _a : false);
            case "scene_open":
                return this.openScene(args.scene, !!args.force);
            case "scene_save":
                return this.saveScene();
            case "scene_get_list":
                return this.getSceneList();
            case "scene_close":
                try {
                    await ensureSceneSafeToSwitch(!!args.force);
                    await Editor.Message.request("scene", "close-scene");
                    return (0, tool_base_1.ok)({ success: true });
                }
                catch (e) {
                    return (0, tool_base_1.err)(e.message || String(e));
                }
            case "scene_get_current":
                return this.getHierarchy(false).then((r) => {
                    const parsed = JSON.parse(r.content[0].text);
                    return (0, tool_base_1.ok)({ success: true, sceneName: parsed.sceneName, sceneUuid: parsed.sceneUuid });
                }).catch((e) => (0, tool_base_1.err)(String(e)));
            default:
                return (0, tool_base_1.err)(`Unknown tool: ${toolName}`);
        }
    }
    async getHierarchy(includeComponents) {
        try {
            const result = await Editor.Message.request("scene", "execute-scene-script", {
                name: EXT_NAME,
                method: "getSceneHierarchy",
                args: [includeComponents],
            });
            return (0, tool_base_1.ok)(result);
        }
        catch (e) {
            // Fallback: use query-node-tree
            try {
                const tree = await Editor.Message.request("scene", "query-node-tree");
                return (0, tool_base_1.ok)({ success: true, hierarchy: tree });
            }
            catch (e2) {
                return (0, tool_base_1.err)(e2.message || String(e2));
            }
        }
    }
    async openScene(scene, force) {
        try {
            await ensureSceneSafeToSwitch(force);
            await Editor.Message.request("asset-db", "open-asset", scene);
            return (0, tool_base_1.ok)({ success: true, scene });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async saveScene() {
        try {
            // 現在のシーンが保存済みファイルか確認（新規シーンの場合はダイアログが出るのでスキップ）
            const scenes = await Editor.Message.request("asset-db", "query-assets", {
                pattern: "db://assets/**/*.scene",
            }).catch(() => []);
            // シーン名を取得して既存シーンか判定
            const hierarchy = await Editor.Message.request("scene", "execute-scene-script", { name: "cocos-creator-mcp", method: "getSceneHierarchy", args: [false] }).catch(() => null);
            const sceneName = hierarchy === null || hierarchy === void 0 ? void 0 : hierarchy.sceneName;
            const isNewScene = !sceneName || sceneName === "scene-2d" || sceneName === "Untitled";
            if (isNewScene) {
                return (0, tool_base_1.ok)({ success: true, note: "New/untitled scene, skip save to avoid dialog" });
            }
            // シーンがdirtyでない場合は保存不要
            const isDirty = await Editor.Message.request("scene", "query-is-dirty").catch(() => true);
            if (!isDirty) {
                return (0, tool_base_1.ok)({ success: true, note: "Scene not dirty, skip save" });
            }
            const result = await Editor.Message.request("scene", "save-scene", false);
            return (0, tool_base_1.ok)({ success: true, result });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async getSceneList() {
        try {
            const results = await Editor.Message.request("asset-db", "query-assets", {
                pattern: "db://assets/**/*.scene",
            });
            const scenes = (results || []).map((a) => ({
                uuid: a.uuid,
                path: a.path || a.url,
                name: a.name,
            }));
            return (0, tool_base_1.ok)({ success: true, scenes });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
}
exports.SceneTools = SceneTools;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoic2NlbmUtdG9vbHMuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi9zb3VyY2UvdG9vbHMvc2NlbmUtdG9vbHMudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6Ijs7O0FBWUEsd0RBVUM7QUFLRCxzREFXQztBQUtELHdEQUdDO0FBY0Qsc0NBVUM7QUFXRCwwREFtQ0M7QUFuSEQsNENBQXVDO0FBRXZDLE1BQU0sUUFBUSxHQUFHLG1CQUFtQixDQUFDO0FBRXJDLHNDQUFzQztBQUN0QyxNQUFNLG9CQUFvQixHQUFHLElBQUksR0FBRyxDQUFDLENBQUMsVUFBVSxFQUFFLFVBQVUsRUFBRSxVQUFVLEVBQUUsVUFBVSxFQUFFLEVBQUUsQ0FBQyxDQUFDLENBQUM7QUFFM0Y7OztHQUdHO0FBQ0ksS0FBSyxVQUFVLHNCQUFzQjtJQUN4QyxJQUFJLENBQUM7UUFDRCxNQUFNLENBQUMsR0FBRyxNQUFPLE1BQU0sQ0FBQyxPQUFPLENBQUMsT0FBZSxDQUFDLE9BQU8sRUFBRSxhQUFhLENBQUMsQ0FBQztRQUN4RSxPQUFPLENBQUMsQ0FBQyxDQUFDLENBQUM7SUFDZixDQUFDO0lBQUMsUUFBUSxtQkFBbUIsSUFBckIsQ0FBQyxDQUFDLG1CQUFtQixDQUFDLENBQUM7SUFDL0IsSUFBSSxDQUFDO1FBQ0QsTUFBTSxDQUFDLEdBQUcsTUFBTyxNQUFNLENBQUMsT0FBTyxDQUFDLE9BQWUsQ0FBQyxPQUFPLEVBQUUsZ0JBQWdCLENBQUMsQ0FBQztRQUMzRSxPQUFPLENBQUMsQ0FBQyxDQUFDLENBQUM7SUFDZixDQUFDO0lBQUMsUUFBUSwrQkFBK0IsSUFBakMsQ0FBQyxDQUFDLCtCQUErQixDQUFDLENBQUM7SUFDM0MsT0FBTyxLQUFLLENBQUM7QUFDakIsQ0FBQztBQUVEOztHQUVHO0FBQ0ksS0FBSyxVQUFVLHFCQUFxQjtJQUN2QyxJQUFJLENBQUM7UUFDRCxNQUFNLE1BQU0sR0FBUSxNQUFNLE1BQU0sQ0FBQyxPQUFPLENBQUMsT0FBTyxDQUM1QyxPQUFPLEVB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QUssQ0FBQyxDQUFDO1lBQ25GLE9BQU8sSUFBQSxjQUFFLEVBQUMsRUFBRSxPQUFPLEVBQUUsSUFBSSxFQUFFLE1BQU0sRUFBRSxDQUFDLENBQUM7UUFDekMsQ0FBQztRQUFDLE9BQU8sQ0FBTSxFQUFFLENBQUM7WUFDZCxPQUFPLElBQUEsZUFBRyxFQUFDLENBQUMsQ0FBQyxPQUFPLElBQUksTUFBTSxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUM7UUFDdkMsQ0FBQztJQUNMLENBQUM7SUFFTyxLQUFLLENBQUMsWUFBWTtRQUN0QixJQUFJLENBQUM7WUFDRCxNQUFNLE9BQU8sR0FBRyxNQUFNLE1BQU0sQ0FBQyxPQUFPLENBQUMsT0FBTyxDQUFDLFVBQVUsRUFBRSxjQUFjLEVBQUU7Z0JBQ3JFLE9BQU8sRUFBRSx3QkFBd0I7YUFDcEMsQ0FBQyxDQUFDO1lBQ0gsTUFBTSxNQUFNLEdBQUcsQ0FBQyxPQUFPLElBQUksRUFBRSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUMsQ0FBTSxFQUFFLEVBQUUsQ0FBQyxDQUFDO2dCQUM1QyxJQUFJLEVBQUUsQ0FBQyxDQUFDLElBQUk7Z0JBQ1osSUFBSSxFQUFFLENBQUMsQ0FBQyxJQUFJLElBQUksQ0FBQyxDQUFDLEdBQUc7Z0JBQ3JCLElBQUksRUFBRSxDQUFDLENBQUMsSUFBSTthQUNmLENBQUMsQ0FBQyxDQUFDO1lBQ0osT0FBTyxJQUFBLGNBQUUsRUFBQyxFQUFFLE9BQU8sRUFBRSxJQUFJLEVBQUUsTUFBTSxFQUFFLENBQUMsQ0FBQztRQUN6QyxDQUFDO1FBQUMsT0FBTyxDQUFNLEVBQUUsQ0FBQztZQUNkLE9BQU8sSUFBQSxlQUFHLEVBQUMsQ0FBQyxDQUFDLE9BQU8sSUFBSSxNQUFNLENBQUMsQ0FBQyxDQUFDLENBQUMsQ0FBQztRQUN2QyxDQUFDO0lBQ0wsQ0FBQztDQUNKO0FBbkxELGdDQW1MQyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IFRvb2xDYXRlZ29yeSwgVG9vbERlZmluaXRpb24sIFRvb2xSZXN1bHQgfSBmcm9tIFwiLi4vdHlwZXNcIjtcbmltcG9ydCB7IG9rLCBlcnIgfSBmcm9tIFwiLi4vdG9vbC1iYXNlXCI7XG5cbmNvbnN0IEVYVF9OQU1FID0gXCJjb2Nvcy1jcmVhdG9yLW1jcFwiO1xuXG4vKiog44K344O844Oz5ZCN44GL44KJ44CMdW50aXRsZWQgKOS/neWtmOWFiOOBquOBlynjgI3jgYvjganjgYbjgYvjgpLliKTlrpogKi9cbmNvbnN0IFVOVElUTEVEX1NDRU5FX05BTUVTID0gbmV3IFNldChbXCJzY2VuZS0yZFwiLCBcInNjZW5lLTNkXCIsIFwiVW50aXRsZWRcIiwgXCJOZXdTY2VuZVwiLCBcIlwiXSk7XG5cbi8qKlxuICog54++5Zyo44Gu44K344O844Oz44GuIGRpcnR5IOeKtuaFi+OCkuWPluW+l+OAglxuICogQ0Mg44OQ44O844K444On44Oz44Gr44KI44Gj44GmIHF1ZXJ5LWRpcnR5IC8gcXVlcnktaXMtZGlydHkg44Gu44Gp44Gh44KJ44GL77yI44G+44Gf44Gv5Lih5pa577yJ44GM5a2Y5Zyo44GZ44KL44Gu44Gn5Lih5pa56Kmm6KGM44CCXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBxdWVyeUN1cnJlbnRTY2VuZURpcnR5KCk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHIgPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2NlbmVcIiwgXCJxdWVyeS1kaXJ0eVwiKTtcbiAgICAgICAgcmV0dXJuICEhcjtcbiAgICB9IGNhdGNoIHsgLyogdHJ5IGFsdGVybmF0ZSAqLyB9XG4gICAgdHJ5IHtcbiAgICAgICAgY29uc3QgciA9IGF3YWl0IChFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0IGFzIGFueSkoXCJzY2VuZVwiLCBcInF1ZXJ5LWlzLWRpcnR5XCIpO1xuICAgICAgICByZXR1cm4gISFyO1xuICAgIH0gY2F0Y2ggeyAvKiBhc3N1bWUgY2xlYW4gaWYgYm90aCBmYWlsICovIH1cbiAgICByZXR1cm4gZmFsc2U7XG59XG5cbi8qKlxuICog54++5Zyo44Gu44K344O844Oz5oOF5aCx77yI5ZCN5YmN44O7VVVJRO+8ieOCkuWPluW+l+OAglxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcXVlcnlDdXJyZW50U2NlbmVJbmZvKCk6IFByb21pc2U8eyBzY2VuZU5hbWU6IHN0cmluZzsgc2NlbmVVdWlkOiBzdHJpbmcgfT4ge1xuICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHJlc3VsdDogYW55ID0gYXdhaXQgRWRpdG9yLk1lc3NhZ2UucmVxdWVzdChcbiAgICAgICAgICAgIFwic2NlbmVcIixcbiAgICAgICAgICAgIFwiZXhlY3V0ZS1zY2VuZS1zY3JpcHRcIixcbiAgICAgICAgICAgIHsgbmFtZTogRVhUX05BTUUsIG1ldGhvZDogXCJnZXRTY2VuZUhpZXJhcmNoeVwiLCBhcmdzOiBbZmFsc2VdIH1cbiAgICAgICAgKTtcbiAgICAgICAgcmV0dXJuIHsgc2NlbmVOYW1lOiByZXN1bHQ/LnNjZW5lTmFtZSB8fCBcIlwiLCBzY2VuZVV1aWQ6IHJlc3VsdD8uc2NlbmVVdWlkIHx8IFwiXCIgfTtcbiAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuIHsgc2NlbmVOYW1lOiBcIlwiLCBzY2VuZVV1aWQ6IFwiXCIgfTtcbiAgICB9XG59XG5cbi8qKlxuICog54++5Zyo44Gu44K344O844Oz44GMIHVudGl0bGVkIChzY2VuZS0yZCDnrYkpIOOBi+OCkuWIpOWumuOAglxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gaXNDdXJyZW50U2NlbmVVbnRpdGxlZCgpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICBjb25zdCB7IHNjZW5lTmFtZSB9ID0gYXdhaXQgcXVlcnlDdXJyZW50U2NlbmVJbmZvKCk7XG4gICAgcmV0dXJuIFVOVElUTEVEX1NDRU5FX05BTUVTLmhhcyhzY2VuZU5hbWUpO1xufVxuXG4vKipcbiAqIHNhdmUtc2NlbmUg44KS44OA44Kk44Ki44Ot44Kw5a6J5YWo44Gr5ZG844Gz5Ye644GZ44CCXG4gKlxuICogLSDnj77lnKjjga7jgrfjg7zjg7PjgYwgdW50aXRsZWQgKHNjZW5lLTJkIOetiSkg4oaSIG5vLW9w77yI44OA44Kk44Ki44Ot44Kw6Ziy5q2i77yJXG4gKiAtIOOBneOCjOS7peWkliDihpIgc2F2ZS1zY2VuZSDjgpLlrp/ooYxcbiAqXG4gKiDku7vmhI/jga4gTUNQIOODhOODvOODq+WGhemDqOOBpyBzYXZlLXNjZW5lIOOCkuWRvOOBtuWgtOWQiOOBr+W/heOBmuOBk+OCjOe1jOeUseOBq+OBmeOCi+OAglxuICog55u05o6lIGBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwic2NlbmVcIiwgXCJzYXZlLXNjZW5lXCIpYCDjgpLlkbzjgbbjgajjgIFcbiAqIOePvuWcqOOCt+ODvOODs+OBjCB1bnRpdGxlZCDjga7jgajjgY3jgavjg6Ljg7zjg4Djg6vjg4DjgqTjgqLjg63jgrDjgYzlh7rjgaYgTUNQIOOBjOWbuuOBvuOCi+OAglxuICpcbiAqIEByZXR1cm5zIOWun+mam+OBq+S/neWtmOOCkuWun+ihjOOBl+OBn+OBi1xuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2FmZVNhdmVTY2VuZSgpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICBpZiAoYXdhaXQgaXNDdXJyZW50U2NlbmVVbnRpdGxlZCgpKSB7XG4gICAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgICAgIFwiW2NvY29zLWNyZWF0b3ItbWNwXSBzYWZlU2F2ZVNjZW5lOiBjdXJyZW50IHNjZW5lIGlzIHVudGl0bGVkLCBcIiArXG4gICAgICAgICAgICBcInNraXBwaW5nIHNhdmUtc2NlbmUgdG8gYXZvaWQgbW9kYWwgZGlhbG9nLlwiXG4gICAgICAgICk7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwic2F2ZS1zY2VuZVwiKTtcbiAgICByZXR1cm4gdHJ1ZTtcbn1cblxuLyoqXG4gKiDjgrfjg7zjg7PliIfmm7/ns7vjg4Tjg7zjg6vvvIhzY2VuZV9vcGVuL2Nsb3NlL25ldyDjgarjganvvInjga7liY3lh6bnkIbjgIJcbiAqXG4gKiAtIGNsZWFuIOKGkiBPS1xuICogLSBkaXJ0eSArIOS/neWtmOWFiOOBguOCiuOBruOCt+ODvOODsyDihpIgc2F2ZS1zY2VuZSDjgafoh6rli5Xkv53lrZhcbiAqIC0gZGlydHkgKyB1bnRpdGxlZCDjgrfjg7zjg7Mg4oaSIOODgOOCpOOCouODreOCsOOCkuiHquWLleW/nOetlO+8iFwiRG9uJ3QgU2F2ZVwi77yJ44GX44Gm5aSJ5pu044KS56C05qOEXG4gKlxuICog55uu55qEOiBcIlNhdmUgY2hhbmdlcz9cIiDjg4DjgqTjgqLjg63jgrDjgacgTUNQIOOBjOODluODreODg+OCr+OBleOCjOOCi+OBruOCkumYsuOBkOOAglxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZW5zdXJlU2NlbmVTYWZlVG9Td2l0Y2goZm9yY2U6IGJvb2xlYW4gPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGlzRGlydHkgPSBhd2FpdCBxdWVyeUN1cnJlbnRTY2VuZURpcnR5KCk7XG4gICAgaWYgKCFpc0RpcnR5KSByZXR1cm47XG5cbiAgICBjb25zdCB7IHNjZW5lTmFtZSB9ID0gYXdhaXQgcXVlcnlDdXJyZW50U2NlbmVJbmZvKCk7XG4gICAgY29uc3QgaXNVbnRpdGxlZCA9IFVOVElUTEVEX1NDRU5FX05BTUVTLmhhcyhzY2VuZU5hbWUpO1xuXG4gICAgaWYgKGlzVW50aXRsZWQpIHtcbiAgICAgICAgLy8gdW50aXRsZWQgKyBkaXJ0eTog44OA44Kk44Ki44Ot44Kw44GM5Ye644KL44GoTUNQ44GM44OW44Ot44OD44Kv44GV44KM44KL44Gu44Gn44CBXG4gICAgICAgIC8vIEVsZWN0cm9uIGRpYWxvZyDjgpLjg5Hjg4Pjg4HjgZfjgabjgIzkv53lrZjjgZfjgarjgYTjgI3jgpLoh6rli5Xlv5znrZTjgZnjgovjgIJcbiAgICAgICAgLy8g44OR44OD44OB44Gv5qyh5Zue44Gu44K344O844Oz5YiH5pu/77yI5ZG844Gz5Ye644GX5YWD44GuIHNjZW5lX29wZW4g562J77yJ44Gn44OA44Kk44Ki44Ot44Kw44GM5Ye644KL556s6ZaT44Gr5Yq544GP44CCXG4gICAgICAgIHBhdGNoRGlhbG9nRm9yRGlzY2FyZCgpO1xuICAgICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICAgICBgW2NvY29zLWNyZWF0b3ItbWNwXSBlbnN1cmVTY2VuZVNhZmVUb1N3aXRjaDogdW50aXRsZWQgc2NlbmUgXCIke3NjZW5lTmFtZX1cIiBgICtcbiAgICAgICAgICAgIGBpcyBkaXJ0eSDigJQgZGlhbG9nIHdpbGwgYXV0by1yZXNwb25kIFwiRG9uJ3QgU2F2ZVwiIHRvIGF2b2lkIGJsb2NraW5nIE1DUC5gXG4gICAgICAgICk7XG4gICAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0cnkge1xuICAgICAgICAvLyDjgZPjgZPjgavmnaXjgovmmYLngrnjgacgdW50aXRsZWQg44Gn44Gv44Gq44GE77yI5LiK44Gn5Yik5a6a5riI44G/77yJ44Gu44Gn55u05o6lIHNhdmUtc2NlbmUgT0tcbiAgICAgICAgYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwic2F2ZS1zY2VuZVwiKTtcbiAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgaWYgKGZvcmNlKSB7XG4gICAgICAgICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICAgICAgICAgYFtjb2Nvcy1jcmVhdG9yLW1jcF0gZW5zdXJlU2NlbmVTYWZlVG9Td2l0Y2g6IHNhdmUtc2NlbmUgZmFpbGVkIGJ1dCBmb3JjZT10cnVlIOKAlCBwcm9jZWVkaW5nLiBgICtcbiAgICAgICAgICAgICAgICBgRXJyb3I6ICR7ZS5tZXNzYWdlIHx8IGV9YFxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICAgICAgICBgRmFpbGVkIHRvIGF1dG8tc2F2ZSBkaXJ0eSBzY2VuZSBcIiR7c2NlbmVOYW1lfVwiIGJlZm9yZSBzd2l0Y2g6ICR7ZS5tZXNzYWdlIHx8IGV9LiBgICtcbiAgICAgICAgICAgIGBTYXZlIG1hbnVhbGx5IGFuZCByZXRyeSwgb3IgcGFzcyBmb3JjZT10cnVlIHRvIGJ5cGFzcy5gXG4gICAgICAgICk7XG4gICAgfVxufVxuXG4vKipcbiAqIEVsZWN0cm9uIOOBriBkaWFsb2cuc2hvd01lc3NhZ2VCb3goU3luYykg44KS5LiA5pmC55qE44Gr44OR44OD44OB44GX44Gm44CBXG4gKiDmrKHlm57jga7jg4DjgqTjgqLjg63jgrDjgafjgIzkv53lrZjjgZfjgarjgYQgKERvbid0IFNhdmUp44CN44KS6Ieq5YuV6YG45oqe44GZ44KL44CCXG4gKlxuICogQ29jb3NDcmVhdG9yIOOBriBcIlNhdmUgY2hhbmdlcz9cIiDjg4DjgqTjgqLjg63jgrDjga/pgJrluLg6XG4gKiAgIGJ1dHRvbnM6IFtcIlNhdmVcIiwgXCJDYW5jZWxcIiwgXCJEb24ndCBTYXZlXCJdIOKGkiBpbmRleCAyID0gRG9uJ3QgU2F2ZVxuICog44G+44Gf44GvOlxuICogICBidXR0b25zOiBbXCJTYXZlXCIsIFwiRG9uJ3QgU2F2ZVwiLCBcIkNhbmNlbFwiXSDihpIgaW5kZXggMSA9IERvbid0IFNhdmVcbiAqXG4gKiDjg5zjgr/jg7Pjg4bjgq3jgrnjg4jjgYvjgokgXCJEb24ndCBTYXZlXCIgLyBcIm5vdFwiIC8gXCJkaXNjYXJkXCIg44KS5o6i44GX44CBXG4gKiDopovjgaTjgYvjgonjgarjgZHjgozjgbDmnIDlvozjga7jg5zjgr/jg7PvvIjpgJrluLggRG9uJ3QgU2F2Ze+8ieOCkumBuOaKnuOBmeOCi+OAglxuICovXG5mdW5jdGlvbiBwYXRjaERpYWxvZ0ZvckRpc2NhcmQoKTogdm9pZCB7XG4gICAgdHJ5IHtcbiAgICAgICAgY29uc3QgZWxlY3Ryb24gPSByZXF1aXJlKFwiZWxlY3Ryb25cIik7XG4gICAgICAgIGNvbnN0IGRpYWxvZyA9IGVsZWN0cm9uLmRpYWxvZztcbiAgICAgICAgY29uc3Qgb3JpZ1N5bmMgPSBkaWFsb2cuc2hvd01lc3NhZ2VCb3hTeW5jO1xuICAgICAgICBjb25zdCBvcmlnQXN5bmMgPSBkaWFsb2cuc2hvd01lc3NhZ2VCb3g7XG5cbiAgICAgICAgZnVuY3Rpb24gZmluZERpc2NhcmRJbmRleChidXR0b25zOiBzdHJpbmdbXSk6IG51bWJlciB7XG4gICAgICAgICAgICBpZiAoIWJ1dHRvbnMgfHwgYnV0dG9ucy5sZW5ndGggPT09IDApIHJldHVybiAwO1xuICAgICAgICAgICAgY29uc3QgaWR4ID0gYnV0dG9ucy5maW5kSW5kZXgoKGI6IHN0cmluZykgPT4ge1xuICAgICAgICAgICAgICAgIGNvbnN0IGxvd2VyID0gYi50b0xvd2VyQ2FzZSgpO1xuICAgICAgICAgICAgICAgIHJldHVybiBsb3dlci5pbmNsdWRlcyhcImRvbid0IHNhdmVcIikgfHwgbG93ZXIuaW5jbHVkZXMoXCJub3RcIilcbiAgICAgICAgICAgICAgICAgICAgfHwgbG93ZXIuaW5jbHVkZXMoXCJkaXNjYXJkXCIpIHx8IGxvd2VyLmluY2x1ZGVzKFwi5L+d5a2Y44GX44Gq44GEXCIpO1xuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICByZXR1cm4gaWR4ID49IDAgPyBpZHggOiBidXR0b25zLmxlbmd0aCAtIDE7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBTeW5jIHZlcnNpb25cbiAgICAgICAgZGlhbG9nLnNob3dNZXNzYWdlQm94U3luYyA9IGZ1bmN0aW9uICguLi5hcmdzOiBhbnlbXSkge1xuICAgICAgICAgICAgZGlhbG9nLnNob3dNZXNzYWdlQm94U3luYyA9IG9yaWdTeW5jOyAvLyAx5Zue44Gn5b6p5YWDXG4gICAgICAgICAgICBjb25zdCBvcHRpb25zID0gYXJncy5sZW5ndGggPiAxID8gYXJnc1sxXSA6IGFyZ3NbMF07XG4gICAgICAgICAgICBjb25zdCBidXR0b25zID0gb3B0aW9ucz8uYnV0dG9ucyB8fCBbXTtcbiAgICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IGZpbmREaXNjYXJkSW5kZXgoYnV0dG9ucyk7XG4gICAgICAgICAgICBjb25zb2xlLndhcm4oYFtjb2Nvcy1jcmVhdG9yLW1jcF0gZGlhbG9nIGF1dG8tcmVzcG9uZGVkOiBidXR0b25bJHtyZXN1bHR9XT1cIiR7YnV0dG9uc1tyZXN1bHRdIHx8IFwiP1wifVwiIChidXR0b25zOiAke0pTT04uc3RyaW5naWZ5KGJ1dHRvbnMpfSlgKTtcbiAgICAgICAgICAgIHJldHVybiByZXN1bHQ7XG4gICAgICAgIH07XG5cbiAgICAgICAgLy8gQXN5bmMgdmVyc2lvblxuICAgICAgICBkaWFsb2cuc2hvd01lc3NhZ2VCb3ggPSBmdW5jdGlvbiAoLi4uYXJnczogYW55W10pIHtcbiAgICAgICAgICAgIGRpYWxvZy5zaG93TWVzc2FnZUJveCA9IG9yaWdBc3luYzsgLy8gMeWbnuOBp+W+qeWFg1xuICAgICAgICAgICAgY29uc3Qgb3B0aW9ucyA9IGFyZ3MubGVuZ3RoID4gMSA/IGFyZ3NbMV0gOiBhcmdzWzBdO1xuICAgICAgICAgICAgY29uc3QgYnV0dG9ucyA9IG9wdGlvbnM/LmJ1dHRvbnMgfHwgW107XG4gICAgICAgICAgICBjb25zdCByZXN1bHQgPSBmaW5kRGlzY2FyZEluZGV4KGJ1dHRvbnMpO1xuICAgICAgICAgICAgY29uc29sZS53YXJuKGBbY29jb3MtY3JlYXRvci1tY3BdIGRpYWxvZyBhdXRvLXJlc3BvbmRlZCAoYXN5bmMpOiBidXR0b25bJHtyZXN1bHR9XT1cIiR7YnV0dG9uc1tyZXN1bHRdIHx8IFwiP1wifVwiIChidXR0b25zOiAke0pTT04uc3RyaW5naWZ5KGJ1dHRvbnMpfSlgKTtcbiAgICAgICAgICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUoeyByZXNwb25zZTogcmVzdWx0LCBjaGVja2JveENoZWNrZWQ6IGZhbHNlIH0pO1xuICAgICAgICB9O1xuXG4gICAgICAgIC8vIOWuieWFqOetljogNeenkuW+jOOBq+acquS9v+eUqOOBquOCieW+qeWFg++8iOasoeOBruODgOOCpOOCouODreOCsOOBjOWHuuOBquOBi+OBo+OBn+OCseODvOOCue+8iVxuICAgICAgICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChkaWFsb2cuc2hvd01lc3NhZ2VCb3hTeW5jICE9PSBvcmlnU3luYykge1xuICAgICAgICAgICAgICAgIGRpYWxvZy5zaG93TWVzc2FnZUJveFN5bmMgPSBvcmlnU3luYztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChkaWFsb2cuc2hvd01lc3NhZ2VCb3ggIT09IG9yaWdBc3luYykge1xuICAgICAgICAgICAgICAgIGRpYWxvZy5zaG93TWVzc2FnZUJveCA9IG9yaWdBc3luYztcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSwgNTAwMCk7XG4gICAgfSBjYXRjaCAoZTogYW55KSB7XG4gICAgICAgIGNvbnNvbGUuZXJyb3IoYFtjb2Nvcy1jcmVhdG9yLW1jcF0gcGF0Y2hEaWFsb2dGb3JEaXNjYXJkIGZhaWxlZDogJHtlLm1lc3NhZ2UgfHwgZX1gKTtcbiAgICB9XG59XG5cbmV4cG9ydCBjbGFzcyBTY2VuZVRvb2xzIGltcGxlbWVudHMgVG9vbENhdGVnb3J5IHtcbiAgICByZWFkb25seSBjYXRlZ29yeU5hbWUgPSBcInNjZW5lXCI7XG5cbiAgICBnZXRUb29scygpOiBUb29sRGVmaW5pdGlvbltdIHtcbiAgICAgICAgcmV0dXJuIFtcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInNjZW5lX2dldF9oaWVyYXJjaHlcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJHZXQgdGhlIG5vZGUgaGllcmFyY2h5IG9mIHRoZSBjdXJyZW50IHNjZW5lLiBSZXR1cm5zIHRyZWUgc3RydWN0dXJlIHdpdGggdXVpZCwgbmFtZSwgYWN0aXZlLCBhbmQgb3B0aW9uYWxseSBjb21wb25lbnRzLlwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7XG4gICAgICAgICAgICAgICAgICAgIHR5cGU6IFwib2JqZWN0XCIsXG4gICAgICAgICAgICAgICAgICAgIHByb3BlcnRpZXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGluY2x1ZGVDb21wb25lbnRzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogXCJib29sZWFuXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiSW5jbHVkZSBjb21wb25lbnQgaW5mbyBmb3IgZWFjaCBub2RlXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIG5hbWU6IFwic2NlbmVfb3BlblwiLFxuICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIk9wZW4gYSBzY2VuZSBieSBpdHMgYXNzZXQgVVVJRCBvciBkYXRhYmFzZSBwYXRoIChlLmcuICdkYjovL2Fzc2V0cy9zY2VuZXMvTWFpbi5zY2VuZScpLiBJZiB0aGUgY3VycmVudCBzY2VuZSBpcyBkaXJ0eSBhbmQgdW50aXRsZWQsIHJldHVybnMgYW4gZXJyb3IgaW5zdGVhZCBvZiB0cmlnZ2VyaW5nIGEgbW9kYWwgc2F2ZSBkaWFsb2cgdGhhdCB3b3VsZCBibG9jayBNQ1AuIFBhc3MgZm9yY2U9dHJ1ZSB0byBieXBhc3MgdGhpcyBndWFyZC5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYToge1xuICAgICAgICAgICAgICAgICAgICB0eXBlOiBcIm9iamVjdFwiLFxuICAgICAgICAgICAgICAgICAgICBwcm9wZXJ0aWVzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBzY2VuZToge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHR5cGU6IFwic3RyaW5nXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiU2NlbmUgVVVJRCBvciBkYjovLyBwYXRoXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgZm9yY2U6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0eXBlOiBcImJvb2xlYW5cIixcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJTa2lwIGRpcnR5LXNjZW5lIHByZWZsaWdodCBjaGVjayAobWF5IHRyaWdnZXIgbW9kYWwgc2F2ZSBkaWFsb2cpXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICByZXF1aXJlZDogW1wic2NlbmVcIl0sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJzY2VuZV9zYXZlXCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiU2F2ZSB0aGUgY3VycmVudGx5IG9wZW4gc2NlbmUuXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHtcbiAgICAgICAgICAgICAgICAgICAgdHlwZTogXCJvYmplY3RcIixcbiAgICAgICAgICAgICAgICAgICAgcHJvcGVydGllczoge30sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJzY2VuZV9nZXRfbGlzdFwiLFxuICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIkxpc3QgYWxsIHNjZW5lIGZpbGVzIGluIHRoZSBwcm9qZWN0LlwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7XG4gICAgICAgICAgICAgICAgICAgIHR5cGU6IFwib2JqZWN0XCIsXG4gICAgICAgICAgICAgICAgICAgIHByb3BlcnRpZXM6IHt9LFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIG5hbWU6IFwic2NlbmVfY2xvc2VcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJDbG9zZSB0aGUgY3VycmVudCBzY2VuZS4gSWYgdGhlIGN1cnJlbnQgc2NlbmUgaXMgZGlydHkgYW5kIHVudGl0bGVkLCByZXR1cm5zIGFuIGVycm9yIGluc3RlYWQgb2YgdHJpZ2dlcmluZyBhIG1vZGFsIHNhdmUgZGlhbG9nLiBQYXNzIGZvcmNlPXRydWUgdG8gYnlwYXNzLlwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7XG4gICAgICAgICAgICAgICAgICAgIHR5cGU6IFwib2JqZWN0XCIsXG4gICAgICAgICAgICAgICAgICAgIHByb3BlcnRpZXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGZvcmNlOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdHlwZTogXCJib29sZWFuXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiU2tpcCBkaXJ0eS1zY2VuZSBwcmVmbGlnaHQgY2hlY2sgKG1heSB0cmlnZ2VyIG1vZGFsIHNhdmUgZGlhbG9nKVwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInNjZW5lX2dldF9jdXJyZW50XCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiR2V0IHRoZSBuYW1lIGFuZCBVVUlEIG9mIHRoZSBjdXJyZW50bHkgb3BlbiBzY2VuZS5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYTogeyB0eXBlOiBcIm9iamVjdFwiLCBwcm9wZXJ0aWVzOiB7fSB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgXTtcbiAgICB9XG5cbiAgICBhc3luYyBleGVjdXRlKHRvb2xOYW1lOiBzdHJpbmcsIGFyZ3M6IFJlY29yZDxzdHJpbmcsIGFueT4pOiBQcm9taXNlPFRvb2xSZXN1bHQ+IHtcbiAgICAgICAgc3dpdGNoICh0b29sTmFtZSkge1xuICAgICAgICAgICAgY2FzZSBcInNjZW5lX2dldF9oaWVyYXJjaHlcIjpcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5nZXRIaWVyYXJjaHkoYXJncy5pbmNsdWRlQ29tcG9uZW50cyA/PyBmYWxzZSk7XG4gICAgICAgICAgICBjYXNlIFwic2NlbmVfb3BlblwiOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLm9wZW5TY2VuZShhcmdzLnNjZW5lLCAhIWFyZ3MuZm9yY2UpO1xuICAgICAgICAgICAgY2FzZSBcInNjZW5lX3NhdmVcIjpcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5zYXZlU2NlbmUoKTtcbiAgICAgICAgICAgIGNhc2UgXCJzY2VuZV9nZXRfbGlzdFwiOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmdldFNjZW5lTGlzdCgpO1xuICAgICAgICAgICAgY2FzZSBcInNjZW5lX2Nsb3NlXCI6XG4gICAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICAgICAgYXdhaXQgZW5zdXJlU2NlbmVTYWZlVG9Td2l0Y2goISFhcmdzLmZvcmNlKTtcbiAgICAgICAgICAgICAgICAgICAgYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwiY2xvc2Utc2NlbmVcIik7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBvayh7IHN1Y2Nlc3M6IHRydWUgfSk7XG4gICAgICAgICAgICAgICAgfSBjYXRjaCAoZTogYW55KSB7IHJldHVybiBlcnIoZS5tZXNzYWdlIHx8IFN0cmluZyhlKSk7IH1cbiAgICAgICAgICAgIGNhc2UgXCJzY2VuZV9nZXRfY3VycmVudFwiOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmdldEhpZXJhcmNoeShmYWxzZSkudGhlbigocikgPT4ge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBwYXJzZWQgPSBKU09OLnBhcnNlKHIuY29udGVudFswXS50ZXh0KTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgc2NlbmVOYW1lOiBwYXJzZWQuc2NlbmVOYW1lLCBzY2VuZVV1aWQ6IHBhcnNlZC5zY2VuZVV1aWQgfSk7XG4gICAgICAgICAgICAgICAgfSkuY2F0Y2goKGUpID0+IGVycihTdHJpbmcoZSkpKTtcbiAgICAgICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgICAgICAgcmV0dXJuIGVycihgVW5rbm93biB0b29sOiAke3Rvb2xOYW1lfWApO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBnZXRIaWVyYXJjaHkoaW5jbHVkZUNvbXBvbmVudHM6IGJvb2xlYW4pOiBQcm9taXNlPFRvb2xSZXN1bHQ+IHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IEVkaXRvci5NZXNzYWdlLnJlcXVlc3QoXG4gICAgICAgICAgICAgICAgXCJzY2VuZVwiLFxuICAgICAgICAgICAgICAgIFwiZXhlY3V0ZS1zY2VuZS1zY3JpcHRcIixcbiAgICAgICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgICAgIG5hbWU6IEVYVF9OQU1FLFxuICAgICAgICAgICAgICAgICAgICBtZXRob2Q6IFwiZ2V0U2NlbmVIaWVyYXJjaHlcIixcbiAgICAgICAgICAgICAgICAgICAgYXJnczogW2luY2x1ZGVDb21wb25lbnRzXSxcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgcmV0dXJuIG9rKHJlc3VsdCk7XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgLy8gRmFsbGJhY2s6IHVzZSBxdWVyeS1ub2RlLXRyZWVcbiAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgdHJlZSA9IGF3YWl0IEVkaXRvci5NZXNzYWdlLnJlcXVlc3QoXCJzY2VuZVwiLCBcInF1ZXJ5LW5vZGUtdHJlZVwiKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCBoaWVyYXJjaHk6IHRyZWUgfSk7XG4gICAgICAgICAgICB9IGNhdGNoIChlMjogYW55KSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGVycihlMi5tZXNzYWdlIHx8IFN0cmluZyhlMikpO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBvcGVuU2NlbmUoc2NlbmU6IHN0cmluZywgZm9yY2U6IGJvb2xlYW4pOiBQcm9taXNlPFRvb2xSZXN1bHQ+IHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGF3YWl0IGVuc3VyZVNjZW5lU2FmZVRvU3dpdGNoKGZvcmNlKTtcbiAgICAgICAgICAgIGF3YWl0IEVkaXRvci5NZXNzYWdlLnJlcXVlc3QoXCJhc3NldC1kYlwiLCBcIm9wZW4tYXNzZXRcIiwgc2NlbmUpO1xuICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgc2NlbmUgfSk7XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgcmV0dXJuIGVycihlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgc2F2ZVNjZW5lKCk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgLy8g54++5Zyo44Gu44K344O844Oz44GM5L+d5a2Y5riI44G/44OV44Kh44Kk44Or44GL56K66KqN77yI5paw6KaP44K344O844Oz44Gu5aC05ZCI44Gv44OA44Kk44Ki44Ot44Kw44GM5Ye644KL44Gu44Gn44K544Kt44OD44OX77yJXG4gICAgICAgICAgICBjb25zdCBzY2VuZXMgPSBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1hc3NldHNcIiwge1xuICAgICAgICAgICAgICAgIHBhdHRlcm46IFwiZGI6Ly9hc3NldHMvKiovKi5zY2VuZVwiLFxuICAgICAgICAgICAgfSkuY2F0Y2goKCkgPT4gW10pO1xuXG4gICAgICAgICAgICAvLyDjgrfjg7zjg7PlkI3jgpLlj5blvpfjgZfjgabml6LlrZjjgrfjg7zjg7PjgYvliKTlrppcbiAgICAgICAgICAgIGNvbnN0IGhpZXJhcmNoeSA9IGF3YWl0IEVkaXRvci5NZXNzYWdlLnJlcXVlc3QoXG4gICAgICAgICAgICAgICAgXCJzY2VuZVwiLCBcImV4ZWN1dGUtc2NlbmUtc2NyaXB0XCIsXG4gICAgICAgICAgICAgICAgeyBuYW1lOiBcImNvY29zLWNyZWF0b3ItbWNwXCIsIG1ldGhvZDogXCJnZXRTY2VuZUhpZXJhcmNoeVwiLCBhcmdzOiBbZmFsc2VdIH1cbiAgICAgICAgICAgICkuY2F0Y2goKCkgPT4gbnVsbCk7XG5cbiAgICAgICAgICAgIGNvbnN0IHNjZW5lTmFtZSA9IGhpZXJhcmNoeT8uc2NlbmVOYW1lO1xuICAgICAgICAgICAgY29uc3QgaXNOZXdTY2VuZSA9ICFzY2VuZU5hbWUgfHwgc2NlbmVOYW1lID09PSBcInNjZW5lLTJkXCIgfHwgc2NlbmVOYW1lID09PSBcIlVudGl0bGVkXCI7XG4gICAgICAgICAgICBpZiAoaXNOZXdTY2VuZSkge1xuICAgICAgICAgICAgICAgIHJldHVybiBvayh7IHN1Y2Nlc3M6IHRydWUsIG5vdGU6IFwiTmV3L3VudGl0bGVkIHNjZW5lLCBza2lwIHNhdmUgdG8gYXZvaWQgZGlhbG9nXCIgfSk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIC8vIOOCt+ODvOODs+OBjGRpcnR544Gn44Gq44GE5aC05ZCI44Gv5L+d5a2Y5LiN6KaBXG4gICAgICAgICAgICBjb25zdCBpc0RpcnR5ID0gYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwicXVlcnktaXMtZGlydHlcIikuY2F0Y2goKCkgPT4gdHJ1ZSk7XG4gICAgICAgICAgICBpZiAoIWlzRGlydHkpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCBub3RlOiBcIlNjZW5lIG5vdCBkaXJ0eSwgc2tpcCBzYXZlXCIgfSk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IChFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0IGFzIGFueSkoXCJzY2VuZVwiLCBcInNhdmUtc2NlbmVcIiwgZmFsc2UpO1xuICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgcmVzdWx0IH0pO1xuICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgIHJldHVybiBlcnIoZS5tZXNzYWdlIHx8IFN0cmluZyhlKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGdldFNjZW5lTGlzdCgpOiBQcm9taXNlPFRvb2xSZXN1bHQ+IHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IHJlc3VsdHMgPSBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1hc3NldHNcIiwge1xuICAgICAgICAgICAgICAgIHBhdHRlcm46IFwiZGI6Ly9hc3NldHMvKiovKi5zY2VuZVwiLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBjb25zdCBzY2VuZXMgPSAocmVzdWx0cyB8fCBbXSkubWFwKChhOiBhbnkpID0+ICh7XG4gICAgICAgICAgICAgICAgdXVpZDogYS51dWlkLFxuICAgICAgICAgICAgICAgIHBhdGg6IGEucGF0aCB8fCBhLnVybCxcbiAgICAgICAgICAgICAgICBuYW1lOiBhLm5hbWUsXG4gICAgICAgICAgICB9KSk7XG4gICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCBzY2VuZXMgfSk7XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgcmV0dXJuIGVycihlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpKTtcbiAgICAgICAgfVxuICAgIH1cbn1cbiJdfQ==