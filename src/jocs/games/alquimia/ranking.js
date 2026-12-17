// Mulassa Alchemy's all-time board: the games' board service (src/jocs/ranking/service.js) on Alchemy's
// RPCs (my_alchemy, get_alchemy_board, get_alchemy_player) and alchemy-score. Loaded only when needed.
import { rankingService } from '../../ranking/service.js';

export const { me, board, player, publish, keep, pending, forget } = rankingService('alchemy', run => run.elements ?? 0);
