import { createInterface } from 'node:readline';
import { resolve, relative, isAbsolute } from 'node:path';
import {
  listCategories,
  listStyles,
  searchAssets,
  resolveAsset,
  getAssetSchema,
  buildAgentPrompt,
  generateAnyAsset,
  generateSfxVariations,
  getComposition,
  exportAssets,
  validateAssetDirectory,
  analyzeProjectDirectory,
  type EngineTarget
} from '../../core/src/index.ts';

const WORKSPACE_ROOT = resolve(process.env.OGK_WORKSPACE || process.cwd());

function safeWorkspacePath(inputPath: string): string {
  const target = resolve(WORKSPACE_ROOT, inputPath);
  const rel = relative(WORKSPACE_ROOT, target);
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error(`Path "${inputPath}" escapes configured workspace (${WORKSPACE_ROOT})`);
  }
  return target;
}

export const MCP_TOOLS = [
  {
    name: 'search_assets',
    description: 'Search OpenGameKit unified registry across OpenTile, OpenSprite, OpenFX, and OpenSFX.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        category: { type: 'string', enum: ['world', 'characters', 'effects', 'armory', 'interface', 'audio'] },
        source: { type: 'string', enum: ['opentile', 'opensprite', 'openfx', 'opensfx'] },
        limit: { type: 'integer', default: 12 }
      }
    }
  },
  {
    name: 'list_categories',
    description: 'List asset categories and verified counts.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'inspect_asset',
    description: 'Inspect an asset definition, JSON schema parameters, and contextual agent integration prompt.',
    inputSchema: {
      type: 'object',
      required: ['assetId'],
      properties: {
        assetId: { type: 'string' },
        style: { type: 'string' },
        engine: { type: 'string', enum: ['godot', 'phaser', 'canvas', 'unity'] }
      }
    }
  },
  {
    name: 'list_styles',
    description: 'List all 15 curated GameStyle definitions.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'analyze_project',
    description: 'Inspect a game directory within workspace to detect target engine and asset directories.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', default: '.' }
      }
    }
  },
  {
    name: 'generate_asset',
    description: 'Deterministically generate and export any OpenGameKit asset (tileset, level, sprite, effect, UI, weapon, or sound).',
    inputSchema: {
      type: 'object',
      required: ['assetId'],
      properties: {
        assetId: { type: 'string' },
        style: { type: 'string', default: 'duskward' },
        seed: { type: 'integer', default: 8421 },
        engine: { type: 'string', enum: ['godot', 'phaser', 'canvas', 'unity'], default: 'canvas' },
        outputDir: { type: 'string', default: './assets/generated' },
        params: { type: 'object' }
      }
    }
  },
  {
    name: 'generate_variations',
    description: 'Generate deterministic seeded sound variations for repeated gameplay cues.',
    inputSchema: {
      type: 'object',
      required: ['assetId'],
      properties: {
        assetId: { type: 'string' },
        count: { type: 'integer', default: 4 },
        style: { type: 'string', default: 'duskward' },
        seed: { type: 'integer', default: 42 }
      }
    }
  },
  {
    name: 'compose_event',
    description: 'Export a synchronized multi-asset gameplay event composition (e.g. player-sword-attack).',
    inputSchema: {
      type: 'object',
      required: ['eventId'],
      properties: {
        eventId: { type: 'string' },
        style: { type: 'string', default: 'duskward' },
        engine: { type: 'string', default: 'canvas' },
        outputDir: { type: 'string', default: './assets/events' }
      }
    }
  },
  {
    name: 'validate_assets',
    description: 'Validate exported PNGs, 48 kHz WAVs, and JSON manifests in a workspace directory.',
    inputSchema: {
      type: 'object',
      required: ['outputDir'],
      properties: {
        outputDir: { type: 'string' }
      }
    }
  }
];

