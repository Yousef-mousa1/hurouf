import { ARROW_LEVELS, gradeArrowLevel } from './arrowPaths.js'

export const CHALLENGES = {
  arrowPaths: { title: ['مسارات الأسهم', 'Arrow Paths'], intro: ['طلّع الأسهم واكتشف كلمة', 'Clear the arrows to reveal a word'], levels: ARROW_LEVELS },
  story: {
    title: ['رتّب القصة', 'Put the Story in Order'],
    intro: ['رتّب الصور عشان تحكي القصة', 'Put the pictures in story order'],
    levels: [
      { options: ['flower', 'seed', 'water'], answer: [1, 2, 0],
        spoken: ['زرعنا البذرة، سقيناها، وبعدها طلعت الزهرة.', 'We planted the seed, watered it, and then a flower grew.'] },
      { options: ['food', 'pan', 'egg', 'stove'], answer: [2, 1, 3, 0],
        spoken: ['جهّزنا البيضة، وكسرناها في الطاسة، وسويناها، وبعدين فطرنا.', 'We got an egg, cracked it into the pan, cooked it, and ate breakfast.'] },
      { options: ['parcel', 'gift', 'wash', 'bow', 'brush'], answer: [1, 0, 3],
        spoken: ['اخترنا الهدية، لفيناها، وبعدها حطينا عليها شريطة.', 'We picked a gift, wrapped it, and tied a ribbon around it.'] },
    ],
  },
  change: {
    title: ['إيه اللي اتغيّر؟', 'What Changed?'],
    intro: ['افتكر المشهد واكتشف الحاجة اللي اتبدلت', 'Remember the scene and spot the change'],
    levels: [
      { before: ['book', 'pen', 'bag'], options: ['book', 'ball', 'bag'], answer: [1] },
      { before: ['flower', 'sun', 'apple', 'bird'], options: ['flower', 'moon', 'apple', 'bird'], answer: [1] },
      { before: ['book', 'pen', 'bag', 'water', 'apple', 'sun'], options: ['book', 'brush', 'bag', 'water', 'pear', 'sun'], answer: [1, 4], unordered: true },
    ],
  },
  listenSteps: {
    title: ['اسمع ونفّذ', 'Listen and Follow'],
    intro: ['اسمع التعليمات واضغط الصور بالترتيب', 'Listen and tap the pictures in order'],
    levels: [
      { options: ['book', 'pen', 'bag'], answer: [1, 0], spoken: ['اضغط على القلم وبعدين الكتاب.', 'Tap the pencil and then the book.'] },
      { options: ['water', 'moon', 'sun', 'pen', 'flower'], answer: [2, 0, 4], spoken: ['اضغط على الشمس، بعدها الميّه، وفي الآخر الزهرة.', 'Tap the sun, then the water, and finally the flower.'] },
      { options: ['apple', 'bird', 'book', 'sun', 'bag', 'ball'], answer: [4, 0, 1, 2], spoken: ['ابدأ بالشنطة، بعدها التفاحة، بعدين العصفور، واختم بالكتاب.', 'Start with the backpack, then the apple and the bird, and finish with the book.'] },
    ],
  },
  pattern: {
    title: ['كمّل النمط', 'Complete the Pattern'],
    intro: ['لاحظ ترتيب الأشكال واختار اللي يكمل السلسلة', 'Spot the rule and pick what comes next'],
    levels: [
      { prefix: ['circle', 'square', 'circle', 'square'], options: ['triangle', 'circle', 'square'], answer: [1] },
      { prefix: ['star', 'star', 'triangle', 'star', 'star', 'triangle'], options: ['circle', 'triangle', 'star'], answer: [2, 2, 1] },
      { prefix: ['circle', 'triangle', 'triangle', 'square', 'circle', 'triangle', 'triangle', 'square'], options: ['square', 'star', 'triangle', 'circle'], answer: [3, 2, 2, 0] },
    ],
  },
  robot: {
    title: ['وصّل الروبوت', 'Guide the Robot'],
    intro: ['خطّط لحركة الروبوت لحد النجمة', 'Plan the robot’s route to the star'],
    levels: [
      ['R..', '.#.', '..G'],
      ['R#..', '..#.', '#...', '..#G'],
      ['R.#..', '#.#.#', '..#..', '.##.#', '....G'],
    ],
  },
}

const steps = [[-1, 0], [0, 1], [1, 0], [0, -1]]

export function walkRobot(board, moves) {
  let row = board.findIndex(line => line.includes('R'))
  let col = board[row].indexOf('R')
  for (const move of moves) {
    if (!Number.isInteger(move) || !steps[move] || board[row][col] === 'G') return { row, col, invalid: true }
    const [dr, dc] = steps[move]
    const cell = board[row + dr]?.[col + dc]
    if (!cell || cell === '#') return { row, col, invalid: true }
    row += dr
    col += dc
  }
  return { row, col, finished: board[row][col] === 'G' }
}

export function choiceProgress(puzzle, moves) {
  const pending = [...puzzle.answer]
  let misses = 0
  for (const move of moves) {
    if (!pending.length || !Number.isInteger(move) || !puzzle.options[move]) return null
    const index = puzzle.unordered ? pending.indexOf(move) : move === pending[0] ? 0 : -1
    if (index === -1) misses += 1
    else pending.splice(index, 1)
  }
  return { correct: puzzle.answer.length - pending.length, misses, finished: !pending.length }
}

export function gradeFocusLevel(game, level, moves) {
  if (!Object.hasOwn(CHALLENGES, game) || !Number.isInteger(level) || !Array.isArray(moves) || moves.length > 100) return null
  const puzzle = CHALLENGES[game].levels[level]
  if (!puzzle) return null
  if (game === 'arrowPaths') return gradeArrowLevel(level, moves)
  if (game === 'robot') {
    return walkRobot(puzzle, moves).finished ? 100 + 20 * level + Math.max(0, 80 - 4 * moves.length) : null
  }
  const progress = choiceProgress(puzzle, moves)
  return progress?.finished ? 100 + 20 * level + Math.max(0, 40 - 5 * progress.misses) : null
}
