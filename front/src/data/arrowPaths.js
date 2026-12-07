export const ARROW_LEVELS = [
  ['.>>', 'v.^', '<..'],
  ['.v<', '>v.', '.>v'],
  ['.v<', '>v^', '^.<', '.<^'],
  ['<>v', '<^v', '.vv', 'vvv', 'v<<'],
  ['>v.', '^>v', 'v>.', 'v<v', '<v<', '>vv'],
  ['v>^', '<.<', 'v>^', 'vvv', 'vv.', 'v<v', '>>>'],
]

export const ARROW_COLUMNS = 3
export const HINT_MOVE = -1
export const CLEAR_POINTS = 10
export const BLOCKED_COST = 5
export const HINT_COST = 10
export const levelBonus = (level) => 50 + 10 * level

const offsets = { '^': [-1, 0], 'v': [1, 0], '<': [0, -1], '>': [0, 1] }

export function createArrowGrid(level) {
  return ARROW_LEVELS[level].map((row) => [...row])
}

export function findArrowBlocker(grid, row, col) {
  const [rowStep, colStep] = offsets[grid[row][col]]
  for (let r = row + rowStep, c = col + colStep; grid[r]?.[c] !== undefined; r += rowStep, c += colStep) {
    if (grid[r][c] !== '.') return r * ARROW_COLUMNS + c
  }
  return null
}

export function gradeArrowLevel(level, moves) {
  if (!Number.isInteger(level) || !ARROW_LEVELS[level] || !Array.isArray(moves) || moves.length > 100) return null
  const grid = createArrowGrid(level)
  let bonus = levelBonus(level)
  let cleared = 0
  let left = grid.flat().filter(cell => cell !== '.').length
  for (const move of moves) {
    if (!left || !Number.isInteger(move)) return null
    if (move === HINT_MOVE) {
      bonus = Math.max(0, bonus - HINT_COST)
      continue
    }
    const row = Math.floor(move / ARROW_COLUMNS)
    const col = move % ARROW_COLUMNS
    if (!grid[row]?.[col] || grid[row][col] === '.') return null
    if (findArrowBlocker(grid, row, col) !== null) {
      bonus = Math.max(0, bonus - BLOCKED_COST)
      continue
    }
    grid[row][col] = '.'
    cleared += 1
    left -= 1
  }
  return left ? null : cleared * CLEAR_POINTS + bonus
}
