// Empty handlers for features that are not built yet. Each one is already
// wired to its control, so this file is the map of where logic will go.
// They intentionally do nothing.

// --- Profile step -----------------------------------------------------------
export function handleNeedToggle(_needId: string): void {}
export function handleIntensitySelect(_needId: string, _level: string): void {}
export function handlePresetSelect(_presetId: string): void {}

// --- Medication step --------------------------------------------------------
export function handleMedicationSearch(_query: string): void {}
export function handleMedicationSelect(_medicationId: string): void {}
export function handleScanCamera(): void {}
export function handleScanUpload(): void {}
export function handleScanDemo(): void {}
export function handleTimeSlotToggle(_slotId: string): void {}
export function handleDoseChange(_dose: string): void {}
export function handleMealRelationSelect(_relationId: string): void {}
export function handleDurationChange(_amount: string): void {}
export function handleDurationUnitChange(_unitId: string): void {}
export function handleCreateCard(): void {}

// --- Guidance card step -----------------------------------------------------
export function handleReadAloud(): void {}
export function handleModeChange(_modeId: string): void {}
