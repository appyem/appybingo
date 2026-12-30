import { doc, getDoc, setDoc, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Organizer } from '@bingo-types/index';

// Interfaz para los datos de los jugadores del organizador
interface OrganizerPlayerData {
  organizerId: string;
  name: string;
  whatsapp: string;
  cedula?: string;
  firstSeenAt: number;
}

export class FirebaseOrganizerRepository {
  private colName = 'organizers';
  private playersColName = 'organizer_players'; // Colección para jugadores únicos por organizador

  async register(organizer: Organizer): Promise<void> {
    const ref = doc(db, this.colName, organizer.id);
    const snap = await getDoc(ref);
    
    if (!snap.exists()) {
      await setDoc(ref, {
        ...organizer,
        createdAt: Date.now()
      });
    } else {
      // Si ya existe, actualizamos solo la categoría si viene definida
      if (organizer.categoria) {
        await setDoc(ref, { categoria: organizer.categoria }, { merge: true });
      }
    }
  }

  async findById(id: string): Promise<Organizer | null> {
    const ref = doc(db, this.colName, id);
    const snap = await getDoc(ref);
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Organizer) : null;
  }

  // NUEVO: Obtener todos los organizadores
  async getAll(): Promise<Organizer[]> {
    const snapshot = await getDocs(collection(db, this.colName));
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Organizer));
  }

  // Verifica si un jugador ya existe en la base de datos de ESTE organizador
  async hasPlayer(organizerId: string, playerWhatsapp: string): Promise<boolean> {
    const q = query(
      collection(db, this.playersColName), 
      where('organizerId', '==', organizerId), 
      where('whatsapp', '==', playerWhatsapp)
    );
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  }

  // Registra un jugador único para este organizador
  async addPlayer(organizerId: string, playerData: { name: string, whatsapp: string, cedula?: string }): Promise<void> {
    const docId = `${organizerId}_${playerData.whatsapp}`;
    const ref = doc(db, this.playersColName, docId);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      await setDoc(ref, {
        organizerId,
        ...playerData,
        firstSeenAt: Date.now()
      });
    }
  }

  // Obtiene todos los jugadores únicos de un organizador (para el Excel)
  async getPlayers(organizerId: string): Promise<OrganizerPlayerData[]> {
    const q = query(collection(db, this.playersColName), where('organizerId', '==', organizerId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => d.data() as OrganizerPlayerData);
  }

  // NUEVO: Eliminar datos de un organizador (Jugadores y su perfil)
  async deleteOrganizerData(organizerId: string): Promise<void> {
    // 1. Borrar jugadores asociados
    const playersQuery = query(collection(db, this.playersColName), where('organizerId', '==', organizerId));
    const playersSnapshot = await getDocs(playersQuery);
    
    const batchPromises = playersSnapshot.docs.map(docSnap => deleteDoc(docSnap.ref));
    await Promise.all(batchPromises);

    // 2. Borrar el perfil del organizador
    const orgRef = doc(db, this.colName, organizerId);
    await deleteDoc(orgRef);
  }
}

export const organizerRepository = new FirebaseOrganizerRepository();