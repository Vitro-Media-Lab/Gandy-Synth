// Shared wall-clock game time advanced by the PreviewCanvas rAF loop.
// Read by the audio engine so both stay in sync without coupling components.
export const liveT = { current: 0 }
