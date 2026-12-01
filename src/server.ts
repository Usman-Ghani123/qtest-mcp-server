import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { getTestCases } from '@/tools/test_design/list_test_cases.js'
import { listModules } from '@/tools/test_design/list_modules.js'
import { createModule } from '@/tools/test_design/create_module.js'
import { createExecutionFolder } from '@/tools/test_execution/create_test_cycle.js'
import { addTestCases } from '@/tools/test_execution/add_test_cases.js'
import { listProjects } from '@/tools/projects/list_projects.js'
import { listTestCycles } from '@/tools/test_execution/list_test_cycle.js'
import { deleteTestCycle } from '@/tools/test_execution/delete_test_cycle.js'
import { deleteModule } from '@/tools/test_design/delete_module.js'
import { updateTestCaseProperties } from '@/tools/test_design/update_test_case_properties.js'
import { listTestCaseFields } from '@/tools/test_design/list_test_case_fields.js'

// All qTest tools call an external API, so openWorldHint is always true.
const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
}

// Creates new entities; repeating the call creates duplicates.
const CREATE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
}

// Deletes or overwrites existing data; repeating with same args has no further effect.
const DESTRUCTIVE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: true,
}

export const server = new McpServer(
  { name: 'qtest-mcp-server', version: '0.1.5' },
  { capabilities: { tools: {} } }
)

