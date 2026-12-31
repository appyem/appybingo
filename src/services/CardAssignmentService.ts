import { generateUniqueValidCard } from '@domain/cards/service';
import { validateBingoCard } from '@domain/cards/validator';
import { createUUID } from '@utils/ids';
import type { Card, RequestId, GameId } from '@bingo-types/index';
import type { RequestRepository } from '../repositories/RequestRepository';
import type { CardRepository } from '../repositories/CardRepository';

export class CardAssignmentService {
  constructor(
    private requestRepo: RequestRepository,
    private cardRepo: CardRepository
  ) {}

  async generateCardsForRequest(requestId: RequestId, gameId: GameId): Promise<Card[]> {
    const request = await this.requestRepo.getRequestById(requestId);
    if (!request) throw new Error('Solicitud no encontrada');
    if (request.status !== 'APROBADA') {
      throw new Error('No se pueden generar cartones para una solicitud con estado: ' + request.status);
    }
    
    const existing = await this.cardRepo.getCardsByRequestId(requestId);
    if (existing.length > 0) return existing;

    // OPTIMIZACIÓN CRÍTICA: Cargar todos los fingerprints y números visibles existentes EN UNA SOLA VEZ
    console.log(`🚀 [Optimización] Cargando datos existentes del juego ${gameId} para generación masiva...`);
    const allGameCards = await this.cardRepo.getCardsByGameId(gameId);
    
    const existingFingerprints = new Set<string>();
    const existingVisibleNumbers = new Set<string>();
    
    allGameCards.forEach(card => {
      existingFingerprints.add(card.fingerprint);
      existingVisibleNumbers.add(card.cardNumberFormatted);
    });

    console.log(`ℹ️ [Optimización] ${existingFingerprints.size} fingerprints y ${existingVisibleNumbers.size} números visibles cargados en memoria.`);

    const cardsToCreate: Card[] = [];
    const localUsedFingerprints = new Set<string>(); // Para evitar duplicados en el mismo lote

    for (let i = 0; i < request.requestedCards; i++) {
      let attempts = 0;
      let created = false;
      
      while (attempts < 100 && !created) {
        // Usamos el Set local para evitar colisiones dentro del mismo batch de generación
        const { matrix, fingerprint } = generateUniqueValidCard(localUsedFingerprints);
        if (!validateBingoCard(matrix).valid) { attempts++; continue; }
        
        // Verificación INSTANTÁNEA en memoria (sin llamar a Firebase)
        if (existingFingerprints.has(fingerprint)) { 
          attempts++; 
          continue; 
        }

        let visibleNumber = '';
        let isUsed = true;
        let numAtt = 0;
        while (isUsed && numAtt < 100) {
          visibleNumber = 'AB-' + (Math.floor(Math.random() * 900000) + 100000);
          // Verificación INSTANTÁNEA en memoria
          isUsed = existingVisibleNumbers.has(visibleNumber) || localUsedFingerprints.has(visibleNumber); // Nota: usamos el set local como proxy rápido
          numAtt++;
        }
        if (isUsed) throw new Error('No se pudo generar un número visible único tras múltiples intentos.');

        const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://appybingo.com';
        const cardId = createUUID();
        
        const newCard: Card = {
          id: cardId,
          gameId,
          playerId: request.playerId,
          requestId,
          cardNumberFormatted: visibleNumber,
          fingerprint,
          matrix,
          status: 'ASSIGNED',
          createdAt: Date.now(),
          assignedAt: Date.now(),
          url: baseUrl + '/#/carton/' + cardId
        };

        cardsToCreate.push(newCard);
        
        // Actualizar los Sets locales para el siguiente cartón del mismo lote
        existingFingerprints.add(fingerprint);
        existingVisibleNumbers.add(visibleNumber);
        localUsedFingerprints.add(fingerprint);
        
        created = true;
      }
      
      if (!created) throw new Error('Fallo al generar el cartón ' + (i + 1) + ' tras 100 intentos.');
    }

    console.log(`💾 [Optimización] Guardando ${cardsToCreate.length} cartones en lote único...`);
    await this.cardRepo.createCards(cardsToCreate);
    return cardsToCreate;
  }
}