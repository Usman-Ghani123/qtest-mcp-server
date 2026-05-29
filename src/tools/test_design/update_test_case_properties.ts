import { config } from '@/config.js'
import { qtestFetch } from '@/client.js'
import type {
  QTestFieldDefinition,
  QTestFieldAllowedValue,
  QTestTestCase,
  UpdateTestCasePropertiesArgs,
} from '@/types.js'

const FIELD_KEYS: Record<string, string> = {
  status: 'Status',
  type: 'Type',
  priority: 'Priority',
  testSuite: 'Test Suite',
}

function resolveValue(
  field: QTestFieldDefinition,
  label: string
): number {
  const match = field.allowed_values?.find(
    (v: QTestFieldAllowedValue) => v.label.toLowerCase() === label.toLowerCase()
  )
  if (!match) {
    const valid = field.allowed_values?.map((v) => v.label).join(', ') ?? 'none'
    throw new Error(
      `Invalid value "${label}" for field "${field.label}". Valid values: ${valid}`
    )
  }
  return match.value
}

export async function updateTestCaseProperties(
  args: UpdateTestCasePropertiesArgs
): Promise<QTestTestCase> {
  const { projectId, testCaseId, status, type, priority, testSuite } = args

  const fieldsRaw = await qtestFetch(
    config,
    projectId,
    '/settings/test-cases/fields',
    'GET'
  )
  const fieldDefs = (Array.isArray(fieldsRaw) ? fieldsRaw : []) as QTestFieldDefinition[]

  const updates: Record<string, string | string[]> = {}
  if (status !== undefined) updates.status = status
  if (type !== undefined) updates.type = type
  if (priority !== undefined) updates.priority = priority
  if (testSuite !== undefined) updates.testSuite = testSuite

  const properties: { field_id: number; field_value: string }[] = []

  for (const [key, userValue] of Object.entries(updates)) {
    const fieldLabel = FIELD_KEYS[key]
    const fieldDef = fieldDefs.find(
      (f) => f.label.toLowerCase() === fieldLabel.toLowerCase()
    )
    if (!fieldDef) {
      throw new Error(`Field "${fieldLabel}" not found in this project's test case field definitions.`)
    }

    if (Array.isArray(userValue)) {
      const values = userValue.map((v) => resolveValue(fieldDef, v))
      properties.push({ field_id: fieldDef.id, field_value: JSON.stringify(values) })
    } else {
      properties.push({ field_id: fieldDef.id, field_value: String(resolveValue(fieldDef, userValue)) })
    }
  }

  const result = await qtestFetch(
    config,
    projectId,
    `/test-cases/${testCaseId}`,
    'PUT',
    { properties }
  )

  return result as QTestTestCase
}
