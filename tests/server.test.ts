import { vi, describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import type { Tool } from '@modelcontextprotocol/sdk/types.js'

const mocks = vi.hoisted(() => ({
  getTestCases: vi.fn(),
  listModules: vi.fn(),
  createModule: vi.fn(),
  createExecutionFolder: vi.fn(),
  addTestCases: vi.fn(),
  listProjects: vi.fn(),
  listTestCycles: vi.fn(),
  deleteTestCycle: vi.fn(),
  deleteModule: vi.fn(),
  updateTestCaseProperties: vi.fn(),
  listTestCaseFields: vi.fn(),
}))

vi.mock('@/tools/test_design/list_test_cases.js', () => ({ getTestCases: mocks.getTestCases }))
vi.mock('@/tools/test_design/list_modules.js', () => ({ listModules: mocks.listModules }))
vi.mock('@/tools/test_design/create_module.js', () => ({ createModule: mocks.createModule }))
vi.mock('@/tools/test_execution/create_test_cycle.js', () => ({ createExecutionFolder: mocks.createExecutionFolder }))
vi.mock('@/tools/test_execution/add_test_cases.js', () => ({ addTestCases: mocks.addTestCases }))
vi.mock('@/tools/projects/list_projects.js', () => ({ listProjects: mocks.listProjects }))
vi.mock('@/tools/test_execution/list_test_cycle.js', () => ({ listTestCycles: mocks.listTestCycles }))
vi.mock('@/tools/test_execution/delete_test_cycle.js', () => ({ deleteTestCycle: mocks.deleteTestCycle }))
vi.mock('@/tools/test_design/delete_module.js', () => ({ deleteModule: mocks.deleteModule }))
vi.mock('@/tools/test_design/update_test_case_properties.js', () => ({
  updateTestCaseProperties: mocks.updateTestCaseProperties,
}))
vi.mock('@/tools/test_design/list_test_case_fields.js', () => ({ listTestCaseFields: mocks.listTestCaseFields }))

import { server } from '@/server.js'

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }
const CREATE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true }
const DESTRUCTIVE = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }

type Mock = ReturnType<typeof vi.fn>

interface ToolCase {
  name: string
  annotations: typeof READ_ONLY
  handler: Mock
  args: Record<string, unknown>
}

const TOOLS: ToolCase[] = [
  {
    name: 'list-test-cases',
    annotations: READ_ONLY,
    handler: mocks.getTestCases,
    args: { projectId: '1', moduleId: 10, filters: [{ field: 'Type', value: 'Manual' }] },
  },
  { name: 'list-modules', annotations: READ_ONLY, handler: mocks.listModules, args: { projectId: '1', query: 'Smoke' } },
  { name: 'create-module', annotations: CREATE, handler: mocks.createModule, args: { projectId: '1', name: 'M', parentId: 5 } },
  {
    name: 'create-test-cycle',
    annotations: CREATE,
    handler: mocks.createExecutionFolder,
    args: { projectId: '1', name: 'Sprint 1' },
  },
  {
    name: 'add-test-cases',
    annotations: CREATE,
    handler: mocks.addTestCases,
    args: { projectId: '1', suiteId: 7, testCases: [{ id: 1, name: 'TC1' }] },
  },
  { name: 'list-projects', annotations: READ_ONLY, handler: mocks.listProjects, args: { projectId: 3 } },
  { name: 'list-test-cycle', annotations: READ_ONLY, handler: mocks.listTestCycles, args: { projectId: '1', name: 'Reg' } },
  { name: 'delete-test-cycle', annotations: DESTRUCTIVE, handler: mocks.deleteTestCycle, args: { projectId: '1', id: 9 } },
  { name: 'delete-module', annotations: DESTRUCTIVE, handler: mocks.deleteModule, args: { projectId: '1', id: 8 } },
  { name: 'list-test-case-fields', annotations: READ_ONLY, handler: mocks.listTestCaseFields, args: { projectId: '1' } },
  {
    name: 'update-test-case-properties',
    annotations: DESTRUCTIVE,
    handler: mocks.updateTestCaseProperties,
    args: { projectId: '1', testCaseId: 42, status: 'New', testSuite: ['Smoke'] },
  },
]

const client = new Client({ name: 'test-client', version: '0.0.0' })
let tools: Tool[]

beforeAll(async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)])
  tools = (await client.listTools()).tools
})

afterAll(async () => {
  await client.close()
  await server.close()
})

beforeEach(() => {
  vi.clearAllMocks()
})

describe('server tool registry', () => {
  it('registers exactly the expected tools', () => {
    expect(tools.map((t) => t.name).sort()).toEqual(TOOLS.map((t) => t.name).sort())
  })

  it.each(TOOLS)('$name declares all four annotation hints as booleans', ({ name, annotations }) => {
    const tool = tools.find((t) => t.name === name)!
    expect(tool.title).toBeTruthy()
    for (const hint of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'] as const) {
      expect(typeof tool.annotations?.[hint]).toBe('boolean')
    }
    expect(tool.annotations).toMatchObject(annotations)
  })

  it.each(TOOLS)('$name delegates to its handler and returns JSON text', async ({ name, handler, args }) => {
    handler.mockResolvedValue({ ok: name })
    const result = await client.callTool({ name, arguments: args })
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith(expect.objectContaining(args))
    expect(result.isError).toBeFalsy()
    expect(result.content).toEqual([{ type: 'text', text: JSON.stringify({ ok: name }, null, 2) }])
  })

  it('rejects invalid arguments for list-test-cases without calling the handler', async () => {
    const result = await client.callTool({ name: 'list-test-cases', arguments: { projectId: '1', moduleId: 'x' } })
    expect(result.isError).toBe(true)
    expect(mocks.getTestCases).not.toHaveBeenCalled()
  })
})
