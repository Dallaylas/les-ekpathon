// Tool names the model may call. api/agent.js declares the same tools to
// the model (tests/agent.test.ts checks the two lists match).

export const TOOL_NAMES = [
  'list_my_medicines',
  'add_medicine',
  'set_schedule',
  'remove_medicine',
  'search_medicine',
  'read_section',
  'ask_leaflet',
  'playback',
  'get_settings',
  'update_settings',
  'screen_actions',
  'screen_action',
] as const

export type ToolName = (typeof TOOL_NAMES)[number]

export function isToolName(name: string): name is ToolName {
  return (TOOL_NAMES as readonly string[]).includes(name)
}
