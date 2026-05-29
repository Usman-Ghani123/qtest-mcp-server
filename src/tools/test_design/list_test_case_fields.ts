import { config } from '@/config.js'
import { qtestFetch } from '@/client.js'
import type { QTestFieldDefinition } from '@/types.js'

export interface ListTestCaseFieldsArgs {
  projectId: string
}

export async function listTestCaseFields(
  args: ListTestCaseFieldsArgs
): Promise<QTestFieldDefinition[]> {
  const { projectId } = args
  const raw = await qtestFetch(config, projectId, '/settings/test-cases/fields', 'GET')
  return (Array.isArray(raw) ? raw : []) as QTestFieldDefinition[]
}
