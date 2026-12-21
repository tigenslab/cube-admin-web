type PositionedBlock = { position?: number; ancestry?: string }

export function compareBlockPosition(a: PositionedBlock, b: PositionedBlock): number {
  const position = (item: PositionedBlock) => typeof item.position === 'number' && Number.isFinite(item.position) ? item.position : Infinity
  return position(a) - position(b)
}

export function firstRootBlock<T extends PositionedBlock>(blocks: T[]): T | undefined {
  return blocks.filter(block => !block.ancestry?.split('/').filter(Boolean).length).sort(compareBlockPosition)[0]
}
