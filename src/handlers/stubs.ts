// Empty handlers for features that are not built yet. Each one is already
// wired to its control, so this file is the map of where logic will go.
// They intentionally do nothing.

// --- Scan page --------------------------------------------------------------
/** A JPEG frame captured from the live camera. */
export function handleScanCapture(_image: Blob): void {}
/** A photo or PDF of the leaflet chosen from the phone. */
export function handleScanUpload(_file: File): void {}
export function handleScanDemo(): void {}

// --- Main page: medication and regimen -------------------------------------
export function handleMedicationSearch(_query: string): void {}
export function handleMedicationSelect(_medicationId: string): void {}
export function handleTimeSlotToggle(_slotId: string): void {}
export function handleDoseChange(_dose: string): void {}
export function handleMealRelationSelect(_relationId: string): void {}
export function handleDurationChange(_amount: string): void {}
export function handleDurationUnitChange(_unitId: string): void {}
export function handleCreateCard(): void {}

// --- Main page: guidance card ----------------------------------------------
export function handleReadAloud(): void {}
export function handleModeChange(_modeId: string): void {}
