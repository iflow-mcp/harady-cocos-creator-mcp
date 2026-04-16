#!/usr/bin/env node
/**
 * 独立测试服务器 - 模拟Cocos Creator MCP服务器的最小化实现
 * 用于测试stdio-bridge.js的基本功能
 */

const http = require('http');

const PORT = 3000;
const MCP_PROTOCOL_VERSION = "2024-11-05";

// 模拟的工具列表（从README中提取的164个工具中的几个示例）
const MOCK_TOOLS = [
    {
        name: "scene_get_hierarchy",
        description: "Get the node tree (with optional component info)",
        inputSchema: {
            type: "object",
            properties: {
                includeComponents: { type: "boolean", description: "Include component info in hierarchy" }
            }
        }
    },
    {
        name: "node_create",
        description: "Create node (with optional components)",
        inputSchema: {
            type: "object",
            properties: {
                name: { type: "string", description: "Node name" },
                parentUuid: { type: "string", description: "Parent node UUID" }
            },
            required: ["name"]
        }
    },
    {
        name: "scene_save",
        description: "Save the current scene",
        inputSchema: {
            type: "object",
            properties: {}
        }
    }
];

const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/mcp') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const request = JSON.parse(body);
                console.log('[TEST SERVER] Received:', request.method);
                
                const response = {
                    jsonrpc: "2.0",
                    id: request.id
                };

                switch (request.method) {
                    case 'initialize':
                        response.result = {
                            protocolVersion: MCP_PROTOCOL_VERSION,
                            capabilities: {
                                tools: {}
                            },
                            serverInfo: {
                                name: "cocos-creator-mcp",
                                version: "1.14.0"
                            }
                        };
                        break;
                    
                    case 'tools/list':
                        response.result = {
                            tools: MOCK_TOOLS
                        };
                        break;
                    
                    case 'tools/call':
                        const toolName = request.params.name;
                        response.result = {
                            content: [{
                                type: "text",
                                text: JSON.stringify({
                                    success: true,
                                    tool: toolName,
                                    message: `Called ${toolName} successfully`
                                })
                            }]
                        };
                        break;
                    
                    default:
                        response.error = {
                            code: -32601,
                            message: "Method not found"
                        };
                }

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(response));
            } catch (e) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: e.message }));
            }
        });
    } else if (req.method === 'GET' && req.url === '/health') {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ status: 'ok', tools: MOCK_TOOLS.length }));
    } else {
        res.statusCode = 404;
        res.end('Not found');
    }
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`[TEST SERVER] Started on http://127.0.0.1:${PORT}/mcp`);
    console.log(`[TEST SERVER] Health check: http://127.0.0.1:${PORT}/health`);
});

// 优雅关闭
process.on('SIGINT', () => {
    console.log('[TEST SERVER] Shutting down...');
    server.close(() => {
        process.exit(0);
    });
});