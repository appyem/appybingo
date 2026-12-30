import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Player, PlayerId } from '@bingo-types/index';
import type { PlayerRepository } from './PlayerRepository';

export class FirebasePlayerRepository implements PlayerRepository {
  private colName = 'players';

  // El ID del jugador ES su n�mero de tel�fono normalizado
  async save(player: Player): Promise<void> {
    const ref = doc(db, this.colName, player.id);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      // PRIMERA VEZ: Guardamos nombre y c�dula
      await setDoc(ref, {
        ...player,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    } else {
      // YA EXISTE: Solo actualizamos updatedAt, NUNCA cambiamos nombre ni c�dula
      await setDoc(ref, { updatedAt: Date.now() }, { merge: true });
    }
  }

  async findById(id: PlayerId): Promise<Player | null> {
    const ref = doc(db, this.colName, id);
    const snap = await getDoc(ref);
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Player) : null;
  }

  async findByGame(): Promise<Player[]> {
    return []; 
  }
}

export const playerRepository = new FirebasePlayerRepository();
