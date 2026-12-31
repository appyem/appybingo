import { requestRepository as fbReq } from './FirebaseRequestRepository';
import { cardRepository as fbCard } from './FirebaseCardRepository';
import { gameRepository as fbGame } from './FirebaseGameRepository';
import { playerRepository as fbPlayer } from './FirebasePlayerRepository';
import { CardAssignmentService } from '../services/CardAssignmentService';
import { organizerRepository as fbOrg } from './FirebaseOrganizerRepository';

export const requestRepository = fbReq;
export const cardRepository = fbCard;
export const gameRepository = fbGame;
export const playerRepository = fbPlayer;
export const cardAssignmentService = new CardAssignmentService(requestRepository, cardRepository);
export const organizerRepository = fbOrg;