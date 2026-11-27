import { Button } from '../../components/ui/Button'
import { PRESETS } from '../../data/placeholders'
import { handlePresetSelect } from '../../handlers/stubs'

export function PresetRow() {
  return (
    <div className="preset-row">
      {PRESETS.map((preset) => (
        <Button key={preset.id} onClick={() => handlePresetSelect(preset.id)}>
          {preset.label}
        </Button>
      ))}
    </div>
  )
}
