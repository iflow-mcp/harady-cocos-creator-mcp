"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrefabTools = void 0;
const tool_base_1 = require("../tool-base");
const scene_tools_1 = require("./scene-tools");
const utils_1 = require("../utils");
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const EXT_NAME = "cocos-creator-mcp";
class PrefabTools {
    constructor(componentTools) {
        this.categoryName = "prefab";
        this._pendingNestedPrefabs = [];
        /** prefab_open で開いた Prefab アセット UUID */
        this._currentPrefabUuid = null;
        this._componentTools = componentTools !== null && componentTools !== void 0 ? componentTools : null;
    }
    getTools() {
        return [
            {
                name: "prefab_list",
                description: "List all prefab files in the project.",
                inputSchema: {
                    type: "object",
                    properties: {},
                },
            },
            {
                name: "prefab_create",
                description: "Create a prefab from an existing node in the scene. The node remains in the scene.",
                inputSchema: {
                    type: "object",
                    properties: {
                        uuid: { type: "string", description: "Node UUID to create prefab from" },
                        path: { type: "string", description: "db:// path for the prefab (e.g. 'db://assets/prefabs/MyPrefab.prefab')" },
                    },
                    required: ["uuid", "path"],
                },
            },
            {
                name: "prefab_instantiate",
                description: "Instantiate a prefab into the scene.",
                inputSchema: {
                    type: "object",
                    properties: {
                        prefabUuid: { type: "string", description: "Prefab asset UUID" },
                        parent: { type: "string", description: "Parent node UUID (optional, defaults to scene root)" },
                    },
                    required: ["prefabUuid"],
                },
            },
            {
                name: "prefab_get_info",
                description: "Get information about a prefab asset (name, path, UUID).",
                inputSchema: {
                    type: "object",
                    properties: {
                        uuid: { type: "string", description: "Prefab asset UUID" },
                    },
                    required: ["uuid"],
                },
            },
            {
                name: "prefab_update",
                description: "Update (re-save) a prefab from its instance node in the scene.",
                inputSchema: {
                    type: "object",
                    properties: {
                        uuid: { type: "string", description: "Node UUID of the prefab instance in the scene" },
                    },
                    required: ["uuid"],
                },
            },
            {
                name: "prefab_duplicate",
                description: "Duplicate a prefab asset to a new path.",
                inputSchema: {
                    type: "object",
                    properties: {
                        source: { type: "string", description: "Source prefab db:// path" },
                        destination: { type: "string", description: "Destination db:// path" },
                    },
                    required: ["source", "destination"],
                },
            },
            {
                name: "prefab_validate",
                description: "Validate a prefab for missing references or broken links.",
                inputSchema: {
                    type: "object",
                    properties: {
                        uuid: { type: "string", description: "Prefab asset UUID" },
                    },
                    required: ["uuid"],
                },
            },
            {
                name: "prefab_revert",
                description: "Revert a prefab instance node to its original prefab state.",
                inputSchema: {
                    type: "object",
                    properties: {
                        uuid: { type: "string", description: "Node UUID of the prefab instance" },
                    },
                    required: ["uuid"],
                },
            },
            {
                name: "prefab_create_and_replace",
                description: "Create a prefab from a node AND replace the original node with a prefab instance. This is the recommended way to extract a nested prefab — one command instead of create → delete → instantiate.",
                inputSchema: {
                    type: "object",
                    properties: {
                        uuid: { type: "string", description: "Node UUID to create prefab from" },
                        path: { type: "string", description: "db:// path for the prefab (e.g. 'db://assets/prefabs/MyPrefab.prefab')" },
                    },
                    required: ["uuid", "path"],
                },
            },
            {
                name: "prefab_open",
                description: "Open a prefab in editing mode. Equivalent to double-clicking the prefab in CocosCreator. Returns an error if the current scene is dirty and untitled (to avoid modal save dialog); pass force=true to bypass.",
                inputSchema: {
                    type: "object",
                    properties: {
                        uuid: { type: "string", description: "Prefab asset UUID" },
                        path: { type: "string", description: "Prefab db:// path (alternative to uuid)" },
                        force: { type: "boolean", description: "Skip dirty-scene preflight check (may trigger modal save dialog)" },
                    },
                },
            },
            {
                name: "prefab_close",
                description: "Save and close the current prefab editing mode, then return to the main scene. Returns an error if the current prefab is dirty and untitled (to avoid modal save dialog); pass force=true to bypass.",
                inputSchema: {
                    type: "object",
                    properties: {
                        save: { type: "boolean", description: "Save prefab before closing (default true)" },
                        sceneUuid: { type: "string", description: "Scene UUID to return to (default: project's start scene or first scene)" },
                        force: { type: "boolean", description: "Skip dirty-scene preflight check (may trigger modal save dialog)" },
                    },
                },
            },
            {
                name: "prefab_create_from_spec",
                description: "Create a prefab from a JSON spec in one call. Combines node_create_tree + component_auto_bind + prefab_create into a single operation. Spec extends node_create_tree format with optional autoBind field. Example: { name: 'MyPopup', components: ['cc.UITransform', 'MyPopupView'], autoBind: 'MyPopupView', children: [{ name: 'CloseButton', components: ['cc.Button'] }] }",
                inputSchema: {
                    type: "object",
                    properties: {
                        path: { type: "string", description: "db:// path for the prefab (e.g. 'db://assets/prefabs/MyPrefab.prefab')" },
                        spec: { description: "Node tree specification with optional autoBind field (string for component type to auto-bind)" },
                        autoBindMode: { type: "string", enum: ["fuzzy", "strict"], description: "Auto-bind matching mode (default: fuzzy)" },
                    },
                    required: ["path", "spec"],
                },
            },
        ];
    }
    async execute(toolName, args) {
        var _a;
        switch (toolName) {
            case "prefab_list":
                return this.listPrefabs();
            case "prefab_create":
                return this.createPrefab(args.uuid, args.path);
            case "prefab_instantiate":
                return this.instantiatePrefab(args.prefabUuid, args.parent);
            case "prefab_get_info":
                return this.getPrefabInfo(args.uuid);
            case "prefab_update":
                return this.updatePrefab(args.uuid);
            case "prefab_duplicate": {
                try {
                    await Editor.Message.request("asset-db", "copy-asset", args.source, args.destination);
                    return (0, tool_base_1.ok)({ success: true, source: args.source, destination: args.destination });
                }
                catch (e) {
                    return (0, tool_base_1.err)(e.message || String(e));
                }
            }
            case "prefab_validate": {
                try {
                    const info = await Editor.Message.request("asset-db", "query-asset-info", args.uuid);
                    const deps = await Editor.Message.request("asset-db", "query-depends", args.uuid).catch(() => []);
                    return (0, tool_base_1.ok)({ success: true, uuid: args.uuid, info, dependencies: deps, valid: !!info });
                }
                catch (e) {
                    return (0, tool_base_1.err)(e.message || String(e));
                }
            }
            case "prefab_revert":
                return this.revertPrefab(args.uuid);
            case "prefab_create_and_replace":
                return this.createAndReplace(args.uuid, args.path);
            case "prefab_open":
                return this.openPrefab(args.uuid, args.path, !!args.force);
            case "prefab_close":
                return this.closePrefab(args.save !== false, args.sceneUuid, !!args.force);
            case "prefab_create_from_spec":
                return this.createFromSpec(args.path, (0, utils_1.parseMaybeJson)(args.spec), (_a = args.autoBindMode) !== null && _a !== void 0 ? _a : "fuzzy");
            default:
                return (0, tool_base_1.err)(`Unknown tool: ${toolName}`);
        }
    }
    async listPrefabs() {
        try {
            const results = await Editor.Message.request("asset-db", "query-assets", {
                pattern: "db://assets/**/*.prefab",
            });
            const prefabs = (results || []).map((a) => ({
                uuid: a.uuid,
                path: a.path || a.url,
                name: a.name,
            }));
            return (0, tool_base_1.ok)({ success: true, prefabs });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async createPrefab(nodeUuid, path) {
        try {
            // 既存Prefabがある場合は警告を返す（上書きダイアログでタイムアウトするため）
            const existing = await this.assetExists(path);
            if (existing) {
                return (0, tool_base_1.err)(`Prefab already exists at "${path}". Use prefab_update instead to update an existing prefab. ` +
                    `Workflow: 1) prefab_instantiate to place in scene, 2) modify properties, 3) prefab_update to save.`);
            }
            const result = await Editor.Message.request("scene", "create-prefab", nodeUuid, path);
            return (0, tool_base_1.ok)({ success: true, nodeUuid, path, result });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async assetExists(path) {
        try {
            const pattern = path.replace(/\.prefab$/, "") + ".*";
            const results = await Editor.Message.request("asset-db", "query-assets", { pattern });
            return (results || []).length > 0;
        }
        catch (_a) {
            try {
                const info = await Editor.Message.request("asset-db", "query-asset-info", path);
                return !!info;
            }
            catch (_b) {
                return false;
            }
        }
    }
    async instantiatePrefab(prefabUuid, parent) {
        try {
            const nodeUuid = await Editor.Message.request("scene", "create-node", {
                parent: parent || undefined,
                assetUuid: prefabUuid,
            });
            // Prefab 編集モード中の場合、ネスト Prefab 情報を記憶
            // prefab_update 時に JSON 後処理で asset/instance/nestedPrefabInstanceRoots を設定
            if (parent) {
                this._pendingNestedPrefabs.push({
                    nodeUuid,
                    prefabAssetUuid: prefabUuid,
                    parentUuid: parent,
                });
            }
            return (0, tool_base_1.ok)({ success: true, nodeUuid, prefabUuid });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async updatePrefab(nodeUuid) {
        try {
            const result = await Editor.Message.request("scene", "apply-prefab", nodeUuid);
            // ネスト Prefab の JSON 後処理
            if (this._pendingNestedPrefabs.length > 0) {
                await this._fixNestedPrefabJson(nodeUuid);
            }
            return (0, tool_base_1.ok)({ success: true, nodeUuid, result });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    /**
     * prefab_update 後に Prefab JSON を後処理して、ネスト Prefab 参照を正しく設定する.
     */
    async _fixNestedPrefabJson(_rootNodeUuid) {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        if (this._pendingNestedPrefabs.length === 0)
            return;
        try {
            // シーンを保存して Prefab JSON を書き出す
            // 現在シーンが untitled (scene-2d) の場合、save-scene はダイアログを出すので
            // safeSaveScene でスキップする。untitled でシーンにインスタンスが居るケースは
            // 本来 prefab_open モードでのみ発生するので save が効く想定だが、
            // テスト等で直接呼ばれた場合の保護として skip する。
            const saved = await (0, scene_tools_1.safeSaveScene)();
            if (!saved) {
                console.warn("[PrefabTools] _fixNestedPrefabJson: save-scene skipped (untitled scene). " +
                    "Nested prefab JSON post-processing may be incomplete.");
                return;
            }
            await new Promise(r => setTimeout(r, 1500));
            // prefab_open で記憶した UUID からファイルパスを取得
            if (!this._currentPrefabUuid)
                return;
            const prefabPath = await Editor.Message.request("asset-db", "query-path", this._currentPrefabUuid);
            if (!prefabPath)
                return;
            if (!fs_1.default.existsSync(prefabPath))
                return;
            const data = JSON.parse(fs_1.default.readFileSync(prefabPath, "utf-8"));
            // 各ネスト Prefab エントリを処理
            for (const entry of this._pendingNestedPrefabs) {
                // fileId でノードを検索（nodeUuid はシーン内 UUID、Prefab JSON 内では fileId）
                let flpNodeIdx = -1;
                for (let i = 0; i < data.length; i++) {
                    if (data[i].__type__ === "cc.PrefabInfo" && data[i].fileId === entry.nodeUuid) {
                        // この PrefabInfo を持つノードを探す
                        for (let j = 0; j < data.length; j++) {
                            if (((_a = data[j]._prefab) === null || _a === void 0 ? void 0 : _a.__id__) === i) {
                                flpNodeIdx = j;
                                break;
                            }
                        }
                        break;
                    }
                }
                // fileId で見つからない場合、ノード名で検索
                if (flpNodeIdx < 0) {
                    // Prefab アセット名を取得
                    const assetInfo = await Editor.Message.request("asset-db", "query-asset-info", entry.prefabAssetUuid);
                    const assetName = ((_b = assetInfo === null || assetInfo === void 0 ? void 0 : assetInfo.name) === null || _b === void 0 ? void 0 : _b.replace(".prefab", "")) || "";
                    for (let i = 0; i < data.length; i++) {
                        if (data[i].__type__ === "cc.Node" && (data[i]._name === assetName || data[i]._name === undefined)) {
                            const prefabIdx = (_c = data[i]._prefab) === null || _c === void 0 ? void 0 : _c.__id__;
                            if (prefabIdx != null && ((_e = (_d = data[prefabIdx]) === null || _d === void 0 ? void 0 : _d.asset) === null || _e === void 0 ? void 0 : _e.__id__) === 0 && !((_f = data[prefabIdx]) === null || _f === void 0 ? void 0 : _f.instance)) {
                                flpNodeIdx = i;
                                break;
                            }
                        }
                    }
                }
                if (flpNodeIdx < 0)
                    continue;
                const prefabInfoIdx = (_g = data[flpNodeIdx]._prefab) === null || _g === void 0 ? void 0 : _g.__id__;
                if (prefabInfoIdx == null)
                    continue;
                // PrefabInfo を修正
                const prefabInfo = data[prefabInfoIdx];
                prefabInfo.root = { __id__: flpNodeIdx };
                prefabInfo.asset = {
                    __uuid__: entry.prefabAssetUuid,
                    __expectedType__: "cc.Prefab",
                };
                // PrefabInstance を追加
                if (!prefabInfo.instance) {
                    const instanceIdx = data.length;
                    data.push({
                        __type__: "cc.PrefabInstance",
                        fileId: crypto_1.default.randomBytes(16).toString("base64").replace(/[+/=]/g, "").substring(0, 22),
                        prefabRootNode: { __id__: 1 }, // Prefab 編集モードのルート
                        mountedChildren: [],
                        mountedComponents: [],
                        propertyOverrides: [],
                        removedComponents: [],
                    });
                    prefabInfo.instance = { __id__: instanceIdx };
                }
                // 子ノード・コンポーネントをクリア（Prefab アセットから復元される）
                data[flpNodeIdx]._children = [];
                data[flpNodeIdx]._components = [];
                // ルートの nestedPrefabInstanceRoots に追加
                const rootPrefabIdx = (_h = data[1]._prefab) === null || _h === void 0 ? void 0 : _h.__id__;
                if (rootPrefabIdx != null) {
                    const rootPrefab = data[rootPrefabIdx];
                    if (!rootPrefab.nestedPrefabInstanceRoots) {
                        rootPrefab.nestedPrefabInstanceRoots = [];
                    }
                    const alreadyNested = rootPrefab.nestedPrefabInstanceRoots.some((r) => (r === null || r === void 0 ? void 0 : r.__id__) === flpNodeIdx);
                    if (!alreadyNested) {
                        rootPrefab.nestedPrefabInstanceRoots.push({ __id__: flpNodeIdx });
                    }
                }
            }
            fs_1.default.writeFileSync(prefabPath, JSON.stringify(data, null, 2), "utf-8");
            this._pendingNestedPrefabs = [];
        }
        catch (e) {
            console.warn("[PrefabTools] _fixNestedPrefabJson failed:", e.message);
        }
    }
    async revertPrefab(nodeUuid) {
        try {
            const result = await Editor.Message.request("scene", "revert-prefab", nodeUuid);
            return (0, tool_base_1.ok)({ success: true, nodeUuid, result });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async getPrefabInfo(uuid) {
        try {
            const info = await Editor.Message.request("asset-db", "query-asset-info", uuid);
            return (0, tool_base_1.ok)({ success: true, info });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async createAndReplace(nodeUuid, path) {
        var _a;
        try {
            // 1. Check if prefab already exists
            const existing = await this.assetExists(path);
            if (existing) {
                return (0, tool_base_1.err)(`Prefab already exists at "${path}". Delete it first or use a different path.`);
            }
            // 2. Get node info (parent, sibling index, transform) before creating prefab
            const nodeInfo = await this.sceneScript("getNodeInfo", [nodeUuid]);
            if (!(nodeInfo === null || nodeInfo === void 0 ? void 0 : nodeInfo.success)) {
                return (0, tool_base_1.err)(`Node ${nodeUuid} not found`);
            }
            const parentUuid = (_a = nodeInfo.data) === null || _a === void 0 ? void 0 : _a.parent;
            // 3. Create prefab from the node
            const prefabAssetUuid = await Editor.Message.request("scene", "create-prefab", nodeUuid, path);
            if (!prefabAssetUuid) {
                return (0, tool_base_1.err)("create-prefab returned no asset UUID");
            }
            // 4. Delete the original node
            await Editor.Message.request("scene", "remove-node", { uuid: nodeUuid });
            // 5. Instantiate the prefab at the same parent
            const newNodeUuid = await Editor.Message.request("scene", "create-node", {
                parent: parentUuid || undefined,
                assetUuid: prefabAssetUuid,
            });
            return (0, tool_base_1.ok)({
                success: true,
                prefabAssetUuid,
                prefabPath: path,
                originalNodeUuid: nodeUuid,
                newInstanceUuid: newNodeUuid,
            });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async openPrefab(uuid, path, force = false) {
        try {
            // Prefab を開くときも内部的にシーン切替が発生するので dirty untitled チェック
            await (0, scene_tools_1.ensureSceneSafeToSwitch)(force);
            // Resolve UUID from path if needed
            let assetUuid = uuid;
            if (!assetUuid && path) {
                const info = await Editor.Message.request("asset-db", "query-asset-info", path);
                assetUuid = info === null || info === void 0 ? void 0 : info.uuid;
            }
            if (!assetUuid) {
                return (0, tool_base_1.err)("Either uuid or path is required");
            }
            // Open prefab in editing mode (equivalent to double-click)
            await Editor.Message.request("asset-db", "open-asset", assetUuid);
            // Wait for prefab editing mode to initialize
            await new Promise(r => setTimeout(r, 1000));
            this._currentPrefabUuid = assetUuid;
            this._pendingNestedPrefabs = [];
            return (0, tool_base_1.ok)({ success: true, uuid: assetUuid, mode: "prefab-edit" });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async closePrefab(save, sceneUuid, force = false) {
        try {
            // 1. Save prefab if requested
            // prefab edit モード中は "current scene" = 編集中 Prefab なので save-scene は Prefab を保存する。
            // ただし untitled フォールバックに当たった場合はダイアログ回避のためスキップする。
            if (save) {
                await (0, scene_tools_1.safeSaveScene)();
                await new Promise(r => setTimeout(r, 500));
            }
            // 2. Determine which scene to return to
            let targetScene = sceneUuid;
            if (!targetScene) {
                // Try project's start scene
                try {
                    targetScene = await Editor.Profile.getConfig("preview", "general.start_scene", "local");
                }
                catch ( /* ignore */_a) { /* ignore */ }
                // Fallback to first scene
                if (!targetScene || targetScene === "current_scene") {
                    const scenes = await Editor.Message.request("asset-db", "query-assets", {
                        ccType: "cc.SceneAsset",
                        pattern: "db://assets/**/*",
                    });
                    if (Array.isArray(scenes) && scenes.length > 0) {
                        targetScene = scenes[0].uuid;
                    }
                }
            }
            // 3. Open the scene
            if (targetScene) {
                // prefab edit モードから戻る遷移もダイアログが出うる
                await (0, scene_tools_1.ensureSceneSafeToSwitch)(force);
                await Editor.Message.request("scene", "open-scene", targetScene);
                await new Promise(r => setTimeout(r, 1000));
            }
            return (0, tool_base_1.ok)({ success: true, returnedToScene: targetScene });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    async createFromSpec(prefabPath, spec, autoBindMode) {
        var _a;
        try {
            // 1. 既存 Prefab チェック
            const existing = await this.assetExists(prefabPath);
            if (existing) {
                return (0, tool_base_1.err)(`Prefab already exists at "${prefabPath}". Delete it first or use a different path.`);
            }
            // 2. シーンの最初の cc.Node UUID を取得（Scene UUID ではなく Canvas 等）
            const hier = await this.sceneScript("getSceneHierarchy", [false]);
            const hierarchy = (hier === null || hier === void 0 ? void 0 : hier.hierarchy) || [];
            const firstNode = hierarchy[0];
            if (!(firstNode === null || firstNode === void 0 ? void 0 : firstNode.uuid))
                return (0, tool_base_1.err)("Could not find a node in the current scene to use as parent");
            const parentUuid = firstNode.uuid;
            // 3. ノードツリーを構築
            const autoBind = spec.autoBind;
            const cleanSpec = Object.assign({}, spec);
            delete cleanSpec.autoBind;
            const treeResult = await this.sceneScript("buildNodeTree", [parentUuid, cleanSpec]);
            if (!(treeResult === null || treeResult === void 0 ? void 0 : treeResult.success))
                return (0, tool_base_1.err)((treeResult === null || treeResult === void 0 ? void 0 : treeResult.error) || "buildNodeTree failed");
            const nodeUuid = (_a = treeResult.data) === null || _a === void 0 ? void 0 : _a.uuid;
            if (!nodeUuid)
                return (0, tool_base_1.err)("buildNodeTree returned no root node UUID");
            // 4. フォント・SpriteFrame を Editor API 経由で設定（アセット依存追跡のため）
            await this._applyDefaultAssets(nodeUuid);
            // 5. autoBind 実行 (旧4)
            let autoBindResult = null;
            if (autoBind) {
                if (!this._componentTools) {
                    return (0, tool_base_1.err)("autoBind requires ComponentTools dependency (internal configuration error)");
                }
                const bindToolResult = await this._componentTools.execute("component_auto_bind", {
                    uuid: nodeUuid,
                    componentType: autoBind,
                    force: false,
                    mode: autoBindMode,
                });
                try {
                    autoBindResult = JSON.parse(bindToolResult.content[0].text);
                }
                catch (_b) {
                    autoBindResult = bindToolResult;
                }
            }
            // 6. Prefab 作成
            const prefabAssetUuid = await Editor.Message.request("scene", "create-prefab", nodeUuid, prefabPath);
            if (!prefabAssetUuid) {
                await Editor.Message.request("scene", "remove-node", { uuid: nodeUuid });
                return (0, tool_base_1.err)("create-prefab returned no asset UUID");
            }
            // 7. 一時ノードを削除
            await Editor.Message.request("scene", "remove-node", { uuid: nodeUuid });
            return (0, tool_base_1.ok)({
                success: true,
                prefabAssetUuid,
                path: prefabPath,
                nodeTree: treeResult.data,
                autoBind: autoBindResult,
            });
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
    /**
     * buildNodeTree で作成したノードツリーの Label にプロジェクトフォントを設定する。
     * Editor API (scene:set-property) 経由で設定することでアセット依存が正しく追跡される。
     */
    async _applyDefaultAssets(rootUuid) {
        var _a, _b;
        // プロジェクトのデフォルトフォントを検索（resources/fonts/ 配下の TTFFont）
        let fontUuid = null;
        try {
            const assets = await Editor.Message.request("asset-db", "query-assets", {
                pattern: "db://assets/resources/fonts/**",
                ccType: "cc.TTFFont",
            });
            if (Array.isArray(assets) && assets.length > 0) {
                fontUuid = assets[0].uuid;
            }
        }
        catch ( /* ignore */_c) { /* ignore */ }
        if (!fontUuid)
            return;
        // 全子孫ノードを取得
        const descendants = await this.sceneScript("getAllDescendants", [rootUuid]);
        if (!(descendants === null || descendants === void 0 ? void 0 : descendants.success))
            return;
        const allNodes = [{ uuid: rootUuid, name: "root" }, ...descendants.data];
        for (const node of allNodes) {
            try {
                const nodeDump = await Editor.Message.request("scene", "query-node", node.uuid);
                if (!nodeDump)
                    continue;
                const comps = nodeDump.__comps__ || [];
                for (let i = 0; i < comps.length; i++) {
                    const compType = comps[i].type || "";
                    // Label にフォント設定
                    if (compType === "cc.Label") {
                        const fontDump = (_a = comps[i].value) === null || _a === void 0 ? void 0 : _a.font;
                        if (!((_b = fontDump === null || fontDump === void 0 ? void 0 : fontDump.value) === null || _b === void 0 ? void 0 : _b.uuid)) {
                            await Editor.Message.request("scene", "set-property", {
                                uuid: node.uuid,
                                path: `__comps__.${i}.font`,
                                dump: { type: "cc.TTFFont", value: { uuid: fontUuid } },
                            });
                        }
                    }
                }
            }
            catch ( /* skip nodes that can't be queried */_d) { /* skip nodes that can't be queried */ }
        }
    }
    async sceneScript(method, args) {
        return Editor.Message.request("scene", "execute-scene-script", {
            name: "cocos-creator-mcp",
            method,
            args,
        });
    }
}
exports.PrefabTools = PrefabTools;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicHJlZmFiLXRvb2xzLmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vc291cmNlL3Rvb2xzL3ByZWZhYi10b29scy50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiOzs7Ozs7QUFDQSw0Q0FBdUM7QUFDdkMsK0NBQXVFO0FBQ3ZFLG9DQUEwQztBQUUxQyw0Q0FBb0I7QUFFcEIsb0RBQTRCO0FBRTVCLE1BQU0sUUFBUSxHQUFHLG1CQUFtQixDQUFDO0FBU3JDLE1BQWEsV0FBVztJQU9wQixZQUFZLGNBQStCO1FBTmxDLGlCQUFZLEdBQUcsUUFBUSxDQUFDO1FBQ3pCLDBCQUFxQixHQUF3QixFQUFFLENBQUM7UUFDeEQsd0NBQXdDO1FBQ2hDLHVCQUFrQixHQUFrQixJQUFJLENBQUM7UUFJN0MsSUFBSSxDQUFDLGVBQWUsR0FBRyxjQUFjLGFBQWQsY0FBYyxjQUFkLGNBQWMsR0FBSSxJQUFJLENBQUM7SUFDbEQsQ0FBQztJQUVELFFBQVE7UUFDSixPQUFPO1lBQ0g7Z0JBQ0ksSUFBSSxFQUFFLGFBQWE7Z0JBQ25CLFdBQVcsRUFBRSx1Q0FBdUM7Z0JBQ3BELFdBQVcsRUFBRTtvQkFDVCxJQUFJLEVBQUUsUUFBUTtvQkFDZCxVQUFVLEVBQUUsRUFBRTtpQkFDakI7YUFDSjtZQUNEO2dCQUNJLElBQUksRUFBRSxlQUFlO2dCQUNyQixXQUFXLEVBQUUsb0ZBQW9GO2dCQUNqRyxXQUFXLEVBQUU7b0JBQ1QsSUFBSSxFQUFFLFFBQVE7b0JBQ2QsVUFBVSxFQUFFO3dCQUNSLElBQUksRUFBRSxFQUFFLElBQUksRUFBRSxRQUFRLEVBQUUsV0FBVyxFQUFFLGlDQUFpQyxFQUFFO3dCQUN4RSxJQUFJLEVBQUUsRUFBRSxJQUFJLEVBQUUsUUFBUSxFQUFFLFdBQVcsRUFBRSx3RUFBd0UsRUFBRTtxQkFDbEg7b0JBQ0QsUUFBUSxFQUFFLENBQUMsTUFBTSxFQUFFLE1BQU0sQ0FBQztpQkFDN0I7YUFDSjtZQUNEO2dCQUNJLElBQUksRUFBRSxvQkFBb0I7Z0JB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Z0JBQ0wsQ0FBQztZQUNMLENBQUM7WUFBQyxRQUFRLHNDQUFzQyxJQUF4QyxDQUFDLENBQUMsc0NBQXNDLENBQUMsQ0FBQztRQUN0RCxDQUFDO0lBQ0wsQ0FBQztJQUVPLEtBQUssQ0FBQyxXQUFXLENBQUMsTUFBYyxFQUFFLElBQVc7UUFDakQsT0FBTyxNQUFNLENBQUMsT0FBTyxDQUFDLE9BQU8sQ0FBQyxPQUFPLEVBQUUsc0JBQXNCLEVBQUU7WUFDM0QsSUFBSSxFQUFFLG1CQUFtQjtZQUN6QixNQUFNO1lBQ04sSUFBSTtTQUNQLENBQUMsQ0FBQztJQUNQLENBQUM7Q0FDSjtBQXJwQkQsa0NBcXBCQyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IFRvb2xDYXRlZ29yeSwgVG9vbERlZmluaXRpb24sIFRvb2xSZXN1bHQgfSBmcm9tIFwiLi4vdHlwZXNcIjtcbmltcG9ydCB7IG9rLCBlcnIgfSBmcm9tIFwiLi4vdG9vbC1iYXNlXCI7XG5pbXBvcnQgeyBlbnN1cmVTY2VuZVNhZmVUb1N3aXRjaCwgc2FmZVNhdmVTY2VuZSB9IGZyb20gXCIuL3NjZW5lLXRvb2xzXCI7XG5pbXBvcnQgeyBwYXJzZU1heWJlSnNvbiB9IGZyb20gXCIuLi91dGlsc1wiO1xuaW1wb3J0IHR5cGUgeyBDb21wb25lbnRUb29scyB9IGZyb20gXCIuL2NvbXBvbmVudC10b29sc1wiO1xuaW1wb3J0IGZzIGZyb20gXCJmc1wiO1xuaW1wb3J0IHBhdGggZnJvbSBcInBhdGhcIjtcbmltcG9ydCBjcnlwdG8gZnJvbSBcImNyeXB0b1wiO1xuXG5jb25zdCBFWFRfTkFNRSA9IFwiY29jb3MtY3JlYXRvci1tY3BcIjtcblxuLyoqIHByZWZhYl9pbnN0YW50aWF0ZSDjgafphY3nva7jgZfjgZ/jg43jgrnjg4ggUHJlZmFiIOaDheWgseOCkuiomOaGtiAqL1xuaW50ZXJmYWNlIE5lc3RlZFByZWZhYkVudHJ5IHtcbiAgICBub2RlVXVpZDogc3RyaW5nO1xuICAgIHByZWZhYkFzc2V0VXVpZDogc3RyaW5nO1xuICAgIHBhcmVudFV1aWQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGNsYXNzIFByZWZhYlRvb2xzIGltcGxlbWVudHMgVG9vbENhdGVnb3J5IHtcbiAgICByZWFkb25seSBjYXRlZ29yeU5hbWUgPSBcInByZWZhYlwiO1xuICAgIHByaXZhdGUgX3BlbmRpbmdOZXN0ZWRQcmVmYWJzOiBOZXN0ZWRQcmVmYWJFbnRyeVtdID0gW107XG4gICAgLyoqIHByZWZhYl9vcGVuIOOBp+mWi+OBhOOBnyBQcmVmYWIg44Ki44K744OD44OIIFVVSUQgKi9cbiAgICBwcml2YXRlIF9jdXJyZW50UHJlZmFiVXVpZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gICAgcHJpdmF0ZSBfY29tcG9uZW50VG9vbHM6IENvbXBvbmVudFRvb2xzIHwgbnVsbDtcblxuICAgIGNvbnN0cnVjdG9yKGNvbXBvbmVudFRvb2xzPzogQ29tcG9uZW50VG9vbHMpIHtcbiAgICAgICAgdGhpcy5fY29tcG9uZW50VG9vbHMgPSBjb21wb25lbnRUb29scyA/PyBudWxsO1xuICAgIH1cblxuICAgIGdldFRvb2xzKCk6IFRvb2xEZWZpbml0aW9uW10ge1xuICAgICAgICByZXR1cm4gW1xuICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIG5hbWU6IFwicHJlZmFiX2xpc3RcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJMaXN0IGFsbCBwcmVmYWIgZmlsZXMgaW4gdGhlIHByb2plY3QuXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHtcbiAgICAgICAgICAgICAgICAgICAgdHlwZTogXCJvYmplY3RcIixcbiAgICAgICAgICAgICAgICAgICAgcHJvcGVydGllczoge30sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJwcmVmYWJfY3JlYXRlXCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiQ3JlYXRlIGEgcHJlZmFiIGZyb20gYW4gZXhpc3Rpbmcgbm9kZSBpbiB0aGUgc2NlbmUuIFRoZSBub2RlIHJlbWFpbnMgaW4gdGhlIHNjZW5lLlwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7XG4gICAgICAgICAgICAgICAgICAgIHR5cGU6IFwib2JqZWN0XCIsXG4gICAgICAgICAgICAgICAgICAgIHByb3BlcnRpZXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHV1aWQ6IHsgdHlwZTogXCJzdHJpbmdcIiwgZGVzY3JpcHRpb246IFwiTm9kZSBVVUlEIHRvIGNyZWF0ZSBwcmVmYWIgZnJvbVwiIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICBwYXRoOiB7IHR5cGU6IFwic3RyaW5nXCIsIGRlc2NyaXB0aW9uOiBcImRiOi8vIHBhdGggZm9yIHRoZSBwcmVmYWIgKGUuZy4gJ2RiOi8vYXNzZXRzL3ByZWZhYnMvTXlQcmVmYWIucHJlZmFiJylcIiB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICByZXF1aXJlZDogW1widXVpZFwiLCBcInBhdGhcIl0sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJwcmVmYWJfaW5zdGFudGlhdGVcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJJbnN0YW50aWF0ZSBhIHByZWZhYiBpbnRvIHRoZSBzY2VuZS5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYToge1xuICAgICAgICAgICAgICAgICAgICB0eXBlOiBcIm9iamVjdFwiLFxuICAgICAgICAgICAgICAgICAgICBwcm9wZXJ0aWVzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBwcmVmYWJVdWlkOiB7IHR5cGU6IFwic3RyaW5nXCIsIGRlc2NyaXB0aW9uOiBcIlByZWZhYiBhc3NldCBVVUlEXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgIHBhcmVudDogeyB0eXBlOiBcInN0cmluZ1wiLCBkZXNjcmlwdGlvbjogXCJQYXJlbnQgbm9kZSBVVUlEIChvcHRpb25hbCwgZGVmYXVsdHMgdG8gc2NlbmUgcm9vdClcIiB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICByZXF1aXJlZDogW1wicHJlZmFiVXVpZFwiXSxcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInByZWZhYl9nZXRfaW5mb1wiLFxuICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIkdldCBpbmZvcm1hdGlvbiBhYm91dCBhIHByZWZhYiBhc3NldCAobmFtZSwgcGF0aCwgVVVJRCkuXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHtcbiAgICAgICAgICAgICAgICAgICAgdHlwZTogXCJvYmplY3RcIixcbiAgICAgICAgICAgICAgICAgICAgcHJvcGVydGllczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgdXVpZDogeyB0eXBlOiBcInN0cmluZ1wiLCBkZXNjcmlwdGlvbjogXCJQcmVmYWIgYXNzZXQgVVVJRFwiIH0sXG4gICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgIHJlcXVpcmVkOiBbXCJ1dWlkXCJdLFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIG5hbWU6IFwicHJlZmFiX3VwZGF0ZVwiLFxuICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIlVwZGF0ZSAocmUtc2F2ZSkgYSBwcmVmYWIgZnJvbSBpdHMgaW5zdGFuY2Ugbm9kZSBpbiB0aGUgc2NlbmUuXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHtcbiAgICAgICAgICAgICAgICAgICAgdHlwZTogXCJvYmplY3RcIixcbiAgICAgICAgICAgICAgICAgICAgcHJvcGVydGllczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgdXVpZDogeyB0eXBlOiBcInN0cmluZ1wiLCBkZXNjcmlwdGlvbjogXCJOb2RlIFVVSUQgb2YgdGhlIHByZWZhYiBpbnN0YW5jZSBpbiB0aGUgc2NlbmVcIiB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICByZXF1aXJlZDogW1widXVpZFwiXSxcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInByZWZhYl9kdXBsaWNhdGVcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJEdXBsaWNhdGUgYSBwcmVmYWIgYXNzZXQgdG8gYSBuZXcgcGF0aC5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYToge1xuICAgICAgICAgICAgICAgICAgICB0eXBlOiBcIm9iamVjdFwiLFxuICAgICAgICAgICAgICAgICAgICBwcm9wZXJ0aWVzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBzb3VyY2U6IHsgdHlwZTogXCJzdHJpbmdcIiwgZGVzY3JpcHRpb246IFwiU291cmNlIHByZWZhYiBkYjovLyBwYXRoXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgIGRlc3RpbmF0aW9uOiB7IHR5cGU6IFwic3RyaW5nXCIsIGRlc2NyaXB0aW9uOiBcIkRlc3RpbmF0aW9uIGRiOi8vIHBhdGhcIiB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICByZXF1aXJlZDogW1wic291cmNlXCIsIFwiZGVzdGluYXRpb25cIl0sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJwcmVmYWJfdmFsaWRhdGVcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJWYWxpZGF0ZSBhIHByZWZhYiBmb3IgbWlzc2luZyByZWZlcmVuY2VzIG9yIGJyb2tlbiBsaW5rcy5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYToge1xuICAgICAgICAgICAgICAgICAgICB0eXBlOiBcIm9iamVjdFwiLFxuICAgICAgICAgICAgICAgICAgICBwcm9wZXJ0aWVzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICB1dWlkOiB7IHR5cGU6IFwic3RyaW5nXCIsIGRlc2NyaXB0aW9uOiBcIlByZWZhYiBhc3NldCBVVUlEXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICAgICAgcmVxdWlyZWQ6IFtcInV1aWRcIl0sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJwcmVmYWJfcmV2ZXJ0XCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiUmV2ZXJ0IGEgcHJlZmFiIGluc3RhbmNlIG5vZGUgdG8gaXRzIG9yaWdpbmFsIHByZWZhYiBzdGF0ZS5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYToge1xuICAgICAgICAgICAgICAgICAgICB0eXBlOiBcIm9iamVjdFwiLFxuICAgICAgICAgICAgICAgICAgICBwcm9wZXJ0aWVzOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICB1dWlkOiB7IHR5cGU6IFwic3RyaW5nXCIsIGRlc2NyaXB0aW9uOiBcIk5vZGUgVVVJRCBvZiB0aGUgcHJlZmFiIGluc3RhbmNlXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICAgICAgcmVxdWlyZWQ6IFtcInV1aWRcIl0sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJwcmVmYWJfY3JlYXRlX2FuZF9yZXBsYWNlXCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiQ3JlYXRlIGEgcHJlZmFiIGZyb20gYSBub2RlIEFORCByZXBsYWNlIHRoZSBvcmlnaW5hbCBub2RlIHdpdGggYSBwcmVmYWIgaW5zdGFuY2UuIFRoaXMgaXMgdGhlIHJlY29tbWVuZGVkIHdheSB0byBleHRyYWN0IGEgbmVzdGVkIHByZWZhYiDigJQgb25lIGNvbW1hbmQgaW5zdGVhZCBvZiBjcmVhdGUg4oaSIGRlbGV0ZSDihpIgaW5zdGFudGlhdGUuXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHtcbiAgICAgICAgICAgICAgICAgICAgdHlwZTogXCJvYmplY3RcIixcbiAgICAgICAgICAgICAgICAgICAgcHJvcGVydGllczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgdXVpZDogeyB0eXBlOiBcInN0cmluZ1wiLCBkZXNjcmlwdGlvbjogXCJOb2RlIFVVSUQgdG8gY3JlYXRlIHByZWZhYiBmcm9tXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgIHBhdGg6IHsgdHlwZTogXCJzdHJpbmdcIiwgZGVzY3JpcHRpb246IFwiZGI6Ly8gcGF0aCBmb3IgdGhlIHByZWZhYiAoZS5nLiAnZGI6Ly9hc3NldHMvcHJlZmFicy9NeVByZWZhYi5wcmVmYWInKVwiIH0sXG4gICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgIHJlcXVpcmVkOiBbXCJ1dWlkXCIsIFwicGF0aFwiXSxcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInByZWZhYl9vcGVuXCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiT3BlbiBhIHByZWZhYiBpbiBlZGl0aW5nIG1vZGUuIEVxdWl2YWxlbnQgdG8gZG91YmxlLWNsaWNraW5nIHRoZSBwcmVmYWIgaW4gQ29jb3NDcmVhdG9yLiBSZXR1cm5zIGFuIGVycm9yIGlmIHRoZSBjdXJyZW50IHNjZW5lIGlzIGRpcnR5IGFuZCB1bnRpdGxlZCAodG8gYXZvaWQgbW9kYWwgc2F2ZSBkaWFsb2cpOyBwYXNzIGZvcmNlPXRydWUgdG8gYnlwYXNzLlwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7XG4gICAgICAgICAgICAgICAgICAgIHR5cGU6IFwib2JqZWN0XCIsXG4gICAgICAgICAgICAgICAgICAgIHByb3BlcnRpZXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHV1aWQ6IHsgdHlwZTogXCJzdHJpbmdcIiwgZGVzY3JpcHRpb246IFwiUHJlZmFiIGFzc2V0IFVVSURcIiB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgcGF0aDogeyB0eXBlOiBcInN0cmluZ1wiLCBkZXNjcmlwdGlvbjogXCJQcmVmYWIgZGI6Ly8gcGF0aCAoYWx0ZXJuYXRpdmUgdG8gdXVpZClcIiB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgZm9yY2U6IHsgdHlwZTogXCJib29sZWFuXCIsIGRlc2NyaXB0aW9uOiBcIlNraXAgZGlydHktc2NlbmUgcHJlZmxpZ2h0IGNoZWNrIChtYXkgdHJpZ2dlciBtb2RhbCBzYXZlIGRpYWxvZylcIiB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIG5hbWU6IFwicHJlZmFiX2Nsb3NlXCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiU2F2ZSBhbmQgY2xvc2UgdGhlIGN1cnJlbnQgcHJlZmFiIGVkaXRpbmcgbW9kZSwgdGhlbiByZXR1cm4gdG8gdGhlIG1haW4gc2NlbmUuIFJldHVybnMgYW4gZXJyb3IgaWYgdGhlIGN1cnJlbnQgcHJlZmFiIGlzIGRpcnR5IGFuZCB1bnRpdGxlZCAodG8gYXZvaWQgbW9kYWwgc2F2ZSBkaWFsb2cpOyBwYXNzIGZvcmNlPXRydWUgdG8gYnlwYXNzLlwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7XG4gICAgICAgICAgICAgICAgICAgIHR5cGU6IFwib2JqZWN0XCIsXG4gICAgICAgICAgICAgICAgICAgIHByb3BlcnRpZXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHNhdmU6IHsgdHlwZTogXCJib29sZWFuXCIsIGRlc2NyaXB0aW9uOiBcIlNhdmUgcHJlZmFiIGJlZm9yZSBjbG9zaW5nIChkZWZhdWx0IHRydWUpXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgIHNjZW5lVXVpZDogeyB0eXBlOiBcInN0cmluZ1wiLCBkZXNjcmlwdGlvbjogXCJTY2VuZSBVVUlEIHRvIHJldHVybiB0byAoZGVmYXVsdDogcHJvamVjdCdzIHN0YXJ0IHNjZW5lIG9yIGZpcnN0IHNjZW5lKVwiIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICBmb3JjZTogeyB0eXBlOiBcImJvb2xlYW5cIiwgZGVzY3JpcHRpb246IFwiU2tpcCBkaXJ0eS1zY2VuZSBwcmVmbGlnaHQgY2hlY2sgKG1heSB0cmlnZ2VyIG1vZGFsIHNhdmUgZGlhbG9nKVwiIH0sXG4gICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJwcmVmYWJfY3JlYXRlX2Zyb21fc3BlY1wiLFxuICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIkNyZWF0ZSBhIHByZWZhYiBmcm9tIGEgSlNPTiBzcGVjIGluIG9uZSBjYWxsLiBDb21iaW5lcyBub2RlX2NyZWF0ZV90cmVlICsgY29tcG9uZW50X2F1dG9fYmluZCArIHByZWZhYl9jcmVhdGUgaW50byBhIHNpbmdsZSBvcGVyYXRpb24uIFNwZWMgZXh0ZW5kcyBub2RlX2NyZWF0ZV90cmVlIGZvcm1hdCB3aXRoIG9wdGlvbmFsIGF1dG9CaW5kIGZpZWxkLiBFeGFtcGxlOiB7IG5hbWU6ICdNeVBvcHVwJywgY29tcG9uZW50czogWydjYy5VSVRyYW5zZm9ybScsICdNeVBvcHVwVmlldyddLCBhdXRvQmluZDogJ015UG9wdXBWaWV3JywgY2hpbGRyZW46IFt7IG5hbWU6ICdDbG9zZUJ1dHRvbicsIGNvbXBvbmVudHM6IFsnY2MuQnV0dG9uJ10gfV0gfVwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7XG4gICAgICAgICAgICAgICAgICAgIHR5cGU6IFwib2JqZWN0XCIsXG4gICAgICAgICAgICAgICAgICAgIHByb3BlcnRpZXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHBhdGg6IHsgdHlwZTogXCJzdHJpbmdcIiwgZGVzY3JpcHRpb246IFwiZGI6Ly8gcGF0aCBmb3IgdGhlIHByZWZhYiAoZS5nLiAnZGI6Ly9hc3NldHMvcHJlZmFicy9NeVByZWZhYi5wcmVmYWInKVwiIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICBzcGVjOiB7IGRlc2NyaXB0aW9uOiBcIk5vZGUgdHJlZSBzcGVjaWZpY2F0aW9uIHdpdGggb3B0aW9uYWwgYXV0b0JpbmQgZmllbGQgKHN0cmluZyBmb3IgY29tcG9uZW50IHR5cGUgdG8gYXV0by1iaW5kKVwiIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICBhdXRvQmluZE1vZGU6IHsgdHlwZTogXCJzdHJpbmdcIiwgZW51bTogW1wiZnV6enlcIiwgXCJzdHJpY3RcIl0sIGRlc2NyaXB0aW9uOiBcIkF1dG8tYmluZCBtYXRjaGluZyBtb2RlIChkZWZhdWx0OiBmdXp6eSlcIiB9LFxuICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICByZXF1aXJlZDogW1wicGF0aFwiLCBcInNwZWNcIl0sXG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgIF07XG4gICAgfVxuXG4gICAgYXN5bmMgZXhlY3V0ZSh0b29sTmFtZTogc3RyaW5nLCBhcmdzOiBSZWNvcmQ8c3RyaW5nLCBhbnk+KTogUHJvbWlzZTxUb29sUmVzdWx0PiB7XG4gICAgICAgIHN3aXRjaCAodG9vbE5hbWUpIHtcbiAgICAgICAgICAgIGNhc2UgXCJwcmVmYWJfbGlzdFwiOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmxpc3RQcmVmYWJzKCk7XG4gICAgICAgICAgICBjYXNlIFwicHJlZmFiX2NyZWF0ZVwiOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmNyZWF0ZVByZWZhYihhcmdzLnV1aWQsIGFyZ3MucGF0aCk7XG4gICAgICAgICAgICBjYXNlIFwicHJlZmFiX2luc3RhbnRpYXRlXCI6XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRoaXMuaW5zdGFudGlhdGVQcmVmYWIoYXJncy5wcmVmYWJVdWlkLCBhcmdzLnBhcmVudCk7XG4gICAgICAgICAgICBjYXNlIFwicHJlZmFiX2dldF9pbmZvXCI6XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRoaXMuZ2V0UHJlZmFiSW5mbyhhcmdzLnV1aWQpO1xuICAgICAgICAgICAgY2FzZSBcInByZWZhYl91cGRhdGVcIjpcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy51cGRhdGVQcmVmYWIoYXJncy51dWlkKTtcbiAgICAgICAgICAgIGNhc2UgXCJwcmVmYWJfZHVwbGljYXRlXCI6IHtcbiAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwiYXNzZXQtZGJcIiwgXCJjb3B5LWFzc2V0XCIsIGFyZ3Muc291cmNlLCBhcmdzLmRlc3RpbmF0aW9uKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgc291cmNlOiBhcmdzLnNvdXJjZSwgZGVzdGluYXRpb246IGFyZ3MuZGVzdGluYXRpb24gfSk7XG4gICAgICAgICAgICAgICAgfSBjYXRjaCAoZTogYW55KSB7IHJldHVybiBlcnIoZS5tZXNzYWdlIHx8IFN0cmluZyhlKSk7IH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNhc2UgXCJwcmVmYWJfdmFsaWRhdGVcIjoge1xuICAgICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGluZm8gPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1hc3NldC1pbmZvXCIsIGFyZ3MudXVpZCk7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGRlcHMgPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1kZXBlbmRzXCIsIGFyZ3MudXVpZCkuY2F0Y2goKCkgPT4gW10pO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCB1dWlkOiBhcmdzLnV1aWQsIGluZm8sIGRlcGVuZGVuY2llczogZGVwcywgdmFsaWQ6ICEhaW5mbyB9KTtcbiAgICAgICAgICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHsgcmV0dXJuIGVycihlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpKTsgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY2FzZSBcInByZWZhYl9yZXZlcnRcIjpcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5yZXZlcnRQcmVmYWIoYXJncy51dWlkKTtcbiAgICAgICAgICAgIGNhc2UgXCJwcmVmYWJfY3JlYXRlX2FuZF9yZXBsYWNlXCI6XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRoaXMuY3JlYXRlQW5kUmVwbGFjZShhcmdzLnV1aWQsIGFyZ3MucGF0aCk7XG4gICAgICAgICAgICBjYXNlIFwicHJlZmFiX29wZW5cIjpcbiAgICAgICAgICAgICAgICByZXR1cm4gdGhpcy5vcGVuUHJlZmFiKGFyZ3MudXVpZCwgYXJncy5wYXRoLCAhIWFyZ3MuZm9yY2UpO1xuICAgICAgICAgICAgY2FzZSBcInByZWZhYl9jbG9zZVwiOlxuICAgICAgICAgICAgICAgIHJldHVybiB0aGlzLmNsb3NlUHJlZmFiKGFyZ3Muc2F2ZSAhPT0gZmFsc2UsIGFyZ3Muc2NlbmVVdWlkLCAhIWFyZ3MuZm9yY2UpO1xuICAgICAgICAgICAgY2FzZSBcInByZWZhYl9jcmVhdGVfZnJvbV9zcGVjXCI6XG4gICAgICAgICAgICAgICAgcmV0dXJuIHRoaXMuY3JlYXRlRnJvbVNwZWMoYXJncy5wYXRoLCBwYXJzZU1heWJlSnNvbihhcmdzLnNwZWMpLCBhcmdzLmF1dG9CaW5kTW9kZSA/PyBcImZ1enp5XCIpO1xuICAgICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgICAgICByZXR1cm4gZXJyKGBVbmtub3duIHRvb2w6ICR7dG9vbE5hbWV9YCk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGxpc3RQcmVmYWJzKCk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgcmVzdWx0cyA9IGF3YWl0IEVkaXRvci5NZXNzYWdlLnJlcXVlc3QoXCJhc3NldC1kYlwiLCBcInF1ZXJ5LWFzc2V0c1wiLCB7XG4gICAgICAgICAgICAgICAgcGF0dGVybjogXCJkYjovL2Fzc2V0cy8qKi8qLnByZWZhYlwiLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICBjb25zdCBwcmVmYWJzID0gKHJlc3VsdHMgfHwgW10pLm1hcCgoYTogYW55KSA9PiAoe1xuICAgICAgICAgICAgICAgIHV1aWQ6IGEudXVpZCxcbiAgICAgICAgICAgICAgICBwYXRoOiBhLnBhdGggfHwgYS51cmwsXG4gICAgICAgICAgICAgICAgbmFtZTogYS5uYW1lLFxuICAgICAgICAgICAgfSkpO1xuICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgcHJlZmFicyB9KTtcbiAgICAgICAgfSBjYXRjaCAoZTogYW55KSB7XG4gICAgICAgICAgICByZXR1cm4gZXJyKGUubWVzc2FnZSB8fCBTdHJpbmcoZSkpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBjcmVhdGVQcmVmYWIobm9kZVV1aWQ6IHN0cmluZywgcGF0aDogc3RyaW5nKTogUHJvbWlzZTxUb29sUmVzdWx0PiB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICAvLyDml6LlrZhQcmVmYWLjgYzjgYLjgovloLTlkIjjga/orablkYrjgpLov5TjgZnvvIjkuIrmm7jjgY3jg4DjgqTjgqLjg63jgrDjgafjgr/jgqTjg6DjgqLjgqbjg4jjgZnjgovjgZ/jgoHvvIlcbiAgICAgICAgICAgIGNvbnN0IGV4aXN0aW5nID0gYXdhaXQgdGhpcy5hc3NldEV4aXN0cyhwYXRoKTtcbiAgICAgICAgICAgIGlmIChleGlzdGluZykge1xuICAgICAgICAgICAgICAgIHJldHVybiBlcnIoXG4gICAgICAgICAgICAgICAgICAgIGBQcmVmYWIgYWxyZWFkeSBleGlzdHMgYXQgXCIke3BhdGh9XCIuIFVzZSBwcmVmYWJfdXBkYXRlIGluc3RlYWQgdG8gdXBkYXRlIGFuIGV4aXN0aW5nIHByZWZhYi4gYCArXG4gICAgICAgICAgICAgICAgICAgIGBXb3JrZmxvdzogMSkgcHJlZmFiX2luc3RhbnRpYXRlIHRvIHBsYWNlIGluIHNjZW5lLCAyKSBtb2RpZnkgcHJvcGVydGllcywgMykgcHJlZmFiX3VwZGF0ZSB0byBzYXZlLmBcbiAgICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwiY3JlYXRlLXByZWZhYlwiLCBub2RlVXVpZCwgcGF0aCk7XG4gICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCBub2RlVXVpZCwgcGF0aCwgcmVzdWx0IH0pO1xuICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgIHJldHVybiBlcnIoZS5tZXNzYWdlIHx8IFN0cmluZyhlKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGFzc2V0RXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgcGF0dGVybiA9IHBhdGgucmVwbGFjZSgvXFwucHJlZmFiJC8sIFwiXCIpICsgXCIuKlwiO1xuICAgICAgICAgICAgY29uc3QgcmVzdWx0cyA9IGF3YWl0IEVkaXRvci5NZXNzYWdlLnJlcXVlc3QoXCJhc3NldC1kYlwiLCBcInF1ZXJ5LWFzc2V0c1wiLCB7IHBhdHRlcm4gfSk7XG4gICAgICAgICAgICByZXR1cm4gKHJlc3VsdHMgfHwgW10pLmxlbmd0aCA+IDA7XG4gICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBpbmZvID0gYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcImFzc2V0LWRiXCIsIFwicXVlcnktYXNzZXQtaW5mb1wiLCBwYXRoKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gISFpbmZvO1xuICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBpbnN0YW50aWF0ZVByZWZhYihwcmVmYWJVdWlkOiBzdHJpbmcsIHBhcmVudD86IHN0cmluZyk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3Qgbm9kZVV1aWQgPSBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwic2NlbmVcIiwgXCJjcmVhdGUtbm9kZVwiLCB7XG4gICAgICAgICAgICAgICAgcGFyZW50OiBwYXJlbnQgfHwgdW5kZWZpbmVkLFxuICAgICAgICAgICAgICAgIGFzc2V0VXVpZDogcHJlZmFiVXVpZCxcbiAgICAgICAgICAgIH0pO1xuXG4gICAgICAgICAgICAvLyBQcmVmYWIg57eo6ZuG44Oi44O844OJ5Lit44Gu5aC05ZCI44CB44ON44K544OIIFByZWZhYiDmg4XloLHjgpLoqJjmhrZcbiAgICAgICAgICAgIC8vIHByZWZhYl91cGRhdGUg5pmC44GrIEpTT04g5b6M5Yem55CG44GnIGFzc2V0L2luc3RhbmNlL25lc3RlZFByZWZhYkluc3RhbmNlUm9vdHMg44KS6Kit5a6aXG4gICAgICAgICAgICBpZiAocGFyZW50KSB7XG4gICAgICAgICAgICAgICAgdGhpcy5fcGVuZGluZ05lc3RlZFByZWZhYnMucHVzaCh7XG4gICAgICAgICAgICAgICAgICAgIG5vZGVVdWlkLFxuICAgICAgICAgICAgICAgICAgICBwcmVmYWJBc3NldFV1aWQ6IHByZWZhYlV1aWQsXG4gICAgICAgICAgICAgICAgICAgIHBhcmVudFV1aWQ6IHBhcmVudCxcbiAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgbm9kZVV1aWQsIHByZWZhYlV1aWQgfSk7XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgcmV0dXJuIGVycihlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpKTtcbiAgICAgICAgfVxuICAgIH1cblxuXG4gICAgcHJpdmF0ZSBhc3luYyB1cGRhdGVQcmVmYWIobm9kZVV1aWQ6IHN0cmluZyk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwiYXBwbHktcHJlZmFiXCIsIG5vZGVVdWlkKTtcblxuICAgICAgICAgICAgLy8g44ON44K544OIIFByZWZhYiDjga4gSlNPTiDlvozlh6bnkIZcbiAgICAgICAgICAgIGlmICh0aGlzLl9wZW5kaW5nTmVzdGVkUHJlZmFicy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgICAgICAgYXdhaXQgdGhpcy5fZml4TmVzdGVkUHJlZmFiSnNvbihub2RlVXVpZCk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIHJldHVybiBvayh7IHN1Y2Nlc3M6IHRydWUsIG5vZGVVdWlkLCByZXN1bHQgfSk7XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgcmV0dXJuIGVycihlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIC8qKlxuICAgICAqIHByZWZhYl91cGRhdGUg5b6M44GrIFByZWZhYiBKU09OIOOCkuW+jOWHpueQhuOBl+OBpuOAgeODjeOCueODiCBQcmVmYWIg5Y+C54Wn44KS5q2j44GX44GP6Kit5a6a44GZ44KLLlxuICAgICAqL1xuICAgIHByaXZhdGUgYXN5bmMgX2ZpeE5lc3RlZFByZWZhYkpzb24oX3Jvb3ROb2RlVXVpZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgICAgIGlmICh0aGlzLl9wZW5kaW5nTmVzdGVkUHJlZmFicy5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgICAgICB0cnkge1xuICAgICAgICAgICAgLy8g44K344O844Oz44KS5L+d5a2Y44GX44GmIFByZWZhYiBKU09OIOOCkuabuOOBjeWHuuOBmVxuICAgICAgICAgICAgLy8g54++5Zyo44K344O844Oz44GMIHVudGl0bGVkIChzY2VuZS0yZCkg44Gu5aC05ZCI44CBc2F2ZS1zY2VuZSDjga/jg4DjgqTjgqLjg63jgrDjgpLlh7rjgZnjga7jgadcbiAgICAgICAgICAgIC8vIHNhZmVTYXZlU2NlbmUg44Gn44K544Kt44OD44OX44GZ44KL44CCdW50aXRsZWQg44Gn44K344O844Oz44Gr44Kk44Oz44K544K/44Oz44K544GM5bGF44KL44Kx44O844K544GvXG4gICAgICAgICAgICAvLyDmnKzmnaUgcHJlZmFiX29wZW4g44Oi44O844OJ44Gn44Gu44G/55m655Sf44GZ44KL44Gu44GnIHNhdmUg44GM5Yq544GP5oOz5a6a44Gg44GM44CBXG4gICAgICAgICAgICAvLyDjg4bjgrnjg4jnrYnjgafnm7TmjqXlkbzjgbDjgozjgZ/loLTlkIjjga7kv53orbfjgajjgZfjgaYgc2tpcCDjgZnjgovjgIJcbiAgICAgICAgICAgIGNvbnN0IHNhdmVkID0gYXdhaXQgc2FmZVNhdmVTY2VuZSgpO1xuICAgICAgICAgICAgaWYgKCFzYXZlZCkge1xuICAgICAgICAgICAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgICAgICAgICAgICAgXCJbUHJlZmFiVG9vbHNdIF9maXhOZXN0ZWRQcmVmYWJKc29uOiBzYXZlLXNjZW5lIHNraXBwZWQgKHVudGl0bGVkIHNjZW5lKS4gXCIgK1xuICAgICAgICAgICAgICAgICAgICBcIk5lc3RlZCBwcmVmYWIgSlNPTiBwb3N0LXByb2Nlc3NpbmcgbWF5IGJlIGluY29tcGxldGUuXCJcbiAgICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGF3YWl0IG5ldyBQcm9taXNlKHIgPT4gc2V0VGltZW91dChyLCAxNTAwKSk7XG5cbiAgICAgICAgICAgIC8vIHByZWZhYl9vcGVuIOOBp+iomOaGtuOBl+OBnyBVVUlEIOOBi+OCieODleOCoeOCpOODq+ODkeOCueOCkuWPluW+l1xuICAgICAgICAgICAgaWYgKCF0aGlzLl9jdXJyZW50UHJlZmFiVXVpZCkgcmV0dXJuO1xuXG4gICAgICAgICAgICBjb25zdCBwcmVmYWJQYXRoID0gYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcbiAgICAgICAgICAgICAgICBcImFzc2V0LWRiXCIsIFwicXVlcnktcGF0aFwiLCB0aGlzLl9jdXJyZW50UHJlZmFiVXVpZFxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIGlmICghcHJlZmFiUGF0aCkgcmV0dXJuO1xuICAgICAgICAgICAgaWYgKCFmcy5leGlzdHNTeW5jKHByZWZhYlBhdGgpKSByZXR1cm47XG5cbiAgICAgICAgICAgIGNvbnN0IGRhdGEgPSBKU09OLnBhcnNlKGZzLnJlYWRGaWxlU3luYyhwcmVmYWJQYXRoLCBcInV0Zi04XCIpKTtcblxuICAgICAgICAgICAgLy8g5ZCE44ON44K544OIIFByZWZhYiDjgqjjg7Pjg4jjg6rjgpLlh6bnkIZcbiAgICAgICAgICAgIGZvciAoY29uc3QgZW50cnkgb2YgdGhpcy5fcGVuZGluZ05lc3RlZFByZWZhYnMpIHtcbiAgICAgICAgICAgICAgICAvLyBmaWxlSWQg44Gn44OO44O844OJ44KS5qSc57Si77yIbm9kZVV1aWQg44Gv44K344O844Oz5YaFIFVVSUTjgIFQcmVmYWIgSlNPTiDlhoXjgafjga8gZmlsZUlk77yJXG4gICAgICAgICAgICAgICAgbGV0IGZscE5vZGVJZHggPSAtMTtcbiAgICAgICAgICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGRhdGEubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKGRhdGFbaV0uX190eXBlX18gPT09IFwiY2MuUHJlZmFiSW5mb1wiICYmIGRhdGFbaV0uZmlsZUlkID09PSBlbnRyeS5ub2RlVXVpZCkge1xuICAgICAgICAgICAgICAgICAgICAgICAgLy8g44GT44GuIFByZWZhYkluZm8g44KS5oyB44Gk44OO44O844OJ44KS5o6i44GZXG4gICAgICAgICAgICAgICAgICAgICAgICBmb3IgKGxldCBqID0gMDsgaiA8IGRhdGEubGVuZ3RoOyBqKyspIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZiAoZGF0YVtqXS5fcHJlZmFiPy5fX2lkX18gPT09IGkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZmxwTm9kZUlkeCA9IGo7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAgICAgLy8gZmlsZUlkIOOBp+imi+OBpOOBi+OCieOBquOBhOWgtOWQiOOAgeODjuODvOODieWQjeOBp+aknOe0olxuICAgICAgICAgICAgICAgIGlmIChmbHBOb2RlSWR4IDwgMCkge1xuICAgICAgICAgICAgICAgICAgICAvLyBQcmVmYWIg44Ki44K744OD44OI5ZCN44KS5Y+W5b6XXG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGFzc2V0SW5mbyA9IGF3YWl0IChFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0IGFzIGFueSkoXCJhc3NldC1kYlwiLCBcInF1ZXJ5LWFzc2V0LWluZm9cIiwgZW50cnkucHJlZmFiQXNzZXRVdWlkKTtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgYXNzZXROYW1lID0gYXNzZXRJbmZvPy5uYW1lPy5yZXBsYWNlKFwiLnByZWZhYlwiLCBcIlwiKSB8fCBcIlwiO1xuICAgICAgICAgICAgICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGRhdGEubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChkYXRhW2ldLl9fdHlwZV9fID09PSBcImNjLk5vZGVcIiAmJiAoZGF0YVtpXS5fbmFtZSA9PT0gYXNzZXROYW1lIHx8IGRhdGFbaV0uX25hbWUgPT09IHVuZGVmaW5lZCkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBwcmVmYWJJZHggPSBkYXRhW2ldLl9wcmVmYWI/Ll9faWRfXztcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZiAocHJlZmFiSWR4ICE9IG51bGwgJiYgZGF0YVtwcmVmYWJJZHhdPy5hc3NldD8uX19pZF9fID09PSAwICYmICFkYXRhW3ByZWZhYklkeF0/Lmluc3RhbmNlKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGZscE5vZGVJZHggPSBpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICBpZiAoZmxwTm9kZUlkeCA8IDApIGNvbnRpbnVlO1xuXG4gICAgICAgICAgICAgICAgY29uc3QgcHJlZmFiSW5mb0lkeCA9IGRhdGFbZmxwTm9kZUlkeF0uX3ByZWZhYj8uX19pZF9fO1xuICAgICAgICAgICAgICAgIGlmIChwcmVmYWJJbmZvSWR4ID09IG51bGwpIGNvbnRpbnVlO1xuXG4gICAgICAgICAgICAgICAgLy8gUHJlZmFiSW5mbyDjgpLkv67mraNcbiAgICAgICAgICAgICAgICBjb25zdCBwcmVmYWJJbmZvID0gZGF0YVtwcmVmYWJJbmZvSWR4XTtcbiAgICAgICAgICAgICAgICBwcmVmYWJJbmZvLnJvb3QgPSB7IF9faWRfXzogZmxwTm9kZUlkeCB9O1xuICAgICAgICAgICAgICAgIHByZWZhYkluZm8uYXNzZXQgPSB7XG4gICAgICAgICAgICAgICAgICAgIF9fdXVpZF9fOiBlbnRyeS5wcmVmYWJBc3NldFV1aWQsXG4gICAgICAgICAgICAgICAgICAgIF9fZXhwZWN0ZWRUeXBlX186IFwiY2MuUHJlZmFiXCIsXG4gICAgICAgICAgICAgICAgfTtcblxuICAgICAgICAgICAgICAgIC8vIFByZWZhYkluc3RhbmNlIOOCkui/veWKoFxuICAgICAgICAgICAgICAgIGlmICghcHJlZmFiSW5mby5pbnN0YW5jZSkge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBpbnN0YW5jZUlkeCA9IGRhdGEubGVuZ3RoO1xuICAgICAgICAgICAgICAgICAgICBkYXRhLnB1c2goe1xuICAgICAgICAgICAgICAgICAgICAgICAgX190eXBlX186IFwiY2MuUHJlZmFiSW5zdGFuY2VcIixcbiAgICAgICAgICAgICAgICAgICAgICAgIGZpbGVJZDogY3J5cHRvLnJhbmRvbUJ5dGVzKDE2KS50b1N0cmluZyhcImJhc2U2NFwiKS5yZXBsYWNlKC9bKy89XS9nLCBcIlwiKS5zdWJzdHJpbmcoMCwgMjIpLFxuICAgICAgICAgICAgICAgICAgICAgICAgcHJlZmFiUm9vdE5vZGU6IHsgX19pZF9fOiAxIH0sIC8vIFByZWZhYiDnt6jpm4bjg6Ljg7zjg4njga7jg6vjg7zjg4hcbiAgICAgICAgICAgICAgICAgICAgICAgIG1vdW50ZWRDaGlsZHJlbjogW10sXG4gICAgICAgICAgICAgICAgICAgICAgICBtb3VudGVkQ29tcG9uZW50czogW10sXG4gICAgICAgICAgICAgICAgICAgICAgICBwcm9wZXJ0eU92ZXJyaWRlczogW10sXG4gICAgICAgICAgICAgICAgICAgICAgICByZW1vdmVkQ29tcG9uZW50czogW10sXG4gICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICBwcmVmYWJJbmZvLmluc3RhbmNlID0geyBfX2lkX186IGluc3RhbmNlSWR4IH07XG4gICAgICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAgICAgLy8g5a2Q44OO44O844OJ44O744Kz44Oz44Od44O844ON44Oz44OI44KS44Kv44Oq44Ki77yIUHJlZmFiIOOCouOCu+ODg+ODiOOBi+OCieW+qeWFg+OBleOCjOOCi++8iVxuICAgICAgICAgICAgICAgIGRhdGFbZmxwTm9kZUlkeF0uX2NoaWxkcmVuID0gW107XG4gICAgICAgICAgICAgICAgZGF0YVtmbHBOb2RlSWR4XS5fY29tcG9uZW50cyA9IFtdO1xuXG4gICAgICAgICAgICAgICAgLy8g44Or44O844OI44GuIG5lc3RlZFByZWZhYkluc3RhbmNlUm9vdHMg44Gr6L+95YqgXG4gICAgICAgICAgICAgICAgY29uc3Qgcm9vdFByZWZhYklkeCA9IGRhdGFbMV0uX3ByZWZhYj8uX19pZF9fO1xuICAgICAgICAgICAgICAgIGlmIChyb290UHJlZmFiSWR4ICE9IG51bGwpIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3Qgcm9vdFByZWZhYiA9IGRhdGFbcm9vdFByZWZhYklkeF07XG4gICAgICAgICAgICAgICAgICAgIGlmICghcm9vdFByZWZhYi5uZXN0ZWRQcmVmYWJJbnN0YW5jZVJvb3RzKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByb290UHJlZmFiLm5lc3RlZFByZWZhYkluc3RhbmNlUm9vdHMgPSBbXTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICBjb25zdCBhbHJlYWR5TmVzdGVkID0gcm9vdFByZWZhYi5uZXN0ZWRQcmVmYWJJbnN0YW5jZVJvb3RzLnNvbWUoXG4gICAgICAgICAgICAgICAgICAgICAgICAocjogYW55KSA9PiByPy5fX2lkX18gPT09IGZscE5vZGVJZHhcbiAgICAgICAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgICAgICAgICAgaWYgKCFhbHJlYWR5TmVzdGVkKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByb290UHJlZmFiLm5lc3RlZFByZWZhYkluc3RhbmNlUm9vdHMucHVzaCh7IF9faWRfXzogZmxwTm9kZUlkeCB9KTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgZnMud3JpdGVGaWxlU3luYyhwcmVmYWJQYXRoLCBKU09OLnN0cmluZ2lmeShkYXRhLCBudWxsLCAyKSwgXCJ1dGYtOFwiKTtcbiAgICAgICAgICAgIHRoaXMuX3BlbmRpbmdOZXN0ZWRQcmVmYWJzID0gW107XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgY29uc29sZS53YXJuKFwiW1ByZWZhYlRvb2xzXSBfZml4TmVzdGVkUHJlZmFiSnNvbiBmYWlsZWQ6XCIsIGUubWVzc2FnZSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIHJldmVydFByZWZhYihub2RlVXVpZDogc3RyaW5nKTogUHJvbWlzZTxUb29sUmVzdWx0PiB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2NlbmVcIiwgXCJyZXZlcnQtcHJlZmFiXCIsIG5vZGVVdWlkKTtcbiAgICAgICAgICAgIHJldHVybiBvayh7IHN1Y2Nlc3M6IHRydWUsIG5vZGVVdWlkLCByZXN1bHQgfSk7XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgcmV0dXJuIGVycihlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgZ2V0UHJlZmFiSW5mbyh1dWlkOiBzdHJpbmcpOiBQcm9taXNlPFRvb2xSZXN1bHQ+IHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IGluZm8gPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1hc3NldC1pbmZvXCIsIHV1aWQpO1xuICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgaW5mbyB9KTtcbiAgICAgICAgfSBjYXRjaCAoZTogYW55KSB7XG4gICAgICAgICAgICByZXR1cm4gZXJyKGUubWVzc2FnZSB8fCBTdHJpbmcoZSkpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyBjcmVhdGVBbmRSZXBsYWNlKG5vZGVVdWlkOiBzdHJpbmcsIHBhdGg6IHN0cmluZyk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgLy8gMS4gQ2hlY2sgaWYgcHJlZmFiIGFscmVhZHkgZXhpc3RzXG4gICAgICAgICAgICBjb25zdCBleGlzdGluZyA9IGF3YWl0IHRoaXMuYXNzZXRFeGlzdHMocGF0aCk7XG4gICAgICAgICAgICBpZiAoZXhpc3RpbmcpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZXJyKFxuICAgICAgICAgICAgICAgICAgICBgUHJlZmFiIGFscmVhZHkgZXhpc3RzIGF0IFwiJHtwYXRofVwiLiBEZWxldGUgaXQgZmlyc3Qgb3IgdXNlIGEgZGlmZmVyZW50IHBhdGguYFxuICAgICAgICAgICAgICAgICk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIC8vIDIuIEdldCBub2RlIGluZm8gKHBhcmVudCwgc2libGluZyBpbmRleCwgdHJhbnNmb3JtKSBiZWZvcmUgY3JlYXRpbmcgcHJlZmFiXG4gICAgICAgICAgICBjb25zdCBub2RlSW5mbyA9IGF3YWl0IHRoaXMuc2NlbmVTY3JpcHQoXCJnZXROb2RlSW5mb1wiLCBbbm9kZVV1aWRdKTtcbiAgICAgICAgICAgIGlmICghbm9kZUluZm8/LnN1Y2Nlc3MpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gZXJyKGBOb2RlICR7bm9kZVV1aWR9IG5vdCBmb3VuZGApO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3QgcGFyZW50VXVpZCA9IG5vZGVJbmZvLmRhdGE/LnBhcmVudDtcblxuICAgICAgICAgICAgLy8gMy4gQ3JlYXRlIHByZWZhYiBmcm9tIHRoZSBub2RlXG4gICAgICAgICAgICBjb25zdCBwcmVmYWJBc3NldFV1aWQgPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2NlbmVcIiwgXCJjcmVhdGUtcHJlZmFiXCIsIG5vZGVVdWlkLCBwYXRoKTtcbiAgICAgICAgICAgIGlmICghcHJlZmFiQXNzZXRVdWlkKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGVycihcImNyZWF0ZS1wcmVmYWIgcmV0dXJuZWQgbm8gYXNzZXQgVVVJRFwiKTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gNC4gRGVsZXRlIHRoZSBvcmlnaW5hbCBub2RlXG4gICAgICAgICAgICBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2NlbmVcIiwgXCJyZW1vdmUtbm9kZVwiLCB7IHV1aWQ6IG5vZGVVdWlkIH0pO1xuXG4gICAgICAgICAgICAvLyA1LiBJbnN0YW50aWF0ZSB0aGUgcHJlZmFiIGF0IHRoZSBzYW1lIHBhcmVudFxuICAgICAgICAgICAgY29uc3QgbmV3Tm9kZVV1aWQgPSBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwic2NlbmVcIiwgXCJjcmVhdGUtbm9kZVwiLCB7XG4gICAgICAgICAgICAgICAgcGFyZW50OiBwYXJlbnRVdWlkIHx8IHVuZGVmaW5lZCxcbiAgICAgICAgICAgICAgICBhc3NldFV1aWQ6IHByZWZhYkFzc2V0VXVpZCxcbiAgICAgICAgICAgIH0pO1xuXG4gICAgICAgICAgICByZXR1cm4gb2soe1xuICAgICAgICAgICAgICAgIHN1Y2Nlc3M6IHRydWUsXG4gICAgICAgICAgICAgICAgcHJlZmFiQXNzZXRVdWlkLFxuICAgICAgICAgICAgICAgIHByZWZhYlBhdGg6IHBhdGgsXG4gICAgICAgICAgICAgICAgb3JpZ2luYWxOb2RlVXVpZDogbm9kZVV1aWQsXG4gICAgICAgICAgICAgICAgbmV3SW5zdGFuY2VVdWlkOiBuZXdOb2RlVXVpZCxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgIHJldHVybiBlcnIoZS5tZXNzYWdlIHx8IFN0cmluZyhlKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIG9wZW5QcmVmYWIodXVpZD86IHN0cmluZywgcGF0aD86IHN0cmluZywgZm9yY2U6IGJvb2xlYW4gPSBmYWxzZSk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgLy8gUHJlZmFiIOOCkumWi+OBj+OBqOOBjeOCguWGhemDqOeahOOBq+OCt+ODvOODs+WIh+abv+OBjOeZuueUn+OBmeOCi+OBruOBpyBkaXJ0eSB1bnRpdGxlZCDjg4Hjgqfjg4Pjgq9cbiAgICAgICAgICAgIGF3YWl0IGVuc3VyZVNjZW5lU2FmZVRvU3dpdGNoKGZvcmNlKTtcblxuICAgICAgICAgICAgLy8gUmVzb2x2ZSBVVUlEIGZyb20gcGF0aCBpZiBuZWVkZWRcbiAgICAgICAgICAgIGxldCBhc3NldFV1aWQgPSB1dWlkO1xuICAgICAgICAgICAgaWYgKCFhc3NldFV1aWQgJiYgcGF0aCkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGluZm8gPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1hc3NldC1pbmZvXCIsIHBhdGgpO1xuICAgICAgICAgICAgICAgIGFzc2V0VXVpZCA9IGluZm8/LnV1aWQ7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoIWFzc2V0VXVpZCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBlcnIoXCJFaXRoZXIgdXVpZCBvciBwYXRoIGlzIHJlcXVpcmVkXCIpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAvLyBPcGVuIHByZWZhYiBpbiBlZGl0aW5nIG1vZGUgKGVxdWl2YWxlbnQgdG8gZG91YmxlLWNsaWNrKVxuICAgICAgICAgICAgYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcImFzc2V0LWRiXCIsIFwib3Blbi1hc3NldFwiLCBhc3NldFV1aWQpO1xuICAgICAgICAgICAgLy8gV2FpdCBmb3IgcHJlZmFiIGVkaXRpbmcgbW9kZSB0byBpbml0aWFsaXplXG4gICAgICAgICAgICBhd2FpdCBuZXcgUHJvbWlzZShyID0+IHNldFRpbWVvdXQociwgMTAwMCkpO1xuXG4gICAgICAgICAgICB0aGlzLl9jdXJyZW50UHJlZmFiVXVpZCA9IGFzc2V0VXVpZDtcbiAgICAgICAgICAgIHRoaXMuX3BlbmRpbmdOZXN0ZWRQcmVmYWJzID0gW107XG5cbiAgICAgICAgICAgIHJldHVybiBvayh7IHN1Y2Nlc3M6IHRydWUsIHV1aWQ6IGFzc2V0VXVpZCwgbW9kZTogXCJwcmVmYWItZWRpdFwiIH0pO1xuICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgIHJldHVybiBlcnIoZS5tZXNzYWdlIHx8IFN0cmluZyhlKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGNsb3NlUHJlZmFiKHNhdmU6IGJvb2xlYW4sIHNjZW5lVXVpZD86IHN0cmluZywgZm9yY2U6IGJvb2xlYW4gPSBmYWxzZSk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgLy8gMS4gU2F2ZSBwcmVmYWIgaWYgcmVxdWVzdGVkXG4gICAgICAgICAgICAvLyBwcmVmYWIgZWRpdCDjg6Ljg7zjg4nkuK3jga8gXCJjdXJyZW50IHNjZW5lXCIgPSDnt6jpm4bkuK0gUHJlZmFiIOOBquOBruOBpyBzYXZlLXNjZW5lIOOBryBQcmVmYWIg44KS5L+d5a2Y44GZ44KL44CCXG4gICAgICAgICAgICAvLyDjgZ/jgaDjgZcgdW50aXRsZWQg44OV44Kp44O844Or44OQ44OD44Kv44Gr5b2T44Gf44Gj44Gf5aC05ZCI44Gv44OA44Kk44Ki44Ot44Kw5Zue6YG/44Gu44Gf44KB44K544Kt44OD44OX44GZ44KL44CCXG4gICAgICAgICAgICBpZiAoc2F2ZSkge1xuICAgICAgICAgICAgICAgIGF3YWl0IHNhZmVTYXZlU2NlbmUoKTtcbiAgICAgICAgICAgICAgICBhd2FpdCBuZXcgUHJvbWlzZShyID0+IHNldFRpbWVvdXQociwgNTAwKSk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIC8vIDIuIERldGVybWluZSB3aGljaCBzY2VuZSB0byByZXR1cm4gdG9cbiAgICAgICAgICAgIGxldCB0YXJnZXRTY2VuZSA9IHNjZW5lVXVpZDtcbiAgICAgICAgICAgIGlmICghdGFyZ2V0U2NlbmUpIHtcbiAgICAgICAgICAgICAgICAvLyBUcnkgcHJvamVjdCdzIHN0YXJ0IHNjZW5lXG4gICAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICAgICAgdGFyZ2V0U2NlbmUgPSBhd2FpdCAoRWRpdG9yIGFzIGFueSkuUHJvZmlsZS5nZXRDb25maWcoXCJwcmV2aWV3XCIsIFwiZ2VuZXJhbC5zdGFydF9zY2VuZVwiLCBcImxvY2FsXCIpO1xuICAgICAgICAgICAgICAgIH0gY2F0Y2ggeyAvKiBpZ25vcmUgKi8gfVxuXG4gICAgICAgICAgICAgICAgLy8gRmFsbGJhY2sgdG8gZmlyc3Qgc2NlbmVcbiAgICAgICAgICAgICAgICBpZiAoIXRhcmdldFNjZW5lIHx8IHRhcmdldFNjZW5lID09PSBcImN1cnJlbnRfc2NlbmVcIikge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBzY2VuZXMgPSBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1hc3NldHNcIiwge1xuICAgICAgICAgICAgICAgICAgICAgICAgY2NUeXBlOiBcImNjLlNjZW5lQXNzZXRcIixcbiAgICAgICAgICAgICAgICAgICAgICAgIHBhdHRlcm46IFwiZGI6Ly9hc3NldHMvKiovKlwiLFxuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkoc2NlbmVzKSAmJiBzY2VuZXMubGVuZ3RoID4gMCkge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGFyZ2V0U2NlbmUgPSBzY2VuZXNbMF0udXVpZDtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gMy4gT3BlbiB0aGUgc2NlbmVcbiAgICAgICAgICAgIGlmICh0YXJnZXRTY2VuZSkge1xuICAgICAgICAgICAgICAgIC8vIHByZWZhYiBlZGl0IOODouODvOODieOBi+OCieaIu+OCi+mBt+enu+OCguODgOOCpOOCouODreOCsOOBjOWHuuOBhuOCi1xuICAgICAgICAgICAgICAgIGF3YWl0IGVuc3VyZVNjZW5lU2FmZVRvU3dpdGNoKGZvcmNlKTtcbiAgICAgICAgICAgICAgICBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2NlbmVcIiwgXCJvcGVuLXNjZW5lXCIsIHRhcmdldFNjZW5lKTtcbiAgICAgICAgICAgICAgICBhd2FpdCBuZXcgUHJvbWlzZShyID0+IHNldFRpbWVvdXQociwgMTAwMCkpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCByZXR1cm5lZFRvU2NlbmU6IHRhcmdldFNjZW5lIH0pO1xuICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgIHJldHVybiBlcnIoZS5tZXNzYWdlIHx8IFN0cmluZyhlKSk7XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGNyZWF0ZUZyb21TcGVjKHByZWZhYlBhdGg6IHN0cmluZywgc3BlYzogYW55LCBhdXRvQmluZE1vZGU6IHN0cmluZyk6IFByb21pc2U8VG9vbFJlc3VsdD4ge1xuICAgICAgICB0cnkge1xuICAgICAgICAgICAgLy8gMS4g5pei5a2YIFByZWZhYiDjg4Hjgqfjg4Pjgq9cbiAgICAgICAgICAgIGNvbnN0IGV4aXN0aW5nID0gYXdhaXQgdGhpcy5hc3NldEV4aXN0cyhwcmVmYWJQYXRoKTtcbiAgICAgICAgICAgIGlmIChleGlzdGluZykge1xuICAgICAgICAgICAgICAgIHJldHVybiBlcnIoXG4gICAgICAgICAgICAgICAgICAgIGBQcmVmYWIgYWxyZWFkeSBleGlzdHMgYXQgXCIke3ByZWZhYlBhdGh9XCIuIERlbGV0ZSBpdCBmaXJzdCBvciB1c2UgYSBkaWZmZXJlbnQgcGF0aC5gXG4gICAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gMi4g44K344O844Oz44Gu5pyA5Yid44GuIGNjLk5vZGUgVVVJRCDjgpLlj5blvpfvvIhTY2VuZSBVVUlEIOOBp+OBr+OBquOBjyBDYW52YXMg562J77yJXG4gICAgICAgICAgICBjb25zdCBoaWVyID0gYXdhaXQgdGhpcy5zY2VuZVNjcmlwdChcImdldFNjZW5lSGllcmFyY2h5XCIsIFtmYWxzZV0pO1xuICAgICAgICAgICAgY29uc3QgaGllcmFyY2h5ID0gaGllcj8uaGllcmFyY2h5IHx8IFtdO1xuICAgICAgICAgICAgY29uc3QgZmlyc3ROb2RlID0gaGllcmFyY2h5WzBdO1xuICAgICAgICAgICAgaWYgKCFmaXJzdE5vZGU/LnV1aWQpIHJldHVybiBlcnIoXCJDb3VsZCBub3QgZmluZCBhIG5vZGUgaW4gdGhlIGN1cnJlbnQgc2NlbmUgdG8gdXNlIGFzIHBhcmVudFwiKTtcbiAgICAgICAgICAgIGNvbnN0IHBhcmVudFV1aWQgPSBmaXJzdE5vZGUudXVpZDtcblxuICAgICAgICAgICAgLy8gMy4g44OO44O844OJ44OE44Oq44O844KS5qeL56+JXG4gICAgICAgICAgICBjb25zdCBhdXRvQmluZCA9IHNwZWMuYXV0b0JpbmQ7XG4gICAgICAgICAgICBjb25zdCBjbGVhblNwZWMgPSB7IC4uLnNwZWMgfTtcbiAgICAgICAgICAgIGRlbGV0ZSBjbGVhblNwZWMuYXV0b0JpbmQ7XG5cbiAgICAgICAgICAgIGNvbnN0IHRyZWVSZXN1bHQgPSBhd2FpdCB0aGlzLnNjZW5lU2NyaXB0KFwiYnVpbGROb2RlVHJlZVwiLCBbcGFyZW50VXVpZCwgY2xlYW5TcGVjXSk7XG4gICAgICAgICAgICBpZiAoIXRyZWVSZXN1bHQ/LnN1Y2Nlc3MpIHJldHVybiBlcnIodHJlZVJlc3VsdD8uZXJyb3IgfHwgXCJidWlsZE5vZGVUcmVlIGZhaWxlZFwiKTtcbiAgICAgICAgICAgIGNvbnN0IG5vZGVVdWlkID0gdHJlZVJlc3VsdC5kYXRhPy51dWlkO1xuICAgICAgICAgICAgaWYgKCFub2RlVXVpZCkgcmV0dXJuIGVycihcImJ1aWxkTm9kZVRyZWUgcmV0dXJuZWQgbm8gcm9vdCBub2RlIFVVSURcIik7XG5cbiAgICAgICAgICAgIC8vIDQuIOODleOCqeODs+ODiOODu1Nwcml0ZUZyYW1lIOOCkiBFZGl0b3IgQVBJIOe1jOeUseOBp+ioreWumu+8iOOCouOCu+ODg+ODiOS+neWtmOi/vei3oeOBruOBn+OCge+8iVxuICAgICAgICAgICAgYXdhaXQgdGhpcy5fYXBwbHlEZWZhdWx0QXNzZXRzKG5vZGVVdWlkKTtcblxuICAgICAgICAgICAgLy8gNS4gYXV0b0JpbmQg5a6f6KGMICjml6c0KVxuICAgICAgICAgICAgbGV0IGF1dG9CaW5kUmVzdWx0OiBhbnkgPSBudWxsO1xuICAgICAgICAgICAgaWYgKGF1dG9CaW5kKSB7XG4gICAgICAgICAgICAgICAgaWYgKCF0aGlzLl9jb21wb25lbnRUb29scykge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gZXJyKFwiYXV0b0JpbmQgcmVxdWlyZXMgQ29tcG9uZW50VG9vbHMgZGVwZW5kZW5jeSAoaW50ZXJuYWwgY29uZmlndXJhdGlvbiBlcnJvcilcIik7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNvbnN0IGJpbmRUb29sUmVzdWx0ID0gYXdhaXQgdGhpcy5fY29tcG9uZW50VG9vbHMuZXhlY3V0ZShcImNvbXBvbmVudF9hdXRvX2JpbmRcIiwge1xuICAgICAgICAgICAgICAgICAgICB1dWlkOiBub2RlVXVpZCxcbiAgICAgICAgICAgICAgICAgICAgY29tcG9uZW50VHlwZTogYXV0b0JpbmQsXG4gICAgICAgICAgICAgICAgICAgIGZvcmNlOiBmYWxzZSxcbiAgICAgICAgICAgICAgICAgICAgbW9kZTogYXV0b0JpbmRNb2RlLFxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgICAgIGF1dG9CaW5kUmVzdWx0ID0gSlNPTi5wYXJzZShiaW5kVG9vbFJlc3VsdC5jb250ZW50WzBdLnRleHQpO1xuICAgICAgICAgICAgICAgIH0gY2F0Y2ggeyBhdXRvQmluZFJlc3VsdCA9IGJpbmRUb29sUmVzdWx0OyB9XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIC8vIDYuIFByZWZhYiDkvZzmiJBcbiAgICAgICAgICAgIGNvbnN0IHByZWZhYkFzc2V0VXVpZCA9IGF3YWl0IChFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0IGFzIGFueSkoXG4gICAgICAgICAgICAgICAgXCJzY2VuZVwiLCBcImNyZWF0ZS1wcmVmYWJcIiwgbm9kZVV1aWQsIHByZWZhYlBhdGhcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgICBpZiAoIXByZWZhYkFzc2V0VXVpZCkge1xuICAgICAgICAgICAgICAgIGF3YWl0IChFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0IGFzIGFueSkoXCJzY2VuZVwiLCBcInJlbW92ZS1ub2RlXCIsIHsgdXVpZDogbm9kZVV1aWQgfSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGVycihcImNyZWF0ZS1wcmVmYWIgcmV0dXJuZWQgbm8gYXNzZXQgVVVJRFwiKTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gNy4g5LiA5pmC44OO44O844OJ44KS5YmK6ZmkXG4gICAgICAgICAgICBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2NlbmVcIiwgXCJyZW1vdmUtbm9kZVwiLCB7IHV1aWQ6IG5vZGVVdWlkIH0pO1xuXG4gICAgICAgICAgICByZXR1cm4gb2soe1xuICAgICAgICAgICAgICAgIHN1Y2Nlc3M6IHRydWUsXG4gICAgICAgICAgICAgICAgcHJlZmFiQXNzZXRVdWlkLFxuICAgICAgICAgICAgICAgIHBhdGg6IHByZWZhYlBhdGgsXG4gICAgICAgICAgICAgICAgbm9kZVRyZWU6IHRyZWVSZXN1bHQuZGF0YSxcbiAgICAgICAgICAgICAgICBhdXRvQmluZDogYXV0b0JpbmRSZXN1bHQsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfSBjYXRjaCAoZTogYW55KSB7XG4gICAgICAgICAgICByZXR1cm4gZXJyKGUubWVzc2FnZSB8fCBTdHJpbmcoZSkpO1xuICAgICAgICB9XG4gICAgfVxuXG4gICAgLyoqXG4gICAgICogYnVpbGROb2RlVHJlZSDjgafkvZzmiJDjgZfjgZ/jg47jg7zjg4njg4Tjg6rjg7zjga4gTGFiZWwg44Gr44OX44Ot44K444Kn44Kv44OI44OV44Kp44Oz44OI44KS6Kit5a6a44GZ44KL44CCXG4gICAgICogRWRpdG9yIEFQSSAoc2NlbmU6c2V0LXByb3BlcnR5KSDntYznlLHjgafoqK3lrprjgZnjgovjgZPjgajjgafjgqLjgrvjg4Pjg4jkvp3lrZjjgYzmraPjgZfjgY/ov73ot6HjgZXjgozjgovjgIJcbiAgICAgKi9cbiAgICBwcml2YXRlIGFzeW5jIF9hcHBseURlZmF1bHRBc3NldHMocm9vdFV1aWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgICAgICAvLyDjg5fjg63jgrjjgqfjgq/jg4jjga7jg4fjg5Xjgqnjg6vjg4jjg5Xjgqnjg7Pjg4jjgpLmpJzntKLvvIhyZXNvdXJjZXMvZm9udHMvIOmFjeS4i+OBriBUVEZGb25077yJXG4gICAgICAgIGxldCBmb250VXVpZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCBhc3NldHMgPSBhd2FpdCBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwiYXNzZXQtZGJcIiwgXCJxdWVyeS1hc3NldHNcIiwge1xuICAgICAgICAgICAgICAgIHBhdHRlcm46IFwiZGI6Ly9hc3NldHMvcmVzb3VyY2VzL2ZvbnRzLyoqXCIsXG4gICAgICAgICAgICAgICAgY2NUeXBlOiBcImNjLlRURkZvbnRcIixcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkoYXNzZXRzKSAmJiBhc3NldHMubGVuZ3RoID4gMCkge1xuICAgICAgICAgICAgICAgIGZvbnRVdWlkID0gYXNzZXRzWzBdLnV1aWQ7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gY2F0Y2ggeyAvKiBpZ25vcmUgKi8gfVxuXG4gICAgICAgIGlmICghZm9udFV1aWQpIHJldHVybjtcblxuICAgICAgICAvLyDlhajlrZDlravjg47jg7zjg4njgpLlj5blvpdcbiAgICAgICAgY29uc3QgZGVzY2VuZGFudHMgPSBhd2FpdCB0aGlzLnNjZW5lU2NyaXB0KFwiZ2V0QWxsRGVzY2VuZGFudHNcIiwgW3Jvb3RVdWlkXSk7XG4gICAgICAgIGlmICghZGVzY2VuZGFudHM/LnN1Y2Nlc3MpIHJldHVybjtcbiAgICAgICAgY29uc3QgYWxsTm9kZXMgPSBbeyB1dWlkOiByb290VXVpZCwgbmFtZTogXCJyb290XCIgfSwgLi4uZGVzY2VuZGFudHMuZGF0YV07XG5cbiAgICAgICAgZm9yIChjb25zdCBub2RlIG9mIGFsbE5vZGVzKSB7XG4gICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IG5vZGVEdW1wID0gYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwicXVlcnktbm9kZVwiLCBub2RlLnV1aWQpO1xuICAgICAgICAgICAgICAgIGlmICghbm9kZUR1bXApIGNvbnRpbnVlO1xuICAgICAgICAgICAgICAgIGNvbnN0IGNvbXBzID0gbm9kZUR1bXAuX19jb21wc19fIHx8IFtdO1xuICAgICAgICAgICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY29tcHMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgY29tcFR5cGUgPSBjb21wc1tpXS50eXBlIHx8IFwiXCI7XG4gICAgICAgICAgICAgICAgICAgIC8vIExhYmVsIOOBq+ODleOCqeODs+ODiOioreWumlxuICAgICAgICAgICAgICAgICAgICBpZiAoY29tcFR5cGUgPT09IFwiY2MuTGFiZWxcIikge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZm9udER1bXAgPSBjb21wc1tpXS52YWx1ZT8uZm9udDtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmICghZm9udER1bXA/LnZhbHVlPy51dWlkKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNjZW5lXCIsIFwic2V0LXByb3BlcnR5XCIsIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdXVpZDogbm9kZS51dWlkLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBwYXRoOiBgX19jb21wc19fLiR7aX0uZm9udGAsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGR1bXA6IHsgdHlwZTogXCJjYy5UVEZGb250XCIsIHZhbHVlOiB7IHV1aWQ6IGZvbnRVdWlkIH0gfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0gY2F0Y2ggeyAvKiBza2lwIG5vZGVzIHRoYXQgY2FuJ3QgYmUgcXVlcmllZCAqLyB9XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIHNjZW5lU2NyaXB0KG1ldGhvZDogc3RyaW5nLCBhcmdzOiBhbnlbXSk6IFByb21pc2U8YW55PiB7XG4gICAgICAgIHJldHVybiBFZGl0b3IuTWVzc2FnZS5yZXF1ZXN0KFwic2NlbmVcIiwgXCJleGVjdXRlLXNjZW5lLXNjcmlwdFwiLCB7XG4gICAgICAgICAgICBuYW1lOiBcImNvY29zLWNyZWF0b3ItbWNwXCIsXG4gICAgICAgICAgICBtZXRob2QsXG4gICAgICAgICAgICBhcmdzLFxuICAgICAgICB9KTtcbiAgICB9XG59XG4iXX0=