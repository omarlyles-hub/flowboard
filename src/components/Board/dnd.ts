/**
 * The id of the card being dragged. Browsers hide dataTransfer contents during
 * dragover, so columns read it from here to work out where to show the drop line.
 */
export const dragState: { id: string | null } = { id: null };
