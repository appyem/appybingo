import { collection, doc, getDoc, getDocs, addDoc, updateDoc, query, where, orderBy, writeBatch, startAfter, limit, QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { CardRequest, RequestId, RequestStatus } from '@bingo-types/index';
import type { RequestRepository } from './RequestRepository';

export class FirebaseRequestRepository implements RequestRepository {
  private col = collection(db, 'requests');

  async getRequests(): Promise<CardRequest[]> {
    const q = query(this.col, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as CardRequest));
  }

  async getRequestById(id: RequestId): Promise<CardRequest | null> {
    const ref = doc(db, 'requests', id);
    const snap = await getDoc(ref);
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as CardRequest) : null;
  }

  async getRegisteredNameByWhatsApp(whatsapp: string): Promise<string | null> {
    if (!whatsapp) return null;
    try {
      const q = query(this.col, where('whatsapp', '==', whatsapp));
      const snapshot = await getDocs(q);
      
      if (!snapshot.empty) {
        let oldestName: string | null = null;
        let oldestTime = Infinity;
        
        snapshot.docs.forEach(d => {
          const reqData = d.data() as Record<string, unknown>;
          const createdAt = (reqData.createdAt as number) || 0;
          if (createdAt < oldestTime && reqData.playerName) {
            oldestTime = createdAt;
            oldestName = reqData.playerName as string;
          }
        });
        
        return oldestName;
      }
    } catch (err) {
      console.warn('⚠️ Error buscando nombre por WhatsApp:', err);
    }
    return null;
  }

  async createRequest(data: Omit<CardRequest, 'id' | 'createdAt'>): Promise<CardRequest> {
    let finalPlayerName = data.playerName;

    // REGLA DEL "PRIMERO EN LLEGAR": Si el WhatsApp ya existe, usar el nombre original registrado
    if (data.whatsapp) {
      try {
        const q = query(this.col, where('whatsapp', '==', data.whatsapp));
        const snapshot = await getDocs(q);
        
        if (!snapshot.empty) {
          let oldestName = data.playerName;
          let oldestTime = Infinity;
          
          snapshot.docs.forEach(d => {
            const reqData = d.data() as Record<string, unknown>;
            const createdAt = (reqData.createdAt as number) || 0;
            if (createdAt < oldestTime && reqData.playerName) {
              oldestTime = createdAt;
              oldestName = reqData.playerName as string;
            }
          });
          
          finalPlayerName = oldestName;
          console.log(`ℹ️ WhatsApp existente. Usando nombre original: ${finalPlayerName}`);
        }
      } catch (err: unknown) {
        const error = err as { message?: string };
        if (error.message === 'DUPLICATE_WHATSAPP') {
          throw err;
        }
        console.warn('⚠️ Error verificando nombre existente en Firestore:', err);
      }
    }

    // Verificar duplicados activos para este juego
    if (data.whatsapp && data.gameId) {
      try {
        const q = query(this.col, where('whatsapp', '==', data.whatsapp));
        const snapshot = await getDocs(q);
        
        const isDuplicate = snapshot.docs.some(d => {
          const reqData = d.data() as Record<string, unknown>;
          return reqData.gameId === data.gameId && 
                 (reqData.status === 'PENDIENTE' || reqData.status === 'EN_REVISION' || reqData.status === 'APROBADA');
        });
        
        if (isDuplicate) {
          throw new Error('DUPLICATE_WHATSAPP');
        }
      } catch (err: unknown) {
        const error = err as { message?: string };
        if (error.message === 'DUPLICATE_WHATSAPP') {
          throw err;
        }
        console.warn('⚠️ Error verificando duplicados en Firestore:', err);
      }
    }

    const now = Date.now();
    const newDoc = await addDoc(this.col, {
      ...data,
      playerName: finalPlayerName,
      status: data.status || 'PENDIENTE',
      createdAt: now
    });
    return { id: newDoc.id, ...data, playerName: finalPlayerName, status: data.status || 'PENDIENTE', createdAt: now };
  }

  async updateRequestStatus(id: RequestId, status: RequestStatus, reason?: string, gameId?: string): Promise<void> {
    const ref = doc(db, 'requests', id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = { status };
    if (reason) updateData.rejectionReason = reason;
    if (gameId) updateData.gameId = gameId;
    if (status === 'APROBADA') updateData.approvedAt = Date.now();
    if (status === 'RECHAZADA') updateData.rejectedAt = Date.now();
    
    await updateDoc(ref, updateData);
  }

  async deleteRequestsByGameId(gameId: string): Promise<void> {
    let lastDoc: QueryDocumentSnapshot | null = null;
    let totalDeleted = 0;

    while (true) {
      let q = query(this.col, where('gameId', '==', gameId), limit(500));
      if (lastDoc) {
        q = query(this.col, where('gameId', '==', gameId), startAfter(lastDoc), limit(500));
      }
      
      const snapshot = await getDocs(q);
      if (snapshot.empty) break;
      
      const batch = writeBatch(db);
      snapshot.docs.forEach((docSnapshot) => {
        batch.delete(docSnapshot.ref);
      });
      
      await batch.commit();
      totalDeleted += snapshot.size;
      
      if (snapshot.size < 500) break;
      lastDoc = snapshot.docs[snapshot.docs.length - 1];
    }
    
    if (totalDeleted > 0) {
      console.log(`✅ ${totalDeleted} solicitudes eliminadas del juego ${gameId}`);
    }
  }
}

export const requestRepository = new FirebaseRequestRepository();
