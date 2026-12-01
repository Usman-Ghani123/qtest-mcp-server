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

import { updateTestCaseProperties } from '@/tools/test_design/update_test_case_properties.js'

const FIELDS = [
  {
    id: 100,
    label: 'Status',
    multiple: false,
    constrained: true,
    allowed_values: [
      { value: 1, label: 'New' },
      { value: 2, label: 'In Progress' },
    ],
  },
  {
    id: 200,
    label: 'Type',
    multiple: false,
    constrained: true,
    allowed_values: [{ value: 3, label: 'Automated' }],
  },
  {
    id: 300,
    label: 'Priority',
    multiple: false,
    constrained: true,
    allowed_values: [{ value: 4, label: 'High' }],
  },
  {
    id: 400,
    label: 'Test Suite',
    multiple: true,
    constrained: true,
    allowed_values: [
      { value: 5, label: 'Regression' },
      { value: 6, label: 'Smoke' },
    ],
  },
]

function mockFieldsThenUpdate(updated: unknown = { id: 42, name: 'TC', properties: [] }) {
  mockQtestFetch.mockResolvedValueOnce(FIELDS).mockResolvedValueOnce(updated)
}

describe('updateTestCaseProperties', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches field definitions, then PUTs resolved values', async () => {
    mockFieldsThenUpdate()
    await updateTestCaseProperties({ projectId: '1', testCaseId: 42, status: 'In Progress' })
    expect(mockQtestFetch).toHaveBeenNthCalledWith(1, expect.anything(), '1', '/settings/test-cases/fields', 'GET')
    expect(mockQtestFetch).toHaveBeenNthCalledWith(2, expect.anything(), '1', '/test-cases/42', 'PUT', {
      properties: [{ field_id: 100, field_value: '2' }],
    })
  })

  it('matches labels case-insensitively', async () => {
    mockFieldsThenUpdate()
    await updateTestCaseProperties({ projectId: '1', testCaseId: 42, type: 'automated', priority: 'HIGH' })
    expect(mockQtestFetch.mock.calls[1][4]).toEqual({
      properties: [
        { field_id: 200, field_value: '3' },
        { field_id: 300, field_value: '4' },
      ],
    })
  })

  it('encodes multi-value testSuite as a JSON array of ids', async () => {
    mockFieldsThenUpdate()
    await updateTestCaseProperties({ projectId: '1', testCaseId: 42, testSuite: ['Regression', 'Smoke'] })
    expect(mockQtestFetch.mock.calls[1][4]).toEqual({
      properties: [{ field_id: 400, field_value: '[5,6]' }],
    })
  })

  it('returns the updated test case', async () => {
    const updated = { id: 42, name: 'TC', properties: [] }
    mockFieldsThenUpdate(updated)
    await expect(
      updateTestCaseProperties({ projectId: '1', testCaseId: 42, status: 'New' })
    ).resolves.toEqual(updated)
  })

  it('throws listing valid values when a label is unknown, without PUTting', async () => {
    mockQtestFetch.mockResolvedValueOnce(FIELDS)
    await expect(
      updateTestCaseProperties({ projectId: '1', testCaseId: 42, status: 'Bogus' })
    ).rejects.toThrow('Invalid value "Bogus" for field "Status". Valid values: New, In Progress')
    expect(mockQtestFetch).toHaveBeenCalledTimes(1)
  })

  it('throws when the field is missing from the project definitions', async () => {
    mockQtestFetch.mockResolvedValueOnce([])
    await expect(
      updateTestCaseProperties({ projectId: '1', testCaseId: 42, priority: 'High' })
    ).rejects.toThrow('Field "Priority" not found')
  })
})