server.registerTool(
  'list-test-cases',
  {
    title: 'List Test Cases',
    annotations: READ_ONLY,
    description:
      'Test Design — fetch test cases from a qTest module with optional property filters (Type, Status, Priority, version, etc.). Requires moduleId (numeric).',
    inputSchema: {
      projectId: z.string().describe('Numeric project ID as string'),
      moduleId: z.number().int().describe('Numeric ID of the module'),
      filters: z
        .array(
          z.object({
            field: z.string().describe('Field name — top-level (e.g. "version") or property (e.g. "Type", "Status")'),
            value: z.string().describe('Value to match (case-insensitive)'),
          })
        )
        .optional()
        .describe('Filter by fields (AND logic); omit to return all'),
    },
  },
  async ({ projectId, moduleId, filters }) => {
    const result = await getTestCases({ projectId, moduleId, filters })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'list-modules',
  {
    title: 'List Modules',
    annotations: READ_ONLY,
    description:
      'Test Design — list qTest Test Design modules. Pass query to search by name, parentId to list children, or neither for root-level listing',
    inputSchema: {
      projectId: z.string(),
      parentId: z.number().int().optional().describe('List children of this module ID'),
      query: z.string().optional().describe('Search modules by name'),
    },
  },
  async ({ projectId, parentId, query }) => {
    const result = await listModules({ projectId, parentId, query })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'create-module',
  {
    title: 'Create Module',
    annotations: CREATE,
    description: 'Test Design — create a new module in qTest Test Design to organise test cases',
    inputSchema: {
      projectId: z.string(),
      name: z.string().describe('Name of the new module'),
      parentId: z.number().int().optional().describe('Parent module ID; omit to create at root'),
    },
  },
  async ({ projectId, name, parentId }) => {
    const result = await createModule({ projectId, name, parentId })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'create-test-cycle',
  {
    title: 'Create Test Cycle',
    annotations: CREATE,
    description:
      'Test Execution — create a test cycle (execution folder) in qTest Test Execution to group test runs for a sprint, release, or regression campaign',
    inputSchema: {
      projectId: z.string(),
      name: z.string().describe('Name of the new test cycle'),
      parentId: z
        .number()
        .int()
        .optional()
        .describe('Parent test cycle ID; omit to create at root'),
    },
  },
  async ({ projectId, name, parentId }) => {
    const result = await createExecutionFolder({ projectId, name, parentId })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'add-test-cases',
  {
    title: 'Add Test Cases to Suite',
    annotations: CREATE,
    description:
      'Test Execution — add test cases as test runs into a qTest Test Execution suite (inside a test cycle)',
    inputSchema: {
      projectId: z.string(),
      suiteId: z
        .number()
        .int()
        .describe('ID of the test execution suite to add runs into'),
      testCases: z
        .array(z.object({ id: z.number().int(), name: z.string() }))
        .describe('Test cases to add as test runs'),
    },
  },
  async ({ projectId, suiteId, testCases }) => {
    const result = await addTestCases({ projectId, suiteId, testCases })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'list-projects',
  {
    title: 'List Projects',
    annotations: READ_ONLY,
    description:
      'Projects — list all qTest projects, or fetch a single project by ID',
    inputSchema: {
      projectId: z.number().int().optional().describe('Project ID; omit to list all projects'),
    },
  },
  async ({ projectId }) => {
    const result = await listProjects({ projectId })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'list-test-cycle',
  {
    title: 'List Test Cycles',
    annotations: READ_ONLY,
    description:
      'Test Execution — list qTest test cycles. Omit all optional args for root-level listing, provide id for a single cycle, or provide name to filter by name (case-insensitive exact match)',
    inputSchema: {
      projectId: z.string().describe('Numeric project ID as string'),
      id: z.number().int().optional().describe('Test cycle ID; returns a single cycle'),
      name: z.string().optional().describe('Filter cycles by name (case-insensitive exact match)'),
      parentId: z.number().int().optional().describe('List child cycles of this parent test cycle ID'),
    },
  },
  async ({ projectId, id, name, parentId }) => {
    const result = await listTestCycles({ projectId, id, name, parentId })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'delete-test-cycle',
  {
    title: 'Delete Test Cycle',
    annotations: DESTRUCTIVE,
    description:
      'Test Execution — delete a qTest test cycle by numeric id. Cascades to all child test cycles, test suites, and test runs automatically.',
    inputSchema: {
      projectId: z.string().describe('Numeric project ID as string'),
      id: z.number().int().describe('Test cycle numeric ID to delete'),
    },
  },
  async ({ projectId, id }) => {
    const result = await deleteTestCycle({ projectId, id })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'delete-module',
  {
    title: 'Delete Module',
    annotations: DESTRUCTIVE,
    description:
      'Test Design — delete a qTest test module by numeric id. Cascades to all child modules and test cases automatically.',
    inputSchema: {
      projectId: z.string().describe('Numeric project ID as string'),
      id: z.number().int().describe('Numeric module ID to delete'),
    },
  },
  async ({ projectId, id }) => {
    const result = await deleteModule({ projectId, id })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'list-test-case-fields',
  {
    title: 'List Test Case Fields',
    annotations: READ_ONLY,
    description:
      'Test Design — list all field definitions for test cases in a project, including each field\'s label and its full set of allowed values. ' +
      'Call this before update-test-case-properties to discover the exact labels you can pass for Status, Type, Priority, Test Suite, or any other constrained field.',
    inputSchema: {
      projectId: z.string().describe('Numeric project ID as string'),
    },
  },
  async ({ projectId }) => {
    const result = await listTestCaseFields({ projectId })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

server.registerTool(
  'update-test-case-properties',
  {
    title: 'Update Test Case Properties',
    annotations: DESTRUCTIVE,
    description:
      'Test Design — update properties of an existing test case (Status, Type, Priority, Test Suite). ' +
      'Values are validated dynamically against the project\'s field definitions; pass human-readable labels ' +
      '(e.g. "In Progress", "Automated", "High"). At least one property must be provided. Returns the updated test case.',
    inputSchema: {
      projectId: z.string().describe('Numeric project ID as string'),
      testCaseId: z.number().int().describe('Numeric ID of the test case to update'),
      status: z.string().optional().describe('New status label (e.g. "New", "In Progress", "Complete")'),
      type: z.string().optional().describe('New type label (e.g. "Manual", "Automated", "Performance")'),
      priority: z.string().optional().describe('New priority label (e.g. "Low", "Medium", "High", "Urgent")'),
      testSuite: z
        .array(z.string())
        .optional()
        .describe('Test suite labels to assign (e.g. ["Regression", "Smoke"]); replaces existing selection'),
    },
  },
  async ({ projectId, testCaseId, status, type, priority, testSuite }) => {
    const result = await updateTestCaseProperties({ projectId, testCaseId, status, type, priority, testSuite })
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  }
)

export async function startServer(): Promise<void> {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}
