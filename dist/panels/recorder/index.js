"use strict";
const { createApp: createAppRec } = require("vue");
const panelDataMapRec = new WeakMap();
module.exports = Editor.Panel.define({
    template: `
<div id="app">
    <h2>Preview Recorder</h2>

    <div class="controls">
        <button v-if="!recording" @click="start" class="btn btn-start">● 録画開始</button>
        <button v-else @click="stop" class="btn btn-stop" :disabled="stopping">■ 録画停止{{ stopping ? '中...' : '' }}</button>
        <button @click="screenshot" class="btn btn-shot" :disabled="shooting">📸 スクショ{{ shooting ? '中...' : '' }}</button>
    </div>

    <div v-if="recording" class="status-row">
        <span class="rec-dot">●</span> REC <strong>{{ elapsed }}s</strong>
        <span class="info">{{ recordingInfo }}</span>
    </div>

    <div class="section-title">録画設定</div>
    <div class="row">
        <label>FPS:</label>
        <input type="number" v-model.number="fps" :disabled="recording" min="10" max="60" />
        <label>形式:</label>
        <select v-model="format" :disabled="recording">
            <option value="mp4">MP4</option>
            <option value="webm">WebM</option>
        </select>
    </div>
    <div class="row">
        <label>品質:</label>
        <select v-model="quality" @change="onQualityChange" :disabled="recording">
            <option value="low">低</option>
            <option value="medium">中</option>
            <option value="high">高</option>
            <option value="ultra">最高</option>
            <option value="custom">カスタム</option>
        </select>
        <label title="ビットレート = 幅 × 高さ × FPS × 品質係数">品質係数:</label>
        <input type="number" v-model.number="coefficient" @input="onCoefChange"
               :disabled="recording" min="0.01" max="2" step="0.01" class="custom-bitrate"
               title="ビットレート = 幅 × 高さ × FPS × 品質係数" />
        <button @click="resetQuality" class="btn btn-small" :disabled="recording" title="録画設定を初期値に戻す">↺</button>
    </div>

    <div class="section-title">スクショ設定</div>
    <div class="row">
        <label>形式:</label>
        <select v-model="shotFormat" :disabled="shooting">
            <option value="png">PNG</option>
            <option value="webp">WebP</option>
        </select>
    </div>

    <div class="section-title">保存先</div>
    <div class="row">
        <input type="text" v-model="savePath" :disabled="recording" class="path-input" placeholder="temp/recordings" />
        <button @click="selectSaveFolder" class="btn btn-small" :disabled="recording">📁 選択</button>
        <button @click="resetSavePath" class="btn btn-small" :disabled="recording" title="保存先を初期値に戻す">↺</button>
    </div>
    <div class="row">
        <button @click="openSaveFolder" class="btn btn-small">📂 保存フォルダを開く</button>
        <label class="checkbox-label" title="ONにすると、録画/スクショ保存時に24時間以上前のファイルを OLD_yyyyMM フォルダに自動移動します"><input type="checkbox" v-model="autoArchive" @change="onAutoArchiveChange" /> 古いファイルを自動整理</label>
        <button class="btn btn-help" @click="showArchiveHelp = !showArchiveHelp" title="自動整理の説明">?</button>
    </div>
    <div v-if="showArchiveHelp" class="help-box">
        <strong>自動整理について</strong><br>
        ONにすると、録画やスクショを保存するたびに、24時間以上前の古いファイルを<br>
        <code>OLD_yyyyMM/</code> フォルダ（例: OLD_202604/）に自動で移動します。<br>
        保存フォルダ直下には直近のファイルだけが残り、整理された状態を保てます。
    </div>

    <div v-if="lastResult" class="result" :class="lastError ? 'error' : 'success'">
        <div v-if="!lastError">
            <strong>✓ {{ lastResult.kind === 'shot' ? 'スクショ保存' : '録画完了' }}</strong><br>
            <code>{{ lastResult.path }}</code><br>
            {{ (lastResult.size / 1024).toFixed(1) }} KB
        </div>
        <div v-else>
            <strong>✗ エラー:</strong> {{ lastResult.error || lastResult.message || 'unknown' }}
        </div>
    </div>

    <div class="note">
        ※ ゲームプレビュー実行中に使ってください（GameDebugClientが必要）
    </div>
</div>
    `,
    style: `
#app { padding: 16px; font-family: sans-serif; color: #ccc; font-size: 12px; }
h2 { margin: 0 0 12px 0; font-size: 18px; }
.controls { margin: 12px 0; }
.btn {
    padding: 10px 20px;
    color: #fff;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
    font-weight: bold;
}
.btn:disabled { background: #555; color: #999; cursor: not-allowed; }
.btn-start { background: #d44; }
.btn-start:hover { background: #e55; }
.btn-stop { background: #888; }
.btn-stop:hover { background: #999; }
.btn-shot { background: #468; margin-left: 8px; }
.btn-shot:hover { background: #579; }
.section-title {
    margin-top: 14px;
    margin-bottom: 4px;
    padding: 4px 0 3px 0;
    font-size: 11px;
    font-weight: bold;
    color: #8af;
    border-bottom: 1px solid #333;
}
.btn-small {
    padding: 4px 10px;
    background: #4a8;
    font-size: 11px;
    margin-left: 8px;
    font-weight: normal;
}
.btn-small:hover { background: #5b9; }
.status-row { margin: 10px 0; font-size: 14px; }
.rec-dot { color: #f44; animation: blink 1s infinite; }
@keyframes blink { 50% { opacity: 0.3; } }
.info { color: #888; font-size: 11px; margin-left: 8px; }
.row { margin: 10px 0; display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
.row label { font-size: 12px; }
.row input { width: 60px; padding: 4px 8px; background: #222; color: #ccc; border: 1px solid #444; border-radius: 3px; }
.row select { padding: 4px 8px; background: #222; color: #ccc; border: 1px solid #444; border-radius: 3px; }
.path-input { flex: 1; min-width: 200px; width: auto !important; font-family: monospace; }
.custom-bitrate { width: 70px !important; }
.unit { font-size: 11px; color: #888; }
.result { margin: 12px 0; padding: 10px; border-radius: 4px; font-size: 12px; line-height: 1.5; }
.result.success { background: #1a3a1a; color: #afa; }
.result.error { background: #3a1a1a; color: #faa; }
.result code { font-size: 10px; word-break: break-all; background: #000; padding: 2px 4px; border-radius: 2px; }
.checkbox-label { font-size: 12px; display: flex; align-items: center; gap: 4px; margin-left: auto; cursor: pointer; }
.checkbox-label input[type="checkbox"] { cursor: pointer; }
.btn-help { padding: 2px 7px; background: #555; font-size: 11px; font-weight: bold; border-radius: 50%; min-width: 20px; margin-left: 4px; }
.btn-help:hover { background: #777; }
.help-box { margin: 8px 0; padding: 10px; background: #1a2a3a; border: 1px solid #345; border-radius: 4px; font-size: 11px; line-height: 1.6; color: #bcd; }
.help-box code { background: #000; padding: 1px 4px; border-radius: 2px; font-size: 10px; }
.note { margin-top: 16px; padding-top: 8px; border-top: 1px solid #333; font-size: 10px; color: #888; }
    `,
    $: { app: "#app" },
    ready() {
        if (!this.$.app)
            return;
        const MCP_BASE = "http://127.0.0.1:3000";
        const STORAGE_KEY = "cocos-mcp-recorder-settings";
        const PERSISTED_KEYS = ["fps", "quality", "coefficient", "format", "savePath", "shotFormat"];
        // localStorage から設定を読み込み
        const loadSettings = () => {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                return raw ? JSON.parse(raw) : {};
            }
            catch (_a) {
                return {};
            }
        };
        const saved = loadSettings();
        // プロジェクト設定から autoArchiveRecordings を読み込み
        const loadProjectConfig = () => {
            try {
                const fs = require("fs");
                const path = require("path");
                const p = path.join(Editor.Project.path, "settings", "cocos-creator-mcp.json");
                if (fs.existsSync(p))
                    return JSON.parse(fs.readFileSync(p, "utf-8"));
            }
            catch ( /* ignore */_a) { /* ignore */ }
            return {};
        };
        const projectCfg = loadProjectConfig();
        const app = createAppRec({
            data() {
                var _a, _b, _c, _d, _e, _f, _g;
                return {
                    recording: false,
                    stopping: false,
                    shooting: false,
                    elapsed: "0.0",
                    recordingInfo: "",
                    fps: (_a = saved.fps) !== null && _a !== void 0 ? _a : 30,
                    quality: (_b = saved.quality) !== null && _b !== void 0 ? _b : "medium",
                    coefficient: (_c = saved.coefficient) !== null && _c !== void 0 ? _c : 0.25,
                    format: (_d = saved.format) !== null && _d !== void 0 ? _d : "mp4",
                    savePath: (_e = saved.savePath) !== null && _e !== void 0 ? _e : "temp/recordings",
                    shotFormat: (_f = saved.shotFormat) !== null && _f !== void 0 ? _f : "png",
                    autoArchive: (_g = projectCfg.autoArchiveRecordings) !== null && _g !== void 0 ? _g : false,
                    showArchiveHelp: false,
                    lastResult: null,
                    lastError: false,
                    _startTime: 0,
                    _timer: null,
                    _aliveCheckTimer: null,
                };
            },
            watch: {
                fps() { this.saveSettings(); },
                quality() { this.saveSettings(); },
                coefficient() { this.saveSettings(); },
                format() { this.saveSettings(); },
                savePath() { this.saveSettings(); },
                shotFormat() { this.saveSettings(); },
            },
            methods: {
                saveSettings() {
                    const data = {};
                    for (const key of PERSISTED_KEYS)
                        data[key] = this[key];
                    try {
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
                    }
                    catch ( /* ignore */_a) { /* ignore */ }
                },
                async isPreviewRunning() {
                    var _a, _b, _c;
                    try {
                        const res = await fetch(`${MCP_BASE}/mcp`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                jsonrpc: "2.0", id: 98, method: "tools/call",
                                params: {
                                    name: "debug_game_command",
                                    arguments: { type: "inspect", args: { name: "Canvas" }, timeout: 1500 },
                                },
                            }),
                        });
                        const json = await res.json();
                        const content = (_c = (_b = (_a = json.result) === null || _a === void 0 ? void 0 : _a.content) === null || _b === void 0 ? void 0 : _b[0]) === null || _c === void 0 ? void 0 : _c.text;
                        const parsed = content ? JSON.parse(content) : null;
                        return !!(parsed === null || parsed === void 0 ? void 0 : parsed.success);
                    }
                    catch (_d) {
                        return false;
                    }
                },
                async start() {
                    var _a, _b, _c, _d, _e;
                    this.lastResult = null;
                    if (!await this.isPreviewRunning()) {
                        this.lastResult = { error: "ゲームプレビューが実行されていません。プレビューを開始してから録画してください。" };
                        this.lastError = true;
                        return;
                    }
                    try {
                        const res = await fetch(`${MCP_BASE}/mcp`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                jsonrpc: "2.0",
                                id: 1,
                                method: "tools/call",
                                params: {
                                    name: "debug_record_start",
                                    arguments: {
                                        fps: this.fps,
                                        coefficient: this.coefficient,
                                        format: this.format,
                                        savePath: this.savePath,
                                    },
                                },
                            }),
                        });
                        const json = await res.json();
                        const content = (_c = (_b = (_a = json.result) === null || _a === void 0 ? void 0 : _a.content) === null || _b === void 0 ? void 0 : _b[0]) === null || _c === void 0 ? void 0 : _c.text;
                        const parsed = content ? JSON.parse(content) : null;
                        if ((parsed === null || parsed === void 0 ? void 0 : parsed.success) && ((_d = parsed.data) === null || _d === void 0 ? void 0 : _d.id)) {
                            this.recording = true;
                            const d = parsed.data;
                            const mbps = (d === null || d === void 0 ? void 0 : d.videoBitsPerSecond) ? (d.videoBitsPerSecond / 1000000).toFixed(2) : "?";
                            this.recordingInfo = `${(d === null || d === void 0 ? void 0 : d.canvasWidth) || "?"}x${(d === null || d === void 0 ? void 0 : d.canvasHeight) || "?"} @ ${(d === null || d === void 0 ? void 0 : d.fps) || "?"}fps / ${mbps}Mbps / ${(d === null || d === void 0 ? void 0 : d.mimeType) || ""}`;
                            this._startTime = Date.now();
                            this._timer = setInterval(() => {
                                this.elapsed = ((Date.now() - this._startTime) / 1000).toFixed(1);
                            }, 100);
                            // プレビュー停止検知用ポーリング（2秒毎）
                            this._aliveCheckTimer = setInterval(() => {
                                this.checkPreviewAlive();
                            }, 2000);
                        }
                        else {
                            // 可能な限り詳細なエラー情報を表示
                            const errDetail = ((_e = parsed === null || parsed === void 0 ? void 0 : parsed.data) === null || _e === void 0 ? void 0 : _e.error)
                                || (parsed === null || parsed === void 0 ? void 0 : parsed.error)
                                || ((parsed === null || parsed === void 0 ? void 0 : parsed.data) ? JSON.stringify(parsed.data) : null)
                                || (parsed ? JSON.stringify(parsed).substring(0, 200) : "no response")
                                || "録画開始失敗";
                            this.lastResult = { error: errDetail };
                            this.lastError = true;
                        }
                    }
                    catch (e) {
                        this.lastResult = { error: `通信エラー: ${e.message}` };
                        this.lastError = true;
                    }
                },
                async stop() {
                    var _a, _b, _c, _d, _e;
                    this.stopping = true;
                    try {
                        const res = await fetch(`${MCP_BASE}/mcp`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                jsonrpc: "2.0",
                                id: 2,
                                method: "tools/call",
                                params: {
                                    name: "debug_record_stop",
                                    arguments: { timeout: 60000 },
                                },
                            }),
                        });
                        const json = await res.json();
                        const content = (_c = (_b = (_a = json.result) === null || _a === void 0 ? void 0 : _a.content) === null || _b === void 0 ? void 0 : _b[0]) === null || _c === void 0 ? void 0 : _c.text;
                        const parsed = content ? JSON.parse(content) : null;
                        if ((parsed === null || parsed === void 0 ? void 0 : parsed.success) && ((_d = parsed.data) === null || _d === void 0 ? void 0 : _d.path)) {
                            this.lastResult = { path: parsed.data.path, size: parsed.data.size };
                            this.lastError = false;
                        }
                        else {
                            const errDetail = ((_e = parsed === null || parsed === void 0 ? void 0 : parsed.data) === null || _e === void 0 ? void 0 : _e.error)
                                || (parsed === null || parsed === void 0 ? void 0 : parsed.error)
                                || ((parsed === null || parsed === void 0 ? void 0 : parsed.data) ? JSON.stringify(parsed.data) : null)
                                || "録画停止失敗";
                            this.lastResult = { error: errDetail };
                            this.lastError = true;
                        }
                    }
                    catch (e) {
                        this.lastResult = { error: `通信エラー: ${e.message}` };
                        this.lastError = true;
                    }
                    finally {
                        this.recording = false;
                        this.stopping = false;
                        if (this._timer) {
                            clearInterval(this._timer);
                            this._timer = null;
                        }
                        if (this._aliveCheckTimer) {
                            clearInterval(this._aliveCheckTimer);
                            this._aliveCheckTimer = null;
                        }
                    }
                },
                onQualityChange() {
                    const map = { low: 0.15, medium: 0.25, high: 0.40, ultra: 0.60 };
                    if (this.quality !== "custom")
                        this.coefficient = map[this.quality];
                },
                onCoefChange() {
                    const map = { 0.15: "low", 0.25: "medium", 0.40: "high", 0.60: "ultra" };
                    this.quality = map[this.coefficient] || "custom";
                },
                resetQuality() {
                    this.fps = 30;
                    this.quality = "medium";
                    this.coefficient = 0.25;
                    this.format = "mp4";
                },
                resetSavePath() {
                    this.savePath = "temp/recordings";
                },
                onAutoArchiveChange() {
                    try {
                        const fs = require("fs");
                        const path = require("path");
                        const p = path.join(Editor.Project.path, "settings", "cocos-creator-mcp.json");
                        let cfg = {};
                        if (fs.existsSync(p))
                            cfg = JSON.parse(fs.readFileSync(p, "utf-8"));
                        cfg.autoArchiveRecordings = this.autoArchive;
                        const dir = path.dirname(p);
                        if (!fs.existsSync(dir))
                            fs.mkdirSync(dir, { recursive: true });
                        fs.writeFileSync(p, JSON.stringify(cfg, null, 2), "utf-8");
                    }
                    catch (e) {
                        console.warn("[recorder] 設定保存失敗:", e);
                    }
                },
                async screenshot() {
                    var _a, _b, _c;
                    this.shooting = true;
                    if (!await this.isPreviewRunning()) {
                        this.lastResult = { error: "ゲームプレビューが実行されていません。プレビューを開始してからスクショしてください。" };
                        this.lastError = true;
                        this.shooting = false;
                        return;
                    }
                    try {
                        const res = await fetch(`${MCP_BASE}/mcp`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                jsonrpc: "2.0",
                                id: 3,
                                method: "tools/call",
                                params: {
                                    name: "debug_game_command",
                                    arguments: { type: "screenshot", args: {}, timeout: 5000, maxWidth: 0, imageFormat: this.shotFormat },
                                },
                            }),
                        });
                        const json = await res.json();
                        const content = (_c = (_b = (_a = json.result) === null || _a === void 0 ? void 0 : _a.content) === null || _b === void 0 ? void 0 : _b[0]) === null || _c === void 0 ? void 0 : _c.text;
                        const parsed = content ? JSON.parse(content) : null;
                        if ((parsed === null || parsed === void 0 ? void 0 : parsed.success) && parsed.path) {
                            // savePath 配下にコピー
                            const fs = require("fs");
                            const path = require("path");
                            const projectPath = Editor.Project.path;
                            let destDir = this.savePath || "temp/recordings";
                            if (!path.isAbsolute(destDir))
                                destDir = path.join(projectPath, destDir);
                            if (!fs.existsSync(destDir))
                                fs.mkdirSync(destDir, { recursive: true });
                            const ts = new Date().toISOString().replace(/[:.]/g, "-");
                            const ext = path.extname(parsed.path) || ".png";
                            const destPath = path.join(destDir, `screenshot_${ts}${ext}`);
                            fs.copyFileSync(parsed.path, destPath);
                            // 設定に応じて古いファイルをアーカイブ
                            try {
                                const settingsPath = path.join(projectPath, "settings", "cocos-creator-mcp.json");
                                if (fs.existsSync(settingsPath)) {
                                    const cfg = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
                                    if (cfg.autoArchiveRecordings) {
                                        const { archiveOldFiles } = require("../../archive");
                                        archiveOldFiles(destDir);
                                    }
                                }
                            }
                            catch ( /* ignore */_d) { /* ignore */ }
                            this.lastResult = { kind: "shot", path: destPath, size: parsed.size };
                            this.lastError = false;
                        }
                        else {
                            const errDetail = (parsed === null || parsed === void 0 ? void 0 : parsed.error) || (parsed === null || parsed === void 0 ? void 0 : parsed.message) || "スクショ失敗";
                            this.lastResult = { error: errDetail };
                            this.lastError = true;
                        }
                    }
                    catch (e) {
                        this.lastResult = { error: `通信エラー: ${e.message}` };
                        this.lastError = true;
                    }
                    finally {
                        this.shooting = false;
                    }
                },
                async checkPreviewAlive() {
                    var _a, _b, _c;
                    if (!this.recording)
                        return;
                    try {
                        // MCP経由で軽量なinspectコマンドを送る
                        const res = await fetch(`${MCP_BASE}/mcp`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                jsonrpc: "2.0", id: 99, method: "tools/call",
                                params: {
                                    name: "debug_game_command",
                                    arguments: { type: "inspect", args: { name: "Canvas" }, timeout: 1500 },
                                },
                            }),
                        });
                        const json = await res.json();
                        const content = (_c = (_b = (_a = json.result) === null || _a === void 0 ? void 0 : _a.content) === null || _b === void 0 ? void 0 : _b[0]) === null || _c === void 0 ? void 0 : _c.text;
                        const parsed = content ? JSON.parse(content) : null;
                        if (parsed === null || parsed === void 0 ? void 0 : parsed.success) {
                            // プレビュー生存
                            return;
                        }
                        // 応答なし → プレビュー停止とみなして録画停止状態に
                        console.warn("[PreviewRecorder] preview not responding, stopping recording state");
                        this.recording = false;
                        if (this._timer) {
                            clearInterval(this._timer);
                            this._timer = null;
                        }
                        if (this._aliveCheckTimer) {
                            clearInterval(this._aliveCheckTimer);
                            this._aliveCheckTimer = null;
                        }
                        this.lastResult = { error: "プレビューが停止したため録画を中断しました（動画は保存されません）" };
                        this.lastError = true;
                    }
                    catch (e) {
                        // ネットワークエラーは通信エラーとして無視（一時的かもしれない）
                    }
                },
                async selectSaveFolder() {
                    var _a;
                    try {
                        const result = await Editor.Dialog.select({
                            title: "保存先フォルダを選択",
                            type: "directory",
                            multi: false,
                        });
                        if ((_a = result === null || result === void 0 ? void 0 : result.filePaths) === null || _a === void 0 ? void 0 : _a.length) {
                            const path = require("path");
                            const projectPath = Editor.Project.path;
                            const absPath = result.filePaths[0];
                            // プロジェクト配下なら相対パスで保持
                            const relPath = path.relative(projectPath, absPath);
                            if (!relPath.startsWith("..") && !path.isAbsolute(relPath)) {
                                this.savePath = relPath.replace(/\\/g, "/");
                            }
                            else {
                                this.savePath = absPath;
                            }
                        }
                    }
                    catch (e) {
                        console.error("[PreviewRecorder] selectSaveFolder failed:", e);
                    }
                },
                openSaveFolder() {
                    const path = require("path");
                    const fs = require("fs");
                    const projectPath = Editor.Project.path;
                    let dir = this.savePath || "temp/recordings";
                    if (!path.isAbsolute(dir))
                        dir = path.join(projectPath, dir);
                    if (!fs.existsSync(dir))
                        fs.mkdirSync(dir, { recursive: true });
                    try {
                        const { spawn } = require("child_process");
                        const platform = process.platform;
                        const [cmd, ...args] = platform === "win32"
                            ? ["explorer.exe", dir.replace(/\//g, "\\")]
                            : platform === "darwin"
                                ? ["open", dir]
                                : ["xdg-open", dir];
                        const p = spawn(cmd, args, { detached: true, stdio: "ignore" });
                        p.unref();
                    }
                    catch (e) {
                        console.error("[PreviewRecorder] openSaveFolder failed:", e);
                        this.lastResult = { error: `フォルダを開けませんでした: ${e.message}` };
                        this.lastError = true;
                    }
                },
                openFolder() {
                    var _a;
                    if (!((_a = this.lastResult) === null || _a === void 0 ? void 0 : _a.path))
                        return;
                    const filePath = this.lastResult.path;
                    try {
                        const { shell } = require("electron");
                        if (shell === null || shell === void 0 ? void 0 : shell.showItemInFolder) {
                            shell.showItemInFolder(filePath);
                            return;
                        }
                    }
                    catch (e) { /* fallback */ }
                    // フォールバック: OS別コマンド
                    try {
                        const { exec } = require("child_process");
                        const platform = process.platform;
                        if (platform === "win32") {
                            exec(`explorer.exe /select,"${filePath.replace(/\//g, "\\")}"`);
                        }
                        else if (platform === "darwin") {
                            exec(`open -R "${filePath}"`);
                        }
                        else {
                            const dir = require("path").dirname(filePath);
                            exec(`xdg-open "${dir}"`);
                        }
                    }
                    catch (e) {
                        console.error("[PreviewRecorder] openFolder failed:", e);
                    }
                },
            },
        });
        app.mount(this.$.app);
        panelDataMapRec.set(this, app);
    },
    beforeClose() { },
    close() {
        const app = panelDataMapRec.get(this);
        if (app)
            app.unmount();
        panelDataMapRec.delete(this);
    },
});
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5kZXguanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi9zb3VyY2UvcGFuZWxzL3JlY29yZGVyL2luZGV4LnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiI7QUFBQSxNQUFNLEVBQUUsU0FBUyxFQUFFLFlBQVksRUFBRSxHQUFHLE9BQU8sQ0FBQyxLQUFLLENBQUMsQ0FBQztBQUVuRCxNQUFNLGVBQWUsR0FBRyxJQUFJLE9BQU8sRUFBWSxDQUFDO0FBRWhELE1BQU0sQ0FBQyxPQUFPLEdBQUcsTUFBTSxDQUFDLEtBQUssQ0FBQyxNQUFNLENBQUM7SUFDakMsUUFBUSxFQUFFOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztLQW1GVDtJQUNELEtBQUssRUFBRTs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7S0EyRE47SUFDRCxDQUFDLEVBQUUsRUFBRSxHQUFHLEVBQUUsTUFBTSxFQUFFO0lBQ2xCLEtBQUs7UUFDRCxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQyxHQUFHO1lBQUUsT0FBTztRQUN4QixNQUFNLFFBQVEsR0FBRyx1QkFBdUIsQ0FBQztRQUN6QyxNQUFNLFdBQVcsR0FBRyw2QkFBNkIsQ0FBQztRQUNsRCxNQUFNLGNBQWMsR0FBRyxDQUFDLEtBQUssRUFBRSxTQUFTLEVBQUUsYUFBYSxFQUFFLFFBQVEsRUFBRSxVQUFVLEVBQUUsWUFBWSxDQUFDLENBQUM7UUFDN0YseUJBQXlCO1FBQ3pCLE1BQU0sWUFBWSxHQUFHLEdBQUcsRUFBRTtZQUN0QixJQUFJLENBQUM7Z0JBQ0QsTUFBTSxHQUFHLEdBQUcsWUFBWSxDQUFDLE9BQU8sQ0FBQyxXQUFXLENBQUMsQ0FBQztnQkFDOUMsT0FBTyxHQUFHLENBQUMsQ0FBQyxDQUFDLElBQUksQ0FBQyxLQUFLLENBQUMsR0FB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LGVBQWUsQ0FBQyxHQUFHLENBQUMsSUFBSSxDQUFDLENBQUM7UUFDdEMsSUFBSSxHQUFHO1lBQUUsR0FBRyxDQUFDLE9BQU8sRUFBRSxDQUFDO1FBQ3ZCLGVBQWUsQ0FBQyxNQUFNLENBQUMsSUFBSSxDQUFDLENBQUM7SUFDakMsQ0FBQztDQUNKLENBQUMsQ0FBQyIsInNvdXJjZXNDb250ZW50IjpbImNvbnN0IHsgY3JlYXRlQXBwOiBjcmVhdGVBcHBSZWMgfSA9IHJlcXVpcmUoXCJ2dWVcIik7XG5cbmNvbnN0IHBhbmVsRGF0YU1hcFJlYyA9IG5ldyBXZWFrTWFwPGFueSwgYW55PigpO1xuXG5tb2R1bGUuZXhwb3J0cyA9IEVkaXRvci5QYW5lbC5kZWZpbmUoe1xuICAgIHRlbXBsYXRlOiBgXG48ZGl2IGlkPVwiYXBwXCI+XG4gICAgPGgyPlByZXZpZXcgUmVjb3JkZXI8L2gyPlxuXG4gICAgPGRpdiBjbGFzcz1cImNvbnRyb2xzXCI+XG4gICAgICAgIDxidXR0b24gdi1pZj1cIiFyZWNvcmRpbmdcIiBAY2xpY2s9XCJzdGFydFwiIGNsYXNzPVwiYnRuIGJ0bi1zdGFydFwiPuKXjyDpjLLnlLvplovlp4s8L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiB2LWVsc2UgQGNsaWNrPVwic3RvcFwiIGNsYXNzPVwiYnRuIGJ0bi1zdG9wXCIgOmRpc2FibGVkPVwic3RvcHBpbmdcIj7ilqAg6Yyy55S75YGc5q2ie3sgc3RvcHBpbmcgPyAn5LitLi4uJyA6ICcnIH19PC9idXR0b24+XG4gICAgICAgIDxidXR0b24gQGNsaWNrPVwic2NyZWVuc2hvdFwiIGNsYXNzPVwiYnRuIGJ0bi1zaG90XCIgOmRpc2FibGVkPVwic2hvb3RpbmdcIj7wn5O4IOOCueOCr+OCt+ODp3t7IHNob290aW5nID8gJ+S4rS4uLicgOiAnJyB9fTwvYnV0dG9uPlxuICAgIDwvZGl2PlxuXG4gICAgPGRpdiB2LWlmPVwicmVjb3JkaW5nXCIgY2xhc3M9XCJzdGF0dXMtcm93XCI+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwicmVjLWRvdFwiPuKXjzwvc3Bhbj4gUkVDIDxzdHJvbmc+e3sgZWxhcHNlZCB9fXM8L3N0cm9uZz5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJpbmZvXCI+e3sgcmVjb3JkaW5nSW5mbyB9fTwvc3Bhbj5cbiAgICA8L2Rpdj5cblxuICAgIDxkaXYgY2xhc3M9XCJzZWN0aW9uLXRpdGxlXCI+6Yyy55S76Kit5a6aPC9kaXY+XG4gICAgPGRpdiBjbGFzcz1cInJvd1wiPlxuICAgICAgICA8bGFiZWw+RlBTOjwvbGFiZWw+XG4gICAgICAgIDxpbnB1dCB0eXBlPVwibnVtYmVyXCIgdi1tb2RlbC5udW1iZXI9XCJmcHNcIiA6ZGlzYWJsZWQ9XCJyZWNvcmRpbmdcIiBtaW49XCIxMFwiIG1heD1cIjYwXCIgLz5cbiAgICAgICAgPGxhYmVsPuW9ouW8jzo8L2xhYmVsPlxuICAgICAgICA8c2VsZWN0IHYtbW9kZWw9XCJmb3JtYXRcIiA6ZGlzYWJsZWQ9XCJyZWNvcmRpbmdcIj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJtcDRcIj5NUDQ8L29wdGlvbj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJ3ZWJtXCI+V2ViTTwvb3B0aW9uPlxuICAgICAgICA8L3NlbGVjdD5cbiAgICA8L2Rpdj5cbiAgICA8ZGl2IGNsYXNzPVwicm93XCI+XG4gICAgICAgIDxsYWJlbD7lk4Hos6o6PC9sYWJlbD5cbiAgICAgICAgPHNlbGVjdCB2LW1vZGVsPVwicXVhbGl0eVwiIEBjaGFuZ2U9XCJvblF1YWxpdHlDaGFuZ2VcIiA6ZGlzYWJsZWQ9XCJyZWNvcmRpbmdcIj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJsb3dcIj7kvY48L29wdGlvbj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJtZWRpdW1cIj7kuK08L29wdGlvbj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJoaWdoXCI+6auYPC9vcHRpb24+XG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwidWx0cmFcIj7mnIDpq5g8L29wdGlvbj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJjdXN0b21cIj7jgqvjgrnjgr/jg6A8L29wdGlvbj5cbiAgICAgICAgPC9zZWxlY3Q+XG4gICAgICAgIDxsYWJlbCB0aXRsZT1cIuODk+ODg+ODiOODrOODvOODiCA9IOW5hSDDlyDpq5jjgZUgw5cgRlBTIMOXIOWTgeizquS/guaVsFwiPuWTgeizquS/guaVsDo8L2xhYmVsPlxuICAgICAgICA8aW5wdXQgdHlwZT1cIm51bWJlclwiIHYtbW9kZWwubnVtYmVyPVwiY29lZmZpY2llbnRcIiBAaW5wdXQ9XCJvbkNvZWZDaGFuZ2VcIlxuICAgICAgICAgICAgICAgOmRpc2FibGVkPVwicmVjb3JkaW5nXCIgbWluPVwiMC4wMVwiIG1heD1cIjJcIiBzdGVwPVwiMC4wMVwiIGNsYXNzPVwiY3VzdG9tLWJpdHJhdGVcIlxuICAgICAgICAgICAgICAgdGl0bGU9XCLjg5Pjg4Pjg4jjg6zjg7zjg4ggPSDluYUgw5cg6auY44GVIMOXIEZQUyDDlyDlk4Hos6rkv4LmlbBcIiAvPlxuICAgICAgICA8YnV0dG9uIEBjbGljaz1cInJlc2V0UXVhbGl0eVwiIGNsYXNzPVwiYnRuIGJ0bi1zbWFsbFwiIDpkaXNhYmxlZD1cInJlY29yZGluZ1wiIHRpdGxlPVwi6Yyy55S76Kit5a6a44KS5Yid5pyf5YCk44Gr5oi744GZXCI+4oa6PC9idXR0b24+XG4gICAgPC9kaXY+XG5cbiAgICA8ZGl2IGNsYXNzPVwic2VjdGlvbi10aXRsZVwiPuOCueOCr+OCt+ODp+ioreWumjwvZGl2PlxuICAgIDxkaXYgY2xhc3M9XCJyb3dcIj5cbiAgICAgICAgPGxhYmVsPuW9ouW8jzo8L2xhYmVsPlxuICAgICAgICA8c2VsZWN0IHYtbW9kZWw9XCJzaG90Rm9ybWF0XCIgOmRpc2FibGVkPVwic2hvb3RpbmdcIj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJwbmdcIj5QTkc8L29wdGlvbj5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJ3ZWJwXCI+V2ViUDwvb3B0aW9uPlxuICAgICAgICA8L3NlbGVjdD5cbiAgICA8L2Rpdj5cblxuICAgIDxkaXYgY2xhc3M9XCJzZWN0aW9uLXRpdGxlXCI+5L+d5a2Y5YWIPC9kaXY+XG4gICAgPGRpdiBjbGFzcz1cInJvd1wiPlxuICAgICAgICA8aW5wdXQgdHlwZT1cInRleHRcIiB2LW1vZGVsPVwic2F2ZVBhdGhcIiA6ZGlzYWJsZWQ9XCJyZWNvcmRpbmdcIiBjbGFzcz1cInBhdGgtaW5wdXRcIiBwbGFjZWhvbGRlcj1cInRlbXAvcmVjb3JkaW5nc1wiIC8+XG4gICAgICAgIDxidXR0b24gQGNsaWNrPVwic2VsZWN0U2F2ZUZvbGRlclwiIGNsYXNzPVwiYnRuIGJ0bi1zbWFsbFwiIDpkaXNhYmxlZD1cInJlY29yZGluZ1wiPvCfk4Eg6YG45oqePC9idXR0b24+XG4gICAgICAgIDxidXR0b24gQGNsaWNrPVwicmVzZXRTYXZlUGF0aFwiIGNsYXNzPVwiYnRuIGJ0bi1zbWFsbFwiIDpkaXNhYmxlZD1cInJlY29yZGluZ1wiIHRpdGxlPVwi5L+d5a2Y5YWI44KS5Yid5pyf5YCk44Gr5oi744GZXCI+4oa6PC9idXR0b24+XG4gICAgPC9kaXY+XG4gICAgPGRpdiBjbGFzcz1cInJvd1wiPlxuICAgICAgICA8YnV0dG9uIEBjbGljaz1cIm9wZW5TYXZlRm9sZGVyXCIgY2xhc3M9XCJidG4gYnRuLXNtYWxsXCI+8J+TgiDkv53lrZjjg5Xjgqnjg6vjg4DjgpLplovjgY88L2J1dHRvbj5cbiAgICAgICAgPGxhYmVsIGNsYXNzPVwiY2hlY2tib3gtbGFiZWxcIiB0aXRsZT1cIk9O44Gr44GZ44KL44Go44CB6Yyy55S7L+OCueOCr+OCt+ODp+S/neWtmOaZguOBqzI05pmC6ZaT5Lul5LiK5YmN44Gu44OV44Kh44Kk44Or44KSIE9MRF95eXl5TU0g44OV44Kp44Or44OA44Gr6Ieq5YuV56e75YuV44GX44G+44GZXCI+PGlucHV0IHR5cGU9XCJjaGVja2JveFwiIHYtbW9kZWw9XCJhdXRvQXJjaGl2ZVwiIEBjaGFuZ2U9XCJvbkF1dG9BcmNoaXZlQ2hhbmdlXCIgLz4g5Y+k44GE44OV44Kh44Kk44Or44KS6Ieq5YuV5pW055CGPC9sYWJlbD5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4taGVscFwiIEBjbGljaz1cInNob3dBcmNoaXZlSGVscCA9ICFzaG93QXJjaGl2ZUhlbHBcIiB0aXRsZT1cIuiHquWLleaVtOeQhuOBruiqrOaYjlwiPj88L2J1dHRvbj5cbiAgICA8L2Rpdj5cbiAgICA8ZGl2IHYtaWY9XCJzaG93QXJjaGl2ZUhlbHBcIiBjbGFzcz1cImhlbHAtYm94XCI+XG4gICAgICAgIDxzdHJvbmc+6Ieq5YuV5pW055CG44Gr44Gk44GE44GmPC9zdHJvbmc+PGJyPlxuICAgICAgICBPTuOBq+OBmeOCi+OBqOOAgemMsueUu+OChOOCueOCr+OCt+ODp+OCkuS/neWtmOOBmeOCi+OBn+OBs+OBq+OAgTI05pmC6ZaT5Lul5LiK5YmN44Gu5Y+k44GE44OV44Kh44Kk44Or44KSPGJyPlxuICAgICAgICA8Y29kZT5PTERfeXl5eU1NLzwvY29kZT4g44OV44Kp44Or44OA77yI5L6LOiBPTERfMjAyNjA0L++8ieOBq+iHquWLleOBp+enu+WLleOBl+OBvuOBmeOAgjxicj5cbiAgICAgICAg5L+d5a2Y44OV44Kp44Or44OA55u05LiL44Gr44Gv55u06L+R44Gu44OV44Kh44Kk44Or44Gg44GR44GM5q6L44KK44CB5pW055CG44GV44KM44Gf54q25oWL44KS5L+d44Gm44G+44GZ44CCXG4gICAgPC9kaXY+XG5cbiAgICA8ZGl2IHYtaWY9XCJsYXN0UmVzdWx0XCIgY2xhc3M9XCJyZXN1bHRcIiA6Y2xhc3M9XCJsYXN0RXJyb3IgPyAnZXJyb3InIDogJ3N1Y2Nlc3MnXCI+XG4gICAgICAgIDxkaXYgdi1pZj1cIiFsYXN0RXJyb3JcIj5cbiAgICAgICAgICAgIDxzdHJvbmc+4pyTIHt7IGxhc3RSZXN1bHQua2luZCA9PT0gJ3Nob3QnID8gJ+OCueOCr+OCt+ODp+S/neWtmCcgOiAn6Yyy55S75a6M5LqGJyB9fTwvc3Ryb25nPjxicj5cbiAgICAgICAgICAgIDxjb2RlPnt7IGxhc3RSZXN1bHQucGF0aCB9fTwvY29kZT48YnI+XG4gICAgICAgICAgICB7eyAobGFzdFJlc3VsdC5zaXplIC8gMTAyNCkudG9GaXhlZCgxKSB9fSBLQlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiB2LWVsc2U+XG4gICAgICAgICAgICA8c3Ryb25nPuKclyDjgqjjg6njg7w6PC9zdHJvbmc+IHt7IGxhc3RSZXN1bHQuZXJyb3IgfHwgbGFzdFJlc3VsdC5tZXNzYWdlIHx8ICd1bmtub3duJyB9fVxuICAgICAgICA8L2Rpdj5cbiAgICA8L2Rpdj5cblxuICAgIDxkaXYgY2xhc3M9XCJub3RlXCI+XG4gICAgICAgIOKAuyDjgrLjg7zjg6Djg5fjg6zjg5Pjg6Xjg7zlrp/ooYzkuK3jgavkvb/jgaPjgabjgY/jgaDjgZXjgYTvvIhHYW1lRGVidWdDbGllbnTjgYzlv4XopoHvvIlcbiAgICA8L2Rpdj5cbjwvZGl2PlxuICAgIGAsXG4gICAgc3R5bGU6IGBcbiNhcHAgeyBwYWRkaW5nOiAxNnB4OyBmb250LWZhbWlseTogc2Fucy1zZXJpZjsgY29sb3I6ICNjY2M7IGZvbnQtc2l6ZTogMTJweDsgfVxuaDIgeyBtYXJnaW46IDAgMCAxMnB4IDA7IGZvbnQtc2l6ZTogMThweDsgfVxuLmNvbnRyb2xzIHsgbWFyZ2luOiAxMnB4IDA7IH1cbi5idG4ge1xuICAgIHBhZGRpbmc6IDEwcHggMjBweDtcbiAgICBjb2xvcjogI2ZmZjtcbiAgICBib3JkZXI6IG5vbmU7XG4gICAgYm9yZGVyLXJhZGl1czogNHB4O1xuICAgIGN1cnNvcjogcG9pbnRlcjtcbiAgICBmb250LXNpemU6IDE0cHg7XG4gICAgZm9udC13ZWlnaHQ6IGJvbGQ7XG59XG4uYnRuOmRpc2FibGVkIHsgYmFja2dyb3VuZDogIzU1NTsgY29sb3I6ICM5OTk7IGN1cnNvcjogbm90LWFsbG93ZWQ7IH1cbi5idG4tc3RhcnQgeyBiYWNrZ3JvdW5kOiAjZDQ0OyB9XG4uYnRuLXN0YXJ0OmhvdmVyIHsgYmFja2dyb3VuZDogI2U1NTsgfVxuLmJ0bi1zdG9wIHsgYmFja2dyb3VuZDogIzg4ODsgfVxuLmJ0bi1zdG9wOmhvdmVyIHsgYmFja2dyb3VuZDogIzk5OTsgfVxuLmJ0bi1zaG90IHsgYmFja2dyb3VuZDogIzQ2ODsgbWFyZ2luLWxlZnQ6IDhweDsgfVxuLmJ0bi1zaG90OmhvdmVyIHsgYmFja2dyb3VuZDogIzU3OTsgfVxuLnNlY3Rpb24tdGl0bGUge1xuICAgIG1hcmdpbi10b3A6IDE0cHg7XG4gICAgbWFyZ2luLWJvdHRvbTogNHB4O1xuICAgIHBhZGRpbmc6IDRweCAwIDNweCAwO1xuICAgIGZvbnQtc2l6ZTogMTFweDtcbiAgICBmb250LXdlaWdodDogYm9sZDtcbiAgICBjb2xvcjogIzhhZjtcbiAgICBib3JkZXItYm90dG9tOiAxcHggc29saWQgIzMzMztcbn1cbi5idG4tc21hbGwge1xuICAgIHBhZGRpbmc6IDRweCAxMHB4O1xuICAgIGJhY2tncm91bmQ6ICM0YTg7XG4gICAgZm9udC1zaXplOiAxMXB4O1xuICAgIG1hcmdpbi1sZWZ0OiA4cHg7XG4gICAgZm9udC13ZWlnaHQ6IG5vcm1hbDtcbn1cbi5idG4tc21hbGw6aG92ZXIgeyBiYWNrZ3JvdW5kOiAjNWI5OyB9XG4uc3RhdHVzLXJvdyB7IG1hcmdpbjogMTBweCAwOyBmb250LXNpemU6IDE0cHg7IH1cbi5yZWMtZG90IHsgY29sb3I6ICNmNDQ7IGFuaW1hdGlvbjogYmxpbmsgMXMgaW5maW5pdGU7IH1cbkBrZXlmcmFtZXMgYmxpbmsgeyA1MCUgeyBvcGFjaXR5OiAwLjM7IH0gfVxuLmluZm8geyBjb2xvcjogIzg4ODsgZm9udC1zaXplOiAxMXB4OyBtYXJnaW4tbGVmdDogOHB4OyB9XG4ucm93IHsgbWFyZ2luOiAxMHB4IDA7IGRpc3BsYXk6IGZsZXg7IGFsaWduLWl0ZW1zOiBjZW50ZXI7IGdhcDogOHB4OyBmbGV4LXdyYXA6IG5vd3JhcDsgfVxuLnJvdyBsYWJlbCB7IGZvbnQtc2l6ZTogMTJweDsgfVxuLnJvdyBpbnB1dCB7IHdpZHRoOiA2MHB4OyBwYWRkaW5nOiA0cHggOHB4OyBiYWNrZ3JvdW5kOiAjMjIyOyBjb2xvcjogI2NjYzsgYm9yZGVyOiAxcHggc29saWQgIzQ0NDsgYm9yZGVyLXJhZGl1czogM3B4OyB9XG4ucm93IHNlbGVjdCB7IHBhZGRpbmc6IDRweCA4cHg7IGJhY2tncm91bmQ6ICMyMjI7IGNvbG9yOiAjY2NjOyBib3JkZXI6IDFweCBzb2xpZCAjNDQ0OyBib3JkZXItcmFkaXVzOiAzcHg7IH1cbi5wYXRoLWlucHV0IHsgZmxleDogMTsgbWluLXdpZHRoOiAyMDBweDsgd2lkdGg6IGF1dG8gIWltcG9ydGFudDsgZm9udC1mYW1pbHk6IG1vbm9zcGFjZTsgfVxuLmN1c3RvbS1iaXRyYXRlIHsgd2lkdGg6IDcwcHggIWltcG9ydGFudDsgfVxuLnVuaXQgeyBmb250LXNpemU6IDExcHg7IGNvbG9yOiAjODg4OyB9XG4ucmVzdWx0IHsgbWFyZ2luOiAxMnB4IDA7IHBhZGRpbmc6IDEwcHg7IGJvcmRlci1yYWRpdXM6IDRweDsgZm9udC1zaXplOiAxMnB4OyBsaW5lLWhlaWdodDogMS41OyB9XG4ucmVzdWx0LnN1Y2Nlc3MgeyBiYWNrZ3JvdW5kOiAjMWEzYTFhOyBjb2xvcjogI2FmYTsgfVxuLnJlc3VsdC5lcnJvciB7IGJhY2tncm91bmQ6ICMzYTFhMWE7IGNvbG9yOiAjZmFhOyB9XG4ucmVzdWx0IGNvZGUgeyBmb250LXNpemU6IDEwcHg7IHdvcmQtYnJlYWs6IGJyZWFrLWFsbDsgYmFja2dyb3VuZDogIzAwMDsgcGFkZGluZzogMnB4IDRweDsgYm9yZGVyLXJhZGl1czogMnB4OyB9XG4uY2hlY2tib3gtbGFiZWwgeyBmb250LXNpemU6IDEycHg7IGRpc3BsYXk6IGZsZXg7IGFsaWduLWl0ZW1zOiBjZW50ZXI7IGdhcDogNHB4OyBtYXJnaW4tbGVmdDogYXV0bzsgY3Vyc29yOiBwb2ludGVyOyB9XG4uY2hlY2tib3gtbGFiZWwgaW5wdXRbdHlwZT1cImNoZWNrYm94XCJdIHsgY3Vyc29yOiBwb2ludGVyOyB9XG4uYnRuLWhlbHAgeyBwYWRkaW5nOiAycHggN3B4OyBiYWNrZ3JvdW5kOiAjNTU1OyBmb250LXNpemU6IDExcHg7IGZvbnQtd2VpZ2h0OiBib2xkOyBib3JkZXItcmFkaXVzOiA1MCU7IG1pbi13aWR0aDogMjBweDsgbWFyZ2luLWxlZnQ6IDRweDsgfVxuLmJ0bi1oZWxwOmhvdmVyIHsgYmFja2dyb3VuZDogIzc3NzsgfVxuLmhlbHAtYm94IHsgbWFyZ2luOiA4cHggMDsgcGFkZGluZzogMTBweDsgYmFja2dyb3VuZDogIzFhMmEzYTsgYm9yZGVyOiAxcHggc29saWQgIzM0NTsgYm9yZGVyLXJhZGl1czogNHB4OyBmb250LXNpemU6IDExcHg7IGxpbmUtaGVpZ2h0OiAxLjY7IGNvbG9yOiAjYmNkOyB9XG4uaGVscC1ib3ggY29kZSB7IGJhY2tncm91bmQ6ICMwMDA7IHBhZGRpbmc6IDFweCA0cHg7IGJvcmRlci1yYWRpdXM6IDJweDsgZm9udC1zaXplOiAxMHB4OyB9XG4ubm90ZSB7IG1hcmdpbi10b3A6IDE2cHg7IHBhZGRpbmctdG9wOiA4cHg7IGJvcmRlci10b3A6IDFweCBzb2xpZCAjMzMzOyBmb250LXNpemU6IDEwcHg7IGNvbG9yOiAjODg4OyB9XG4gICAgYCxcbiAgICAkOiB7IGFwcDogXCIjYXBwXCIgfSxcbiAgICByZWFkeSgpIHtcbiAgICAgICAgaWYgKCF0aGlzLiQuYXBwKSByZXR1cm47XG4gICAgICAgIGNvbnN0IE1DUF9CQVNFID0gXCJodHRwOi8vMTI3LjAuMC4xOjMwMDBcIjtcbiAgICAgICAgY29uc3QgU1RPUkFHRV9LRVkgPSBcImNvY29zLW1jcC1yZWNvcmRlci1zZXR0aW5nc1wiO1xuICAgICAgICBjb25zdCBQRVJTSVNURURfS0VZUyA9IFtcImZwc1wiLCBcInF1YWxpdHlcIiwgXCJjb2VmZmljaWVudFwiLCBcImZvcm1hdFwiLCBcInNhdmVQYXRoXCIsIFwic2hvdEZvcm1hdFwiXTtcbiAgICAgICAgLy8gbG9jYWxTdG9yYWdlIOOBi+OCieioreWumuOCkuiqreOBv+i+vOOBv1xuICAgICAgICBjb25zdCBsb2FkU2V0dGluZ3MgPSAoKSA9PiB7XG4gICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IHJhdyA9IGxvY2FsU3RvcmFnZS5nZXRJdGVtKFNUT1JBR0VfS0VZKTtcbiAgICAgICAgICAgICAgICByZXR1cm4gcmF3ID8gSlNPTi5wYXJzZShyYXcpIDoge307XG4gICAgICAgICAgICB9IGNhdGNoIHsgcmV0dXJuIHt9OyB9XG4gICAgICAgIH07XG4gICAgICAgIGNvbnN0IHNhdmVkID0gbG9hZFNldHRpbmdzKCk7XG4gICAgICAgIC8vIOODl+ODreOCuOOCp+OCr+ODiOioreWumuOBi+OCiSBhdXRvQXJjaGl2ZVJlY29yZGluZ3Mg44KS6Kqt44G/6L6844G/XG4gICAgICAgIGNvbnN0IGxvYWRQcm9qZWN0Q29uZmlnID0gKCkgPT4ge1xuICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBmcyA9IHJlcXVpcmUoXCJmc1wiKTtcbiAgICAgICAgICAgICAgICBjb25zdCBwYXRoID0gcmVxdWlyZShcInBhdGhcIik7XG4gICAgICAgICAgICAgICAgY29uc3QgcCA9IHBhdGguam9pbihFZGl0b3IuUHJvamVjdC5wYXRoLCBcInNldHRpbmdzXCIsIFwiY29jb3MtY3JlYXRvci1tY3AuanNvblwiKTtcbiAgICAgICAgICAgICAgICBpZiAoZnMuZXhpc3RzU3luYyhwKSkgcmV0dXJuIEpTT04ucGFyc2UoZnMucmVhZEZpbGVTeW5jKHAsIFwidXRmLThcIikpO1xuICAgICAgICAgICAgfSBjYXRjaCB7IC8qIGlnbm9yZSAqLyB9XG4gICAgICAgICAgICByZXR1cm4ge307XG4gICAgICAgIH07XG4gICAgICAgIGNvbnN0IHByb2plY3RDZmcgPSBsb2FkUHJvamVjdENvbmZpZygpO1xuICAgICAgICBjb25zdCBhcHAgPSBjcmVhdGVBcHBSZWMoe1xuICAgICAgICAgICAgZGF0YSgpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICAgICAgICByZWNvcmRpbmc6IGZhbHNlLFxuICAgICAgICAgICAgICAgICAgICBzdG9wcGluZzogZmFsc2UsXG4gICAgICAgICAgICAgICAgICAgIHNob290aW5nOiBmYWxzZSxcbiAgICAgICAgICAgICAgICAgICAgZWxhcHNlZDogXCIwLjBcIixcbiAgICAgICAgICAgICAgICAgICAgcmVjb3JkaW5nSW5mbzogXCJcIixcbiAgICAgICAgICAgICAgICAgICAgZnBzOiBzYXZlZC5mcHMgPz8gMzAsXG4gICAgICAgICAgICAgICAgICAgIHF1YWxpdHk6IHNhdmVkLnF1YWxpdHkgPz8gXCJtZWRpdW1cIixcbiAgICAgICAgICAgICAgICAgICAgY29lZmZpY2llbnQ6IHNhdmVkLmNvZWZmaWNpZW50ID8/IDAuMjUsXG4gICAgICAgICAgICAgICAgICAgIGZvcm1hdDogc2F2ZWQuZm9ybWF0ID8/IFwibXA0XCIsXG4gICAgICAgICAgICAgICAgICAgIHNhdmVQYXRoOiBzYXZlZC5zYXZlUGF0aCA/PyBcInRlbXAvcmVjb3JkaW5nc1wiLFxuICAgICAgICAgICAgICAgICAgICBzaG90Rm9ybWF0OiBzYXZlZC5zaG90Rm9ybWF0ID8/IFwicG5nXCIsXG4gICAgICAgICAgICAgICAgICAgIGF1dG9BcmNoaXZlOiBwcm9qZWN0Q2ZnLmF1dG9BcmNoaXZlUmVjb3JkaW5ncyA/PyBmYWxzZSxcbiAgICAgICAgICAgICAgICAgICAgc2hvd0FyY2hpdmVIZWxwOiBmYWxzZSxcbiAgICAgICAgICAgICAgICAgICAgbGFzdFJlc3VsdDogbnVsbCBhcyBhbnksXG4gICAgICAgICAgICAgICAgICAgIGxhc3RFcnJvcjogZmFsc2UsXG4gICAgICAgICAgICAgICAgICAgIF9zdGFydFRpbWU6IDAsXG4gICAgICAgICAgICAgICAgICAgIF90aW1lcjogbnVsbCBhcyBhbnksXG4gICAgICAgICAgICAgICAgICAgIF9hbGl2ZUNoZWNrVGltZXI6IG51bGwgYXMgYW55LFxuICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAgd2F0Y2g6IHtcbiAgICAgICAgICAgICAgICBmcHModGhpczogYW55KSB7IHRoaXMuc2F2ZVNldHRpbmdzKCk7IH0sXG4gICAgICAgICAgICAgICAgcXVhbGl0eSh0aGlzOiBhbnkpIHsgdGhpcy5zYXZlU2V0dGluZ3MoKTsgfSxcbiAgICAgICAgICAgICAgICBjb2VmZmljaWVudCh0aGlzOiBhbnkpIHsgdGhpcy5zYXZlU2V0dGluZ3MoKTsgfSxcbiAgICAgICAgICAgICAgICBmb3JtYXQodGhpczogYW55KSB7IHRoaXMuc2F2ZVNldHRpbmdzKCk7IH0sXG4gICAgICAgICAgICAgICAgc2F2ZVBhdGgodGhpczogYW55KSB7IHRoaXMuc2F2ZVNldHRpbmdzKCk7IH0sXG4gICAgICAgICAgICAgICAgc2hvdEZvcm1hdCh0aGlzOiBhbnkpIHsgdGhpcy5zYXZlU2V0dGluZ3MoKTsgfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICBtZXRob2RzOiB7XG4gICAgICAgICAgICAgICAgc2F2ZVNldHRpbmdzKHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBkYXRhOiBhbnkgPSB7fTtcbiAgICAgICAgICAgICAgICAgICAgZm9yIChjb25zdCBrZXkgb2YgUEVSU0lTVEVEX0tFWVMpIGRhdGFba2V5XSA9IHRoaXNba2V5XTtcbiAgICAgICAgICAgICAgICAgICAgdHJ5IHsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oU1RPUkFHRV9LRVksIEpTT04uc3RyaW5naWZ5KGRhdGEpKTsgfSBjYXRjaCB7IC8qIGlnbm9yZSAqLyB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBhc3luYyBpc1ByZXZpZXdSdW5uaW5nKHRoaXM6IGFueSk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goYCR7TUNQX0JBU0V9L21jcGAsIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBtZXRob2Q6IFwiUE9TVFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGhlYWRlcnM6IHsgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGpzb25ycGM6IFwiMi4wXCIsIGlkOiA5OCwgbWV0aG9kOiBcInRvb2xzL2NhbGxcIixcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgcGFyYW1zOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBuYW1lOiBcImRlYnVnX2dhbWVfY29tbWFuZFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgYXJndW1lbnRzOiB7IHR5cGU6IFwiaW5zcGVjdFwiLCBhcmdzOiB7IG5hbWU6IFwiQ2FudmFzXCIgfSwgdGltZW91dDogMTUwMCB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBqc29uID0gYXdhaXQgcmVzLmpzb24oKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGNvbnRlbnQgPSBqc29uLnJlc3VsdD8uY29udGVudD8uWzBdPy50ZXh0O1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcGFyc2VkID0gY29udGVudCA/IEpTT04ucGFyc2UoY29udGVudCkgOiBudWxsO1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuICEhcGFyc2VkPy5zdWNjZXNzO1xuICAgICAgICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgYXN5bmMgc3RhcnQodGhpczogYW55KSB7XG4gICAgICAgICAgICAgICAgICAgIHRoaXMubGFzdFJlc3VsdCA9IG51bGw7XG4gICAgICAgICAgICAgICAgICAgIGlmICghYXdhaXQgdGhpcy5pc1ByZXZpZXdSdW5uaW5nKCkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMubGFzdFJlc3VsdCA9IHsgZXJyb3I6IFwi44Ky44O844Og44OX44Os44OT44Ol44O844GM5a6f6KGM44GV44KM44Gm44GE44G+44Gb44KT44CC44OX44Os44OT44Ol44O844KS6ZaL5aeL44GX44Gm44GL44KJ6Yyy55S744GX44Gm44GP44Gg44GV44GE44CCXCIgfTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMubGFzdEVycm9yID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goYCR7TUNQX0JBU0V9L21jcGAsIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBtZXRob2Q6IFwiUE9TVFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGhlYWRlcnM6IHsgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGpzb25ycGM6IFwiMi4wXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlkOiAxLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBtZXRob2Q6IFwidG9vbHMvY2FsbFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBwYXJhbXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIG5hbWU6IFwiZGVidWdfcmVjb3JkX3N0YXJ0XCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBhcmd1bWVudHM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBmcHM6IHRoaXMuZnBzLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvZWZmaWNpZW50OiB0aGlzLmNvZWZmaWNpZW50LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGZvcm1hdDogdGhpcy5mb3JtYXQsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgc2F2ZVBhdGg6IHRoaXMuc2F2ZVBhdGgsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBqc29uID0gYXdhaXQgcmVzLmpzb24oKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGNvbnRlbnQgPSBqc29uLnJlc3VsdD8uY29udGVudD8uWzBdPy50ZXh0O1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcGFyc2VkID0gY29udGVudCA/IEpTT04ucGFyc2UoY29udGVudCkgOiBudWxsO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHBhcnNlZD8uc3VjY2VzcyAmJiBwYXJzZWQuZGF0YT8uaWQpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnJlY29yZGluZyA9IHRydWU7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZCA9IHBhcnNlZC5kYXRhO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IG1icHMgPSBkPy52aWRlb0JpdHNQZXJTZWNvbmQgPyAoZC52aWRlb0JpdHNQZXJTZWNvbmQgLyAxXzAwMF8wMDApLnRvRml4ZWQoMikgOiBcIj9cIjtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnJlY29yZGluZ0luZm8gPSBgJHtkPy5jYW52YXNXaWR0aCB8fCBcIj9cIn14JHtkPy5jYW52YXNIZWlnaHQgfHwgXCI/XCJ9IEAgJHtkPy5mcHMgfHwgXCI/XCJ9ZnBzIC8gJHttYnBzfU1icHMgLyAke2Q/Lm1pbWVUeXBlIHx8IFwiXCJ9YDtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLl9zdGFydFRpbWUgPSBEYXRlLm5vdygpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMuX3RpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmVsYXBzZWQgPSAoKERhdGUubm93KCkgLSB0aGlzLl9zdGFydFRpbWUpIC8gMTAwMCkudG9GaXhlZCgxKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LCAxMDApO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC8vIOODl+ODrOODk+ODpeODvOWBnOatouaknOefpeeUqOODneODvOODquODs+OCsO+8iDLnp5Lmr47vvIlcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLl9hbGl2ZUNoZWNrVGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMuY2hlY2tQcmV2aWV3QWxpdmUoKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LCAyMDAwKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLy8g5Y+v6IO944Gq6ZmQ44KK6Kmz57Sw44Gq44Ko44Op44O85oOF5aCx44KS6KGo56S6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZXJyRGV0YWlsID0gcGFyc2VkPy5kYXRhPy5lcnJvclxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8fCBwYXJzZWQ/LmVycm9yXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHx8IChwYXJzZWQ/LmRhdGEgPyBKU09OLnN0cmluZ2lmeShwYXJzZWQuZGF0YSkgOiBudWxsKVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB8fCAocGFyc2VkID8gSlNPTi5zdHJpbmdpZnkocGFyc2VkKS5zdWJzdHJpbmcoMCwgMjAwKSA6IFwibm8gcmVzcG9uc2VcIilcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgfHwgXCLpjLLnlLvplovlp4vlpLHmlZdcIjtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RSZXN1bHQgPSB7IGVycm9yOiBlcnJEZXRhaWwgfTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RFcnJvciA9IHRydWU7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0UmVzdWx0ID0geyBlcnJvcjogYOmAmuS/oeOCqOODqeODvDogJHtlLm1lc3NhZ2V9YCB9O1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0RXJyb3IgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBhc3luYyBzdG9wKHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICB0aGlzLnN0b3BwaW5nID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKGAke01DUF9CQVNFfS9tY3BgLCB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgbWV0aG9kOiBcIlBPU1RcIixcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBoZWFkZXJzOiB7IFwiQ29udGVudC1UeXBlXCI6IFwiYXBwbGljYXRpb24vanNvblwiIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgYm9keTogSlNPTi5zdHJpbmdpZnkoe1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBqc29ucnBjOiBcIjIuMFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZDogMixcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgbWV0aG9kOiBcInRvb2xzL2NhbGxcIixcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgcGFyYW1zOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBuYW1lOiBcImRlYnVnX3JlY29yZF9zdG9wXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBhcmd1bWVudHM6IHsgdGltZW91dDogNjAwMDAgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9KSxcbiAgICAgICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QganNvbiA9IGF3YWl0IHJlcy5qc29uKCk7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBjb250ZW50ID0ganNvbi5yZXN1bHQ/LmNvbnRlbnQ/LlswXT8udGV4dDtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHBhcnNlZCA9IGNvbnRlbnQgPyBKU09OLnBhcnNlKGNvbnRlbnQpIDogbnVsbDtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChwYXJzZWQ/LnN1Y2Nlc3MgJiYgcGFyc2VkLmRhdGE/LnBhdGgpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RSZXN1bHQgPSB7IHBhdGg6IHBhcnNlZC5kYXRhLnBhdGgsIHNpemU6IHBhcnNlZC5kYXRhLnNpemUgfTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RFcnJvciA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBlcnJEZXRhaWwgPSBwYXJzZWQ/LmRhdGE/LmVycm9yXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHx8IHBhcnNlZD8uZXJyb3JcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgfHwgKHBhcnNlZD8uZGF0YSA/IEpTT04uc3RyaW5naWZ5KHBhcnNlZC5kYXRhKSA6IG51bGwpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHx8IFwi6Yyy55S75YGc5q2i5aSx5pWXXCI7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0UmVzdWx0ID0geyBlcnJvcjogZXJyRGV0YWlsIH07XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0RXJyb3IgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMubGFzdFJlc3VsdCA9IHsgZXJyb3I6IGDpgJrkv6Hjgqjjg6njg7w6ICR7ZS5tZXNzYWdlfWAgfTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMubGFzdEVycm9yID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMucmVjb3JkaW5nID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnN0b3BwaW5nID0gZmFsc2U7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAodGhpcy5fdGltZXIpIHsgY2xlYXJJbnRlcnZhbCh0aGlzLl90aW1lcik7IHRoaXMuX3RpbWVyID0gbnVsbDsgfVxuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHRoaXMuX2FsaXZlQ2hlY2tUaW1lcikgeyBjbGVhckludGVydmFsKHRoaXMuX2FsaXZlQ2hlY2tUaW1lcik7IHRoaXMuX2FsaXZlQ2hlY2tUaW1lciA9IG51bGw7IH1cbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgb25RdWFsaXR5Q2hhbmdlKHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBtYXA6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7IGxvdzogMC4xNSwgbWVkaXVtOiAwLjI1LCBoaWdoOiAwLjQwLCB1bHRyYTogMC42MCB9O1xuICAgICAgICAgICAgICAgICAgICBpZiAodGhpcy5xdWFsaXR5ICE9PSBcImN1c3RvbVwiKSB0aGlzLmNvZWZmaWNpZW50ID0gbWFwW3RoaXMucXVhbGl0eV07XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBvbkNvZWZDaGFuZ2UodGhpczogYW55KSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IG1hcDogUmVjb3JkPG51bWJlciwgc3RyaW5nPiA9IHsgMC4xNTogXCJsb3dcIiwgMC4yNTogXCJtZWRpdW1cIiwgMC40MDogXCJoaWdoXCIsIDAuNjA6IFwidWx0cmFcIiB9O1xuICAgICAgICAgICAgICAgICAgICB0aGlzLnF1YWxpdHkgPSBtYXBbdGhpcy5jb2VmZmljaWVudF0gfHwgXCJjdXN0b21cIjtcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIHJlc2V0UXVhbGl0eSh0aGlzOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5mcHMgPSAzMDtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5xdWFsaXR5ID0gXCJtZWRpdW1cIjtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5jb2VmZmljaWVudCA9IDAuMjU7XG4gICAgICAgICAgICAgICAgICAgIHRoaXMuZm9ybWF0ID0gXCJtcDRcIjtcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgIHJlc2V0U2F2ZVBhdGgodGhpczogYW55KSB7XG4gICAgICAgICAgICAgICAgICAgIHRoaXMuc2F2ZVBhdGggPSBcInRlbXAvcmVjb3JkaW5nc1wiO1xuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgb25BdXRvQXJjaGl2ZUNoYW5nZSh0aGlzOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGZzID0gcmVxdWlyZShcImZzXCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcGF0aCA9IHJlcXVpcmUoXCJwYXRoXCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcCA9IHBhdGguam9pbihFZGl0b3IuUHJvamVjdC5wYXRoLCBcInNldHRpbmdzXCIsIFwiY29jb3MtY3JlYXRvci1tY3AuanNvblwiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGxldCBjZmc6IGFueSA9IHt9O1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGZzLmV4aXN0c1N5bmMocCkpIGNmZyA9IEpTT04ucGFyc2UoZnMucmVhZEZpbGVTeW5jKHAsIFwidXRmLThcIikpO1xuICAgICAgICAgICAgICAgICAgICAgICAgY2ZnLmF1dG9BcmNoaXZlUmVjb3JkaW5ncyA9IHRoaXMuYXV0b0FyY2hpdmU7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBkaXIgPSBwYXRoLmRpcm5hbWUocCk7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoIWZzLmV4aXN0c1N5bmMoZGlyKSkgZnMubWtkaXJTeW5jKGRpciwgeyByZWN1cnNpdmU6IHRydWUgfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBmcy53cml0ZUZpbGVTeW5jKHAsIEpTT04uc3RyaW5naWZ5KGNmZywgbnVsbCwgMiksIFwidXRmLThcIik7XG4gICAgICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnNvbGUud2FybihcIltyZWNvcmRlcl0g6Kit5a6a5L+d5a2Y5aSx5pWXOlwiLCBlKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgYXN5bmMgc2NyZWVuc2hvdCh0aGlzOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgdGhpcy5zaG9vdGluZyA9IHRydWU7XG4gICAgICAgICAgICAgICAgICAgIGlmICghYXdhaXQgdGhpcy5pc1ByZXZpZXdSdW5uaW5nKCkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMubGFzdFJlc3VsdCA9IHsgZXJyb3I6IFwi44Ky44O844Og44OX44Os44OT44Ol44O844GM5a6f6KGM44GV44KM44Gm44GE44G+44Gb44KT44CC44OX44Os44OT44Ol44O844KS6ZaL5aeL44GX44Gm44GL44KJ44K544Kv44K344On44GX44Gm44GP44Gg44GV44GE44CCXCIgfTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMubGFzdEVycm9yID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMuc2hvb3RpbmcgPSBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goYCR7TUNQX0JBU0V9L21jcGAsIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBtZXRob2Q6IFwiUE9TVFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGhlYWRlcnM6IHsgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGpzb25ycGM6IFwiMi4wXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlkOiAzLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBtZXRob2Q6IFwidG9vbHMvY2FsbFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBwYXJhbXM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIG5hbWU6IFwiZGVidWdfZ2FtZV9jb21tYW5kXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBhcmd1bWVudHM6IHsgdHlwZTogXCJzY3JlZW5zaG90XCIsIGFyZ3M6IHt9LCB0aW1lb3V0OiA1MDAwLCBtYXhXaWR0aDogMCwgaW1hZ2VGb3JtYXQ6IHRoaXMuc2hvdEZvcm1hdCB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBqc29uID0gYXdhaXQgcmVzLmpzb24oKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGNvbnRlbnQgPSBqc29uLnJlc3VsdD8uY29udGVudD8uWzBdPy50ZXh0O1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcGFyc2VkID0gY29udGVudCA/IEpTT04ucGFyc2UoY29udGVudCkgOiBudWxsO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHBhcnNlZD8uc3VjY2VzcyAmJiBwYXJzZWQucGF0aCkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC8vIHNhdmVQYXRoIOmFjeS4i+OBq+OCs+ODlOODvFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGZzID0gcmVxdWlyZShcImZzXCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHBhdGggPSByZXF1aXJlKFwicGF0aFwiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBwcm9qZWN0UGF0aCA9IEVkaXRvci5Qcm9qZWN0LnBhdGg7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgbGV0IGRlc3REaXIgPSB0aGlzLnNhdmVQYXRoIHx8IFwidGVtcC9yZWNvcmRpbmdzXCI7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgaWYgKCFwYXRoLmlzQWJzb2x1dGUoZGVzdERpcikpIGRlc3REaXIgPSBwYXRoLmpvaW4ocHJvamVjdFBhdGgsIGRlc3REaXIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlmICghZnMuZXhpc3RzU3luYyhkZXN0RGlyKSkgZnMubWtkaXJTeW5jKGRlc3REaXIsIHsgcmVjdXJzaXZlOiB0cnVlIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHRzID0gbmV3IERhdGUoKS50b0lTT1N0cmluZygpLnJlcGxhY2UoL1s6Ll0vZywgXCItXCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGV4dCA9IHBhdGguZXh0bmFtZShwYXJzZWQucGF0aCkgfHwgXCIucG5nXCI7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZGVzdFBhdGggPSBwYXRoLmpvaW4oZGVzdERpciwgYHNjcmVlbnNob3RfJHt0c30ke2V4dH1gKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBmcy5jb3B5RmlsZVN5bmMocGFyc2VkLnBhdGgsIGRlc3RQYXRoKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAvLyDoqK3lrprjgavlv5zjgZjjgablj6TjgYTjg5XjgqHjgqTjg6vjgpLjgqLjg7zjgqvjgqTjg5ZcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBzZXR0aW5nc1BhdGggPSBwYXRoLmpvaW4ocHJvamVjdFBhdGgsIFwic2V0dGluZ3NcIiwgXCJjb2Nvcy1jcmVhdG9yLW1jcC5qc29uXCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZiAoZnMuZXhpc3RzU3luYyhzZXR0aW5nc1BhdGgpKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBjZmcgPSBKU09OLnBhcnNlKGZzLnJlYWRGaWxlU3luYyhzZXR0aW5nc1BhdGgsIFwidXRmLThcIikpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgaWYgKGNmZy5hdXRvQXJjaGl2ZVJlY29yZGluZ3MpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCB7IGFyY2hpdmVPbGRGaWxlcyB9ID0gcmVxdWlyZShcIi4uLy4uL2FyY2hpdmVcIik7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgYXJjaGl2ZU9sZEZpbGVzKGRlc3REaXIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgfSBjYXRjaCB7IC8qIGlnbm9yZSAqLyB9XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0UmVzdWx0ID0geyBraW5kOiBcInNob3RcIiwgcGF0aDogZGVzdFBhdGgsIHNpemU6IHBhcnNlZC5zaXplIH07XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0RXJyb3IgPSBmYWxzZTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZXJyRGV0YWlsID0gcGFyc2VkPy5lcnJvciB8fCBwYXJzZWQ/Lm1lc3NhZ2UgfHwgXCLjgrnjgq/jgrfjg6flpLHmlZdcIjtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RSZXN1bHQgPSB7IGVycm9yOiBlcnJEZXRhaWwgfTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RFcnJvciA9IHRydWU7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0UmVzdWx0ID0geyBlcnJvcjogYOmAmuS/oeOCqOODqeODvDogJHtlLm1lc3NhZ2V9YCB9O1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0RXJyb3IgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICB9IGZpbmFsbHkge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5zaG9vdGluZyA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBhc3luYyBjaGVja1ByZXZpZXdBbGl2ZSh0aGlzOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgaWYgKCF0aGlzLnJlY29yZGluZykgcmV0dXJuO1xuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgLy8gTUNQ57WM55Sx44Gn6Lu96YeP44GqaW5zcGVjdOOCs+ODnuODs+ODieOCkumAgeOCi1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goYCR7TUNQX0JBU0V9L21jcGAsIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBtZXRob2Q6IFwiUE9TVFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGhlYWRlcnM6IHsgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIgfSxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGpzb25ycGM6IFwiMi4wXCIsIGlkOiA5OSwgbWV0aG9kOiBcInRvb2xzL2NhbGxcIixcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgcGFyYW1zOiB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBuYW1lOiBcImRlYnVnX2dhbWVfY29tbWFuZFwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgYXJndW1lbnRzOiB7IHR5cGU6IFwiaW5zcGVjdFwiLCBhcmdzOiB7IG5hbWU6IFwiQ2FudmFzXCIgfSwgdGltZW91dDogMTUwMCB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBqc29uID0gYXdhaXQgcmVzLmpzb24oKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGNvbnRlbnQgPSBqc29uLnJlc3VsdD8uY29udGVudD8uWzBdPy50ZXh0O1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcGFyc2VkID0gY29udGVudCA/IEpTT04ucGFyc2UoY29udGVudCkgOiBudWxsO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHBhcnNlZD8uc3VjY2Vzcykge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC8vIOODl+ODrOODk+ODpeODvOeUn+WtmFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIC8vIOW/nOetlOOBquOBlyDihpIg44OX44Os44OT44Ol44O85YGc5q2i44Go44G/44Gq44GX44Gm6Yyy55S75YGc5q2i54q25oWL44GrXG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zb2xlLndhcm4oXCJbUHJldmlld1JlY29yZGVyXSBwcmV2aWV3IG5vdCByZXNwb25kaW5nLCBzdG9wcGluZyByZWNvcmRpbmcgc3RhdGVcIik7XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnJlY29yZGluZyA9IGZhbHNlO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHRoaXMuX3RpbWVyKSB7IGNsZWFySW50ZXJ2YWwodGhpcy5fdGltZXIpOyB0aGlzLl90aW1lciA9IG51bGw7IH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGlmICh0aGlzLl9hbGl2ZUNoZWNrVGltZXIpIHsgY2xlYXJJbnRlcnZhbCh0aGlzLl9hbGl2ZUNoZWNrVGltZXIpOyB0aGlzLl9hbGl2ZUNoZWNrVGltZXIgPSBudWxsOyB9XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RSZXN1bHQgPSB7IGVycm9yOiBcIuODl+ODrOODk+ODpeODvOOBjOWBnOatouOBl+OBn+OBn+OCgemMsueUu+OCkuS4reaWreOBl+OBvuOBl+OBn++8iOWLleeUu+OBr+S/neWtmOOBleOCjOOBvuOBm+OCk++8iVwiIH07XG4gICAgICAgICAgICAgICAgICAgICAgICB0aGlzLmxhc3RFcnJvciA9IHRydWU7XG4gICAgICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIC8vIOODjeODg+ODiOODr+ODvOOCr+OCqOODqeODvOOBr+mAmuS/oeOCqOODqeODvOOBqOOBl+OBpueEoeimlu+8iOS4gOaZgueahOOBi+OCguOBl+OCjOOBquOBhO+8iVxuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBhc3luYyBzZWxlY3RTYXZlRm9sZGVyKHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgKEVkaXRvci5EaWFsb2cgYXMgYW55KS5zZWxlY3Qoe1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHRpdGxlOiBcIuS/neWtmOWFiOODleOCqeODq+ODgOOCkumBuOaKnlwiLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHR5cGU6IFwiZGlyZWN0b3J5XCIsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgbXVsdGk6IGZhbHNlLFxuICAgICAgICAgICAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAocmVzdWx0Py5maWxlUGF0aHM/Lmxlbmd0aCkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHBhdGggPSByZXF1aXJlKFwicGF0aFwiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBwcm9qZWN0UGF0aCA9IEVkaXRvci5Qcm9qZWN0LnBhdGg7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgYWJzUGF0aCA9IHJlc3VsdC5maWxlUGF0aHNbMF07XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLy8g44OX44Ot44K444Kn44Kv44OI6YWN5LiL44Gq44KJ55u45a++44OR44K544Gn5L+d5oyBXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgcmVsUGF0aCA9IHBhdGgucmVsYXRpdmUocHJvamVjdFBhdGgsIGFic1BhdGgpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGlmICghcmVsUGF0aC5zdGFydHNXaXRoKFwiLi5cIikgJiYgIXBhdGguaXNBYnNvbHV0ZShyZWxQYXRoKSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnNhdmVQYXRoID0gcmVsUGF0aC5yZXBsYWNlKC9cXFxcL2csIFwiL1wiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB0aGlzLnNhdmVQYXRoID0gYWJzUGF0aDtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc29sZS5lcnJvcihcIltQcmV2aWV3UmVjb3JkZXJdIHNlbGVjdFNhdmVGb2xkZXIgZmFpbGVkOlwiLCBlKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgb3BlblNhdmVGb2xkZXIodGhpczogYW55KSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHBhdGggPSByZXF1aXJlKFwicGF0aFwiKTtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgZnMgPSByZXF1aXJlKFwiZnNcIik7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IHByb2plY3RQYXRoID0gRWRpdG9yLlByb2plY3QucGF0aDtcbiAgICAgICAgICAgICAgICAgICAgbGV0IGRpciA9IHRoaXMuc2F2ZVBhdGggfHwgXCJ0ZW1wL3JlY29yZGluZ3NcIjtcbiAgICAgICAgICAgICAgICAgICAgaWYgKCFwYXRoLmlzQWJzb2x1dGUoZGlyKSkgZGlyID0gcGF0aC5qb2luKHByb2plY3RQYXRoLCBkaXIpO1xuICAgICAgICAgICAgICAgICAgICBpZiAoIWZzLmV4aXN0c1N5bmMoZGlyKSkgZnMubWtkaXJTeW5jKGRpciwgeyByZWN1cnNpdmU6IHRydWUgfSk7XG4gICAgICAgICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCB7IHNwYXduIH0gPSByZXF1aXJlKFwiY2hpbGRfcHJvY2Vzc1wiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHBsYXRmb3JtID0gcHJvY2Vzcy5wbGF0Zm9ybTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IFtjbWQsIC4uLmFyZ3NdID0gcGxhdGZvcm0gPT09IFwid2luMzJcIlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgID8gW1wiZXhwbG9yZXIuZXhlXCIsIGRpci5yZXBsYWNlKC9cXC8vZywgXCJcXFxcXCIpXVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDogcGxhdGZvcm0gPT09IFwiZGFyd2luXCJcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICA/IFtcIm9wZW5cIiwgZGlyXVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIDogW1wieGRnLW9wZW5cIiwgZGlyXTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHAgPSBzcGF3bihjbWQsIGFyZ3MsIHsgZGV0YWNoZWQ6IHRydWUsIHN0ZGlvOiBcImlnbm9yZVwiIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgcC51bnJlZigpO1xuICAgICAgICAgICAgICAgICAgICB9IGNhdGNoIChlOiBhbnkpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbUHJldmlld1JlY29yZGVyXSBvcGVuU2F2ZUZvbGRlciBmYWlsZWQ6XCIsIGUpO1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0UmVzdWx0ID0geyBlcnJvcjogYOODleOCqeODq+ODgOOCkumWi+OBkeOBvuOBm+OCk+OBp+OBl+OBnzogJHtlLm1lc3NhZ2V9YCB9O1xuICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5sYXN0RXJyb3IgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgICBvcGVuRm9sZGVyKHRoaXM6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICBpZiAoIXRoaXMubGFzdFJlc3VsdD8ucGF0aCkgcmV0dXJuO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBmaWxlUGF0aCA9IHRoaXMubGFzdFJlc3VsdC5wYXRoO1xuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgeyBzaGVsbCB9ID0gcmVxdWlyZShcImVsZWN0cm9uXCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHNoZWxsPy5zaG93SXRlbUluRm9sZGVyKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgc2hlbGwuc2hvd0l0ZW1JbkZvbGRlcihmaWxlUGF0aCk7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICB9IGNhdGNoIChlKSB7IC8qIGZhbGxiYWNrICovIH1cbiAgICAgICAgICAgICAgICAgICAgLy8g44OV44Kp44O844Or44OQ44OD44KvOiBPU+WIpeOCs+ODnuODs+ODiVxuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgeyBleGVjIH0gPSByZXF1aXJlKFwiY2hpbGRfcHJvY2Vzc1wiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHBsYXRmb3JtID0gcHJvY2Vzcy5wbGF0Zm9ybTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmIChwbGF0Zm9ybSA9PT0gXCJ3aW4zMlwiKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZXhlYyhgZXhwbG9yZXIuZXhlIC9zZWxlY3QsXCIke2ZpbGVQYXRoLnJlcGxhY2UoL1xcLy9nLCBcIlxcXFxcIil9XCJgKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH0gZWxzZSBpZiAocGxhdGZvcm0gPT09IFwiZGFyd2luXCIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBleGVjKGBvcGVuIC1SIFwiJHtmaWxlUGF0aH1cImApO1xuICAgICAgICAgICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBkaXIgPSByZXF1aXJlKFwicGF0aFwiKS5kaXJuYW1lKGZpbGVQYXRoKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBleGVjKGB4ZGctb3BlbiBcIiR7ZGlyfVwiYCk7XG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc29sZS5lcnJvcihcIltQcmV2aWV3UmVjb3JkZXJdIG9wZW5Gb2xkZXIgZmFpbGVkOlwiLCBlKTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB9LFxuICAgICAgICB9KTtcbiAgICAgICAgYXBwLm1vdW50KHRoaXMuJC5hcHApO1xuICAgICAgICBwYW5lbERhdGFNYXBSZWMuc2V0KHRoaXMsIGFwcCk7XG4gICAgfSxcbiAgICBiZWZvcmVDbG9zZSgpIHsgfSxcbiAgICBjbG9zZSgpIHtcbiAgICAgICAgY29uc3QgYXBwID0gcGFuZWxEYXRhTWFwUmVjLmdldCh0aGlzKTtcbiAgICAgICAgaWYgKGFwcCkgYXBwLnVubW91bnQoKTtcbiAgICAgICAgcGFuZWxEYXRhTWFwUmVjLmRlbGV0ZSh0aGlzKTtcbiAgICB9LFxufSk7XG4iXX0=