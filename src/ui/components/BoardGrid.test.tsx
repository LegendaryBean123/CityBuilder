// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BoardGrid, type BoardTileView } from './BoardGrid'

// A 2×1 board: grass + forest, with a building on the grass tile.
const tiles: BoardTileView[] = [
  { x: 0, y: 0, terrain: 'grass', entityId: 'e1', marker: 'L' },
  { x: 1, y: 0, terrain: 'forest' },
]

describe('<BoardGrid>', () => {
  it('renders a cell per tile and reports clicks with coordinates', async () => {
    const onTileClick = vi.fn()
    render(
      <BoardGrid
        width={2}
        tiles={tiles}
        selectedEntityId={null}
        previewAt={null}
        previewValid={false}
        onTileEnter={() => {}}
        onTileLeave={() => {}}
        onTileClick={onTileClick}
      />,
    )
    expect(screen.getAllByRole('gridcell')).toHaveLength(2)
    await userEvent.click(screen.getByRole('gridcell', { name: /Tile 1,0 forest/i }))
    expect(onTileClick).toHaveBeenCalledWith(1, 0)
  })

  it('shows the entity marker on an occupied tile', () => {
    render(
      <BoardGrid
        width={2}
        tiles={tiles}
        selectedEntityId="e1"
        previewAt={null}
        previewValid={false}
        onTileEnter={() => {}}
        onTileLeave={() => {}}
        onTileClick={() => {}}
      />,
    )
    expect(screen.getByText('L')).toBeInTheDocument()
  })

  it('reports the hovered tile for the live preview', async () => {
    const onTileEnter = vi.fn()
    render(
      <BoardGrid
        width={2}
        tiles={tiles}
        selectedEntityId={null}
        previewAt={null}
        previewValid={false}
        onTileEnter={onTileEnter}
        onTileLeave={() => {}}
        onTileClick={() => {}}
      />,
    )
    await userEvent.hover(screen.getByRole('gridcell', { name: /Tile 0,0/i }))
    expect(onTileEnter).toHaveBeenCalledWith(0, 0)
  })
})
