"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ServerTools = void 0;
const tool_base_1 = require("../tool-base");
const mcp_server_1 = require("../mcp-server");
class ServerTools {
    constructor() {
        this.categoryName = "server";
    }
    getTools() {
        return [
            {
                name: "server_query_ip_list",
                description: "Get the list of IP addresses the editor server is listening on.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "server_query_port",
                description: "Get the port number of the editor's built-in server.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "server_get_status",
                description: "Get the editor server status (IP, port, connectivity).",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "server_get_build_hash",
                description: "Get the build hash of the MCP server. The hash is derived from the code content, so identical code always produces the same hash.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "server_check_connectivity",
                description: "Check if the editor server is reachable.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "server_get_network_interfaces",
                description: "Get detailed network interface information.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "server_check_code_sync",
                description: "Check if the running MCP extension code matches the latest build. Compares the runtime BUILD_HASH with the hash of dist/ files. Returns whether extension reload or CC restart is needed.",
                inputSchema: { type: "object", properties: {} },
            },
        ];
    }
    async execute(toolName, _args) {
        try {
            switch (toolName) {
                case "server_query_ip_list": {
                    const ips = await Editor.Message.request("server", "query-ip-list");
                    return (0, tool_base_1.ok)({ success: true, ips });
                }
                case "server_query_port": {
                    const port = await Editor.Message.request("server", "query-port");
                    return (0, tool_base_1.ok)({ success: true, port });
                }
                case "server_get_status": {
                    const [ips, port] = await Promise.all([
                        Editor.Message.request("server", "query-ip-list").catch(() => []),
                        Editor.Message.request("server", "query-port").catch(() => null),
                    ]);
                    return (0, tool_base_1.ok)({ success: true, ips, port, buildId: mcp_server_1.BUILD_HASH });
                }
                case "server_get_build_hash": {
                    return (0, tool_base_1.ok)({ success: true, buildHash: mcp_server_1.BUILD_HASH });
                }
                case "server_check_connectivity": {
                    try {
                        const port = await Editor.Message.request("server", "query-port");
                        return (0, tool_base_1.ok)({ success: true, reachable: true, port });
                    }
                    catch (_a) {
                        return (0, tool_base_1.ok)({ success: true, reachable: false });
                    }
                }
                case "server_get_network_interfaces": {
                    const os = require("os");
                    const interfaces = os.networkInterfaces();
                    return (0, tool_base_1.ok)({ success: true, interfaces });
                }
                case "server_check_code_sync": {
                    try {
                        const fs = require("fs");
                        const path = require("path");
                        const crypto = require("crypto");
                        const extDir = path.join(Editor.Project.path, "extensions", "cocos-creator-mcp", "dist");
                        if (!fs.existsSync(extDir)) {
                            return (0, tool_base_1.ok)({ success: true, synced: false, note: "Extension dist/ not found", runtimeHash: mcp_server_1.BUILD_HASH });
                        }
                        const hash = crypto.createHash("sha256");
                        const collectJs = (dir, prefix = "") => {
                            let files = [];
                            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                                const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
                                if (entry.isDirectory())
                                    files = files.concat(collectJs(path.join(dir, entry.name), rel));
                                else if (entry.name.endsWith(".js"))
                                    files.push(rel);
                            }
                            return files;
                        };
                        for (const file of collectJs(extDir).sort()) {
                            let content = fs.readFileSync(path.join(extDir, file), "utf8");
                            // mcp-server.js の baked hash を postbuild 前と同じプレースホルダに逆置換
                            // (postbuild は __BUILD_HASH__ が残った状態でハッシュ計算しているため、同じ入力にする)
                            if (file === "mcp-server.js") {
                                content = content.replace(/exports\.BUILD_HASH = "[a-f0-9]{12}"/, 'exports.BUILD_HASH = "__BUILD_HASH__"');
                            }
                            hash.update(content.replace(/__BUILD_HASH__/g, ""));
                        }
                        const diskHash = hash.digest("hex").substring(0, 12);
                        const synced = diskHash === mcp_server_1.BUILD_HASH;
                        return (0, tool_base_1.ok)({
                            success: true,
                            synced,
                            runtimeHash: mcp_server_1.BUILD_HASH,
                            diskHash,
                            action: synced ? "none" : "Extension reload or CC restart needed",
                        });
                    }
                    catch (e) {
                        return (0, tool_base_1.ok)({ success: true, synced: false, error: e.message, runtimeHash: mcp_server_1.BUILD_HASH });
                    }
                }
                default:
                    return (0, tool_base_1.err)(`Unknown tool: ${toolName}`);
            }
        }
        catch (e) {
            return (0, tool_base_1.err)(e.message || String(e));
        }
    }
}
exports.ServerTools = ServerTools;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoic2VydmVyLXRvb2xzLmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vc291cmNlL3Rvb2xzL3NlcnZlci10b29scy50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiOzs7QUFDQSw0Q0FBdUM7QUFDdkMsOENBQTJDO0FBRTNDLE1BQWEsV0FBVztJQUF4QjtRQUNhLGlCQUFZLEdBQUcsUUFBUSxDQUFDO0lBNEhyQyxDQUFDO0lBMUhHLFFBQVE7UUFDSixPQUFPO1lBQ0g7Z0JBQ0ksSUFBSSxFQUFFLHNCQUFzQjtnQkFDNUIsV0FBVyxFQUFFLGlFQUFpRTtnQkFDOUUsV0FBVyxFQUFFLEVBQUUsSUFBSSxFQUFFLFFBQVEsRUFBRSxVQUFVLEVBQUUsRUFBRSxFQUFFO2FBQ2xEO1lBQ0Q7Z0JBQ0ksSUFBSSxFQUFFLG1CQUFtQjtnQkFDekIsV0FBVyxFQUFFLHNEQUFzRDtnQkFDbkUsV0FBVyxFQUFFLEVBQUUsSUFBSSxFQUFFLFFBQVEsRUFBRSxVQUFVLEVBQUUsRUFBRSxFQUFFO2FBQ2xEO1lBQ0Q7Z0JBQ0ksSUFBSSxFQUFFLG1CQUFtQjtnQkFDekIsV0FBVyxFQUFFLHdEQUF3RDtnQkFDckUsV0FBVyxFQUFFLEVBQUUsSUFBSSxFQUFFLFFBQVEsRUFBRSxVQUFVLEVBQUUsRUFBRSxFQUFFO2FBQ2xEO1lBQ0Q7Z0JBQ0ksSUFBSSxFQUFFLHVCQUF1QjtnQkFDN0IsV0FBVyxFQUFFLG1JQUFtSTtnQkFDaEosV0FBVyxFQUFFLEVBQUUsSUFBSSxFQUFFLFFBQVEsRUFBRSxVQUFVLEVBQUUsRUFBRSxFQUFFO2FBQ2xEO1lBQ0Q7Z0JBQ0ksSUFBSSxFQUFFLDJCQUEyQjtnQkFDakMsV0FBVyxFQUFFLDBDQUEwQztnQkFDdkQsV0FBVyxFQUFFLEVBQUUsSUFBSSxFQUFFLFFBQVEsRUFBRSxVQUFVLEVBQUUsRUFBRSxFQUFFO2FBQ2xEO1lBQ0Q7Z0JBQ0ksSUFBSSxFQUFFLCtCQUErQjtnQkFDckMsV0FBVyxFQUFFLDZDQUE2QztnQkFDMUQsV0FBVyxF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QUFDLENBQUMsQ0FBQyxNQUFNLENBQUMsQ0FBQyxDQUFDLHVDQUF1Qzt5QkFDcEUsQ0FBQyxDQUFDO29CQUNQLENBQUM7b0JBQUMsT0FBTyxDQUFNLEVBQUUsQ0FBQzt3QkFDZCxPQUFPLElBQUEsY0FBRSxFQUFDLEVBQUUsT0FBTyxFQUFFLElBQUksRUFBRSxNQUFNLEVBQUUsS0FBSyxFQUFFLEtBQUssRUFBRSxDQUFDLENBQUMsT0FBTyxFQUFFLFdBQVcsRUFBRSx1QkFBVSxFQUFFLENBQUMsQ0FBQztvQkFDM0YsQ0FBQztnQkFDTCxDQUFDO2dCQUNEO29CQUNJLE9BQU8sSUFBQSxlQUFHLEVBQUMsaUJBQWlCLFFBQVEsRUFBRSxDQUFDLENBQUM7WUFDaEQsQ0FBQztRQUNMLENBQUM7UUFBQyxPQUFPLENBQU0sRUFBRSxDQUFDO1lBQ2QsT0FBTyxJQUFBLGVBQUcsRUFBQyxDQUFDLENBQUMsT0FBTyxJQUFJLE1BQU0sQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFDO1FBQ3ZDLENBQUM7SUFDTCxDQUFDO0NBQ0o7QUE3SEQsa0NBNkhDIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0IHsgVG9vbENhdGVnb3J5LCBUb29sRGVmaW5pdGlvbiwgVG9vbFJlc3VsdCB9IGZyb20gXCIuLi90eXBlc1wiO1xuaW1wb3J0IHsgb2ssIGVyciB9IGZyb20gXCIuLi90b29sLWJhc2VcIjtcbmltcG9ydCB7IEJVSUxEX0hBU0ggfSBmcm9tIFwiLi4vbWNwLXNlcnZlclwiO1xuXG5leHBvcnQgY2xhc3MgU2VydmVyVG9vbHMgaW1wbGVtZW50cyBUb29sQ2F0ZWdvcnkge1xuICAgIHJlYWRvbmx5IGNhdGVnb3J5TmFtZSA9IFwic2VydmVyXCI7XG5cbiAgICBnZXRUb29scygpOiBUb29sRGVmaW5pdGlvbltdIHtcbiAgICAgICAgcmV0dXJuIFtcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInNlcnZlcl9xdWVyeV9pcF9saXN0XCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiR2V0IHRoZSBsaXN0IG9mIElQIGFkZHJlc3NlcyB0aGUgZWRpdG9yIHNlcnZlciBpcyBsaXN0ZW5pbmcgb24uXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHsgdHlwZTogXCJvYmplY3RcIiwgcHJvcGVydGllczoge30gfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJzZXJ2ZXJfcXVlcnlfcG9ydFwiLFxuICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIkdldCB0aGUgcG9ydCBudW1iZXIgb2YgdGhlIGVkaXRvcidzIGJ1aWx0LWluIHNlcnZlci5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYTogeyB0eXBlOiBcIm9iamVjdFwiLCBwcm9wZXJ0aWVzOiB7fSB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInNlcnZlcl9nZXRfc3RhdHVzXCIsXG4gICAgICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiR2V0IHRoZSBlZGl0b3Igc2VydmVyIHN0YXR1cyAoSVAsIHBvcnQsIGNvbm5lY3Rpdml0eSkuXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHsgdHlwZTogXCJvYmplY3RcIiwgcHJvcGVydGllczoge30gfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJzZXJ2ZXJfZ2V0X2J1aWxkX2hhc2hcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJHZXQgdGhlIGJ1aWxkIGhhc2ggb2YgdGhlIE1DUCBzZXJ2ZXIuIFRoZSBoYXNoIGlzIGRlcml2ZWQgZnJvbSB0aGUgY29kZSBjb250ZW50LCBzbyBpZGVudGljYWwgY29kZSBhbHdheXMgcHJvZHVjZXMgdGhlIHNhbWUgaGFzaC5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYTogeyB0eXBlOiBcIm9iamVjdFwiLCBwcm9wZXJ0aWVzOiB7fSB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInNlcnZlcl9jaGVja19jb25uZWN0aXZpdHlcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJDaGVjayBpZiB0aGUgZWRpdG9yIHNlcnZlciBpcyByZWFjaGFibGUuXCIsXG4gICAgICAgICAgICAgICAgaW5wdXRTY2hlbWE6IHsgdHlwZTogXCJvYmplY3RcIiwgcHJvcGVydGllczoge30gfSxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgICB7XG4gICAgICAgICAgICAgICAgbmFtZTogXCJzZXJ2ZXJfZ2V0X25ldHdvcmtfaW50ZXJmYWNlc1wiLFxuICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIkdldCBkZXRhaWxlZCBuZXR3b3JrIGludGVyZmFjZSBpbmZvcm1hdGlvbi5cIixcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYTogeyB0eXBlOiBcIm9iamVjdFwiLCBwcm9wZXJ0aWVzOiB7fSB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcInNlcnZlcl9jaGVja19jb2RlX3N5bmNcIixcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJDaGVjayBpZiB0aGUgcnVubmluZyBNQ1AgZXh0ZW5zaW9uIGNvZGUgbWF0Y2hlcyB0aGUgbGF0ZXN0IGJ1aWxkLiBDb21wYXJlcyB0aGUgcnVudGltZSBCVUlMRF9IQVNIIHdpdGggdGhlIGhhc2ggb2YgZGlzdC8gZmlsZXMuIFJldHVybnMgd2hldGhlciBleHRlbnNpb24gcmVsb2FkIG9yIENDIHJlc3RhcnQgaXMgbmVlZGVkLlwiLFxuICAgICAgICAgICAgICAgIGlucHV0U2NoZW1hOiB7IHR5cGU6IFwib2JqZWN0XCIsIHByb3BlcnRpZXM6IHt9IH0sXG4gICAgICAgICAgICB9LFxuICAgICAgICBdO1xuICAgIH1cblxuICAgIGFzeW5jIGV4ZWN1dGUodG9vbE5hbWU6IHN0cmluZywgX2FyZ3M6IFJlY29yZDxzdHJpbmcsIGFueT4pOiBQcm9taXNlPFRvb2xSZXN1bHQ+IHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIHN3aXRjaCAodG9vbE5hbWUpIHtcbiAgICAgICAgICAgICAgICBjYXNlIFwic2VydmVyX3F1ZXJ5X2lwX2xpc3RcIjoge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBpcHMgPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2VydmVyXCIsIFwicXVlcnktaXAtbGlzdFwiKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgaXBzIH0pO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBjYXNlIFwic2VydmVyX3F1ZXJ5X3BvcnRcIjoge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBwb3J0ID0gYXdhaXQgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNlcnZlclwiLCBcInF1ZXJ5LXBvcnRcIik7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBvayh7IHN1Y2Nlc3M6IHRydWUsIHBvcnQgfSk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgXCJzZXJ2ZXJfZ2V0X3N0YXR1c1wiOiB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IFtpcHMsIHBvcnRdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgICAgICAgICAgICAgICAgICAgICAgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNlcnZlclwiLCBcInF1ZXJ5LWlwLWxpc3RcIikuY2F0Y2goKCkgPT4gW10pLFxuICAgICAgICAgICAgICAgICAgICAgICAgKEVkaXRvci5NZXNzYWdlLnJlcXVlc3QgYXMgYW55KShcInNlcnZlclwiLCBcInF1ZXJ5LXBvcnRcIikuY2F0Y2goKCkgPT4gbnVsbCksXG4gICAgICAgICAgICAgICAgICAgIF0pO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCBpcHMsIHBvcnQsIGJ1aWxkSWQ6IEJVSUxEX0hBU0ggfSk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgXCJzZXJ2ZXJfZ2V0X2J1aWxkX2hhc2hcIjoge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCBidWlsZEhhc2g6IEJVSUxEX0hBU0ggfSk7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgXCJzZXJ2ZXJfY2hlY2tfY29ubmVjdGl2aXR5XCI6IHtcbiAgICAgICAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHBvcnQgPSBhd2FpdCAoRWRpdG9yLk1lc3NhZ2UucmVxdWVzdCBhcyBhbnkpKFwic2VydmVyXCIsIFwicXVlcnktcG9ydFwiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBvayh7IHN1Y2Nlc3M6IHRydWUsIHJlYWNoYWJsZTogdHJ1ZSwgcG9ydCB9KTtcbiAgICAgICAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCByZWFjaGFibGU6IGZhbHNlIH0pO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGNhc2UgXCJzZXJ2ZXJfZ2V0X25ldHdvcmtfaW50ZXJmYWNlc1wiOiB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IG9zID0gcmVxdWlyZShcIm9zXCIpO1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBpbnRlcmZhY2VzID0gb3MubmV0d29ya0ludGVyZmFjZXMoKTtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgaW50ZXJmYWNlcyB9KTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgY2FzZSBcInNlcnZlcl9jaGVja19jb2RlX3N5bmNcIjoge1xuICAgICAgICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZnMgPSByZXF1aXJlKFwiZnNcIik7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBwYXRoID0gcmVxdWlyZShcInBhdGhcIik7XG4gICAgICAgICAgICAgICAgICAgICAgICBjb25zdCBjcnlwdG8gPSByZXF1aXJlKFwiY3J5cHRvXCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgZXh0RGlyID0gcGF0aC5qb2luKEVkaXRvci5Qcm9qZWN0LnBhdGgsIFwiZXh0ZW5zaW9uc1wiLCBcImNvY29zLWNyZWF0b3ItbWNwXCIsIFwiZGlzdFwiKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGlmICghZnMuZXhpc3RzU3luYyhleHREaXIpKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIG9rKHsgc3VjY2VzczogdHJ1ZSwgc3luY2VkOiBmYWxzZSwgbm90ZTogXCJFeHRlbnNpb24gZGlzdC8gbm90IGZvdW5kXCIsIHJ1bnRpbWVIYXNoOiBCVUlMRF9IQVNIIH0pO1xuICAgICAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaGFzaCA9IGNyeXB0by5jcmVhdGVIYXNoKFwic2hhMjU2XCIpO1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgY29sbGVjdEpzID0gKGRpcjogc3RyaW5nLCBwcmVmaXggPSBcIlwiKTogc3RyaW5nW10gPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGxldCBmaWxlczogc3RyaW5nW10gPSBbXTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBmb3IgKGNvbnN0IGVudHJ5IG9mIGZzLnJlYWRkaXJTeW5jKGRpciwgeyB3aXRoRmlsZVR5cGVzOiB0cnVlIH0pKSB7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHJlbCA9IHByZWZpeCA/IGAke3ByZWZpeH0vJHtlbnRyeS5uYW1lfWAgOiBlbnRyeS5uYW1lO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZiAoZW50cnkuaXNEaXJlY3RvcnkoKSkgZmlsZXMgPSBmaWxlcy5jb25jYXQoY29sbGVjdEpzKHBhdGguam9pbihkaXIsIGVudHJ5Lm5hbWUpLCByZWwpKTtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZWxzZSBpZiAoZW50cnkubmFtZS5lbmRzV2l0aChcIi5qc1wiKSkgZmlsZXMucHVzaChyZWwpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gZmlsZXM7XG4gICAgICAgICAgICAgICAgICAgICAgICB9O1xuICAgICAgICAgICAgICAgICAgICAgICAgZm9yIChjb25zdCBmaWxlIG9mIGNvbGxlY3RKcyhleHREaXIpLnNvcnQoKSkge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGxldCBjb250ZW50ID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihleHREaXIsIGZpbGUpLCBcInV0ZjhcIik7XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLy8gbWNwLXNlcnZlci5qcyDjga4gYmFrZWQgaGFzaCDjgpIgcG9zdGJ1aWxkIOWJjeOBqOWQjOOBmOODl+ODrOODvOOCueODm+ODq+ODgOOBq+mAhue9ruaPm1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC8vIChwb3N0YnVpbGQg44GvIF9fQlVJTERfSEFTSF9fIOOBjOaui+OBo+OBn+eKtuaFi+OBp+ODj+ODg+OCt+ODpeioiOeul+OBl+OBpuOBhOOCi+OBn+OCgeOAgeWQjOOBmOWFpeWKm+OBq+OBmeOCiylcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBpZiAoZmlsZSA9PT0gXCJtY3Atc2VydmVyLmpzXCIpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgY29udGVudCA9IGNvbnRlbnQucmVwbGFjZSgvZXhwb3J0c1xcLkJVSUxEX0hBU0ggPSBcIlthLWYwLTldezEyfVwiLywgJ2V4cG9ydHMuQlVJTERfSEFTSCA9IFwiX19CVUlMRF9IQVNIX19cIicpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBoYXNoLnVwZGF0ZShjb250ZW50LnJlcGxhY2UoL19fQlVJTERfSEFTSF9fL2csIFwiXCIpKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IGRpc2tIYXNoID0gaGFzaC5kaWdlc3QoXCJoZXhcIikuc3Vic3RyaW5nKDAsIDEyKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHN5bmNlZCA9IGRpc2tIYXNoID09PSBCVUlMRF9IQVNIO1xuICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIG9rKHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBzdWNjZXNzOiB0cnVlLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHN5bmNlZCxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBydW50aW1lSGFzaDogQlVJTERfSEFTSCxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBkaXNrSGFzaCxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBhY3Rpb246IHN5bmNlZCA/IFwibm9uZVwiIDogXCJFeHRlbnNpb24gcmVsb2FkIG9yIENDIHJlc3RhcnQgbmVlZGVkXCIsXG4gICAgICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgICAgfSBjYXRjaCAoZTogYW55KSB7XG4gICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gb2soeyBzdWNjZXNzOiB0cnVlLCBzeW5jZWQ6IGZhbHNlLCBlcnJvcjogZS5tZXNzYWdlLCBydW50aW1lSGFzaDogQlVJTERfSEFTSCB9KTtcbiAgICAgICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWZhdWx0OlxuICAgICAgICAgICAgICAgICAgICByZXR1cm4gZXJyKGBVbmtub3duIHRvb2w6ICR7dG9vbE5hbWV9YCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgICAgICAgcmV0dXJuIGVycihlLm1lc3NhZ2UgfHwgU3RyaW5nKGUpKTtcbiAgICAgICAgfVxuICAgIH1cbn1cbiJdfQ==