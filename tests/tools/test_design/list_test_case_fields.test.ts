import { vi, describe, it, expect, beforeEach } from 'vitest'
import * as clientModule from '@/client.js'

vi.mock('@/client.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/client.js')>()
  return {
    ...original,
    qtestFetch: vi.fn(),
  }
})

const mockQtestFetch = vi.mocked(clientModule.qtestFetch)

import { listTestCaseFields } from '@/tools/test_design/list_test_case_fields.js'

describe('listTestCaseFields', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls the test-case fields settings endpoint', async () => {
    mockQtestFetch.mockResolvedValue([])
    await listTestCaseFields({ projectId: '1' })
    expect(mockQtestFetch).toHaveBeenCalledWith(
      expect.anything(),
      '1',
      '/settings/test-cases/fields',
      'GET'
    )
  })

  it('returns the field definitions array', async () => {
    const fields = [
      { id: 1, label: 'Status', multiple: false, constrained: true, allowed_values: [{ value: 10, label: 'New' }] },
    ]
    mockQtestFetch.mockResolvedValue(fields)
    await expect(listTestCaseFields({ projectId: '1' })).resolves.toEqual(fields)
  })

  it('returns an empty array when the response is not an array', async () => {
    mockQtestFetch.mockResolvedValue({ unexpected: true })
    await expect(listTestCaseFields({ projectId: '1' })).resolves.toEqual([])
  })
})