export async function invokeMcpTool(name: string, args: Record<string, unknown> = {}) {
  switch (name) {
    case 'list_categories':
      return { categories: listCategories() };
    case 'list_styles':
      return { styles: listStyles() };
    case 'search_assets':
      return {
        results: searchAssets({
          query: args.query as string | undefined,
          category: args.category as never,
          source: args.source as never,
          limit: (args.limit as number | undefined) ?? 12
        }).map((a) => ({ id: a.id, name: a.name, source: a.source, category: a.category, description: a.description }))
      };
    case 'inspect_asset': {
      const asset = resolveAsset(String(args.assetId));
      if (!asset) throw new Error(`Unknown asset: ${args.assetId}`);
      return {
        asset,
        schema: getAssetSchema(asset.id),
        prompt: buildAgentPrompt(asset.id, {
          style: args.style as string | undefined,
          engine: args.engine as 'godot' | 'phaser' | 'canvas' | 'unity' | undefined
        })
      };
    }
    case 'analyze_project': {
      const dir = safeWorkspacePath(String(args.path ?? '.'));
      return analyzeProjectDirectory(dir);
    }
    case 'generate_asset': {
      const outDir = safeWorkspacePath(String(args.outputDir ?? './assets/generated'));
      const engine = (args.engine as EngineTarget | undefined) ?? 'canvas';
      const generated = generateAnyAsset(
        String(args.assetId),
        (args.params as Record<string, unknown> | undefined) ?? {},
        { style: args.style as string | undefined, seed: (args.seed as number | undefined) ?? 8421 }
      );
      const exported = exportAssets({ assets: [generated], engine, output: outDir });
      return {
        success: true,
        assetId: generated.asset.id,
        files: exported.files,
        warnings: []
      };
    }
    case 'generate_variations': {
      const takes = generateSfxVariations({
        preset: String(args.assetId),
        count: Number(args.count ?? 4),
        style: args.style as string | undefined,
        seed: (args.seed as number | undefined) ?? 42
      });
      return {
        success: true,
        count: takes.length,
        takes: takes.map((t, i) => ({ index: i + 1, duration: t.duration, parameters: t.parameters }))
      };
    }
    case 'compose_event': {
      const comp = getComposition(String(args.eventId));
      const outDir = safeWorkspacePath(String(args.outputDir ?? `./assets/events/${comp.id}`));
      const style = String(args.style ?? 'duskward');
      const engine = (args.engine as EngineTarget | undefined) ?? 'canvas';
      const ids = new Set<string>([comp.character, ...(comp.weapon ? [comp.weapon] : [])]);
      for (const ev of comp.timeline) if (ev.asset) ids.add(ev.asset);
      const built = [...ids].map((id) => generateAnyAsset(id, {}, { style, seed: 8421 }));
      const exported = exportAssets({ assets: built, engine, output: outDir });
      return { success: true, event: comp, files: exported.files };
    }
    case 'validate_assets': {
      const dir = safeWorkspacePath(String(args.outputDir));
      return validateAssetDirectory(dir);
    }
    default:
      throw new Error(`Unknown MCP tool: ${name}`);
  }
}

export function startMcpStdioServer() {
  const rl = createInterface({ input: process.stdin, terminal: false });
  rl.on('line', async (line) => {
    if (!line.trim()) return;
    let msg: { id?: unknown; method?: string; params?: Record<string, unknown> };
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    const send = (payload: Record<string, unknown>) => {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, ...payload }) + '\n');
    };
    try {
      if (msg.method === 'initialize') {
        send({
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'opengamekit-mcp', version: '0.1.0' }
          }
        });
      } else if (msg.method === 'tools/list') {
        send({ result: { tools: MCP_TOOLS } });
      } else if (msg.method === 'tools/call') {
        const p = (msg.params ?? {}) as { name: string; arguments?: Record<string, unknown> };
        const data = await invokeMcpTool(p.name, p.arguments ?? {});
        send({
          result: {
            content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
            isError: false
          }
        });
      } else if (msg.id !== undefined) {
        send({ result: {} });
      }
    } catch (err) {
      if (msg.id !== undefined) {
        send({
          result: {
            content: [{ type: 'text', text: (err as Error).message }],
            isError: true
          }
        });
      }
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startMcpStdioServer();
}
