import { useEffect, useState, useCallback, useRef } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button } from '../components/ui/Button';
import { gameRepository, cardRepository, requestRepository } from '../repositories';
import { Trash2 } from 'lucide-react';
import type { Game, GameState, Card } from '@bingo-types/index';

export function AdminGamesPage() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newGameName, setNewGameName] = useState('');
  const [pricePerCard, setPricePerCard] = useState('');
  const [prizeValue, setPrizeValue] = useState('');
  const [prizeType, setPrizeType] = useState<'CASH' | 'PRODUCT'>('CASH');
  const [prizeName, setPrizeName] = useState('');
  const [prizeDescription, setPrizeDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [scheduledDate, setScheduledDate] = useState('');
  const [sponsorName, setSponsorName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false); 
  const [creating, setCreating] = useState(false);
  const [drawing, setDrawing] = useState<string | null>(null);
  const [deletingGame, setDeletingGame] = useState<string | null>(null);
  const [autoDrawGameId, setAutoDrawGameId] = useState<string | null>(null);
  const autoDrawIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isDrawingRef = useRef(false);

  const loadGames = useCallback(async (silent = false) => {
    try {
      if (!silent) {
        setLoading(true);
      }
      setError(null);
      const data = await gameRepository.getGames();
      setGames(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Desconocido';
      console.error('Error cargando juegos:', err);
      setError('No se pudieron cargar los juegos. Detalle: ' + message);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    
    // 1. Carga inicial con indicador de carga
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGames(false);

    // 2. Polling silencioso: Actualiza la lista cada 15 segundos SIN pantalla de carga
    const intervalId = setInterval(() => {
      if (isMounted) {
        loadGames(true);
      }
    }, 15000);

    // 3. Limpieza segura al desmontar el componente
    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [loadGames]);
  // Efecto para el sorteo automático cada 12 segundos
  useEffect(() => {
    if (autoDrawGameId) {
      autoDrawIntervalRef.current = setInterval(async () => {
        if (isDrawingRef.current) return; // Evitar solapamiento de sorteos
        
        const currentGameId = autoDrawGameId;
        isDrawingRef.current = true;
        setDrawing(currentGameId);

        try {
          const allCards = await cardRepository.getCards();
          const hasWinner = allCards.some((c: Card) => c.gameId === currentGameId && c.status === 'WINNER');
          
          if (hasWinner) {
            setAutoDrawGameId(null);
            alert('⚠️ ¡ATENCIÓN! Ya existe un ganador en esta partida. Modo automático desactivado.');
          } else {
            await gameRepository.drawNextNumber(currentGameId);
            await loadGames();
          }
        } catch (err: unknown) {
          console.error('Error en sorteo automático:', err);
        } finally {
          isDrawingRef.current = false;
          setDrawing(null);
        }
      }, 12000);
    } else {
      if (autoDrawIntervalRef.current) {
        clearInterval(autoDrawIntervalRef.current);
        autoDrawIntervalRef.current = null;
      }
    }

    return () => {
      if (autoDrawIntervalRef.current) {
        clearInterval(autoDrawIntervalRef.current);
        autoDrawIntervalRef.current = null;
      }
      isDrawingRef.current = false;
      setDrawing(null);
    };
  }, [autoDrawGameId, loadGames]);


    const handleCreateGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGameName.trim() || !pricePerCard) {
      alert('Por favor completa el nombre y el valor por cartón.');
      return;
    }
    if (prizeType === 'CASH' && !prizeValue) {
      alert('Por favor ingresa el valor del premio en efectivo.');
      return;
    }
    if (prizeType === 'PRODUCT' && !prizeName.trim()) {
      alert('Por favor ingresa el nombre del producto premio.');
      return;
    }
    
    setCreating(true);
    try {
      let finalImageUrl = '';
      
      if (prizeType === 'PRODUCT' && selectedFile) {
        finalImageUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(selectedFile);
        });
      }

      // Construcción 100% tipada sin 'any' y sin 'undefined' en campos requeridos
            const gameData: Omit<Game, 'id' | 'createdAt' | 'updatedAt'> = {
        name: newGameName.trim(),
        variant: 'BINGO_75',
        state: 'DRAFT',
        createdBy: 'admin',
        pricePerCard: Number(pricePerCard),
        prizeType,
        isPrivate, 
        ...(prizeType === 'CASH' ? { prizeValue: Number(prizeValue) } : {}),
        ...(prizeType === 'PRODUCT' ? { 
          prizeName: prizeName.trim(),
          ...(prizeDescription.trim() ? { prizeDescription: prizeDescription.trim() } : {}),
          ...(finalImageUrl ? { prizeImageUrl: finalImageUrl } : {})
        } : {}),
        ...(scheduledDate ? { scheduledAt: new Date(scheduledDate).getTime() } : {}),
        sponsorName: sponsorName.trim() || 'AppyBingo'
      };

      await gameRepository.createGame(gameData);
      
      setNewGameName('');
      setPricePerCard('');
      setPrizeValue('');
      setPrizeType('CASH');
      setPrizeName('');
      setPrizeDescription('');
      setSelectedFile(null);
      setScheduledDate('');
      setSponsorName('');
      setIsPrivate(false); // <-- RESETEAR CHECKBOX
      await loadGames();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Desconocido';
      alert('Error al crear el juego: ' + message);
    } finally {
      setCreating(false);
    }
  };

  const handleStateChange = async (game: Game, newState: GameState) => {
    if (newState === game.state) return;
    if (!confirm(`¿Cambiar estado del juego "${game.name}" de ${game.state} a ${newState}?`)) return;
    
    try {
      await gameRepository.updateGameState(game.id, newState);
      
           // ARCHIVADO DE DATOS: Al finalizar, aprobamos las pendientes para que persistan en el reporte
      if (newState === 'FINISHED') {
        try {
          const allRequests = await requestRepository.getRequests();
          const pendingRequests = allRequests.filter(r => r.gameId === game.id && r.status === 'PENDIENTE');
          
          for (const req of pendingRequests) {
            await requestRepository.updateRequestStatus(req.id, 'APROBADA');
          }
          console.log(`✅ [Archivo] Solicitudes pendientes del juego "${game.name}" procesadas para reporte.`);
        } catch (archiveErr) {
          console.warn('⚠️ No se pudieron procesar las solicitudes:', archiveErr);
        }
      }
      
      await loadGames();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Desconocido';
      alert('Error al actualizar el estado: ' + message);
    }
  };

  const handleDrawNumber = async (gameId: string) => {
    const allCards = await cardRepository.getCards();
    const hasWinner = allCards.some(c => c.gameId === gameId && c.status === 'WINNER');
    
    if (hasWinner) {
      alert('⚠️ ¡ATENCIÓN! Ya existe un ganador en esta partida. No se pueden sacar más balotas.');
      return;
    }

    setDrawing(gameId);
    try {
      const nextNumber = await gameRepository.drawNextNumber(gameId);
      if (nextNumber) {
        alert(`¡Número sorteado: ${nextNumber}!`);
      }
      await loadGames();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Desconocido';
      alert('Error al sortear: ' + message);
    } finally {
      setDrawing(null);
    }
  };

  const handleShareGame = (gameId: string, gameName: string) => {
    const shareUrl = `${window.location.origin}/#/solicitar/${gameId}`;
    const message = `¡Juega AppyBingo: ${gameName}!\nSolicita tu cartón ahora. ¡Mucha suerte! 🍀\n${shareUrl}`;
    const encodedMessage = encodeURIComponent(message);
    window.location.href = `https://api.whatsapp.com/send?text=${encodedMessage}`;
  };

  const handleDeleteGame = async (gameId: string, gameName: string) => {
    if (!confirm(`¿Estás seguro de eliminar el juego "${gameName}"? Esta acción no se puede deshacer y los cartones asociados quedarán huérfanos.`)) return;
    
    setDeletingGame(gameId);
    try {
      await gameRepository.deleteGame(gameId);
      await loadGames();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Desconocido';
      alert('Error al eliminar el juego: ' + message);
    } finally {
      setDeletingGame(null);
    }
  };

    const handleCopyOrganizerLink = (gameId: string) => {
    const url = `${window.location.origin}/#/organizador/${gameId}`;
    navigator.clipboard.writeText(url).then(() => {
      alert('Enlace del organizador copiado al portapapeles:\n' + url);
    });
  };

  const getAvailableStates = (currentState: GameState): GameState[] => {
    const transitions: Record<GameState, GameState[]> = {
      'DRAFT': ['OPEN', 'CANCELLED'],
      'OPEN': ['READY', 'CANCELLED'],
      'READY': ['RUNNING', 'OPEN', 'CANCELLED'],
      'RUNNING': ['PAUSED', 'FINISHED', 'CANCELLED'],
      'PAUSED': ['RUNNING', 'FINISHED', 'CANCELLED'],
      'FINISHED': [],
      'CANCELLED': []
    };
    return transitions[currentState] || [];
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('es-CO', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  const getStateColor = (state: string) => {
    switch (state) {
      case 'DRAFT': return 'var(--color-text-muted)';
      case 'OPEN': return 'var(--color-success)';
      case 'READY': return 'var(--color-info)';
      case 'RUNNING': return 'var(--color-primary)';
      case 'PAUSED': return 'var(--color-warning)';
      case 'FINISHED': return 'var(--color-text-secondary)';
      case 'CANCELLED': return 'var(--color-error)';
      default: return 'var(--color-text-muted)';
    }
  };

  return (
    <>
      <style>{`
        @media (max-width: 768px) {
          .admin-table-container {
            overflow-x: hidden !important;
            overflow-y: auto !important;
            max-height: 65vh;
            -webkit-overflow-scrolling: touch;
            width: 100% !important;
          }
          .admin-table {
            display: block !important;
            width: 100% !important;
            min-width: 0 !important;
          }
          .admin-table tbody {
            display: block;
            width: 100%;
          }
          .admin-table tr {
            display: block;
            width: 100%;
            margin-bottom: 0.75rem;
            background: var(--color-bg-elevated);
            border-radius: var(--radius-md);
            padding: 0.75rem;
            border: 1px solid var(--color-border);
            box-sizing: border-box;
          }
          .admin-table td {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.5rem 0;
            border-bottom: 1px solid var(--color-border);
            font-size: 0.875rem;
            width: 100%;
            box-sizing: border-box;
          }
          .admin-table td:last-child {
            border-bottom: none;
            justify-content: flex-end;
            margin-top: 0.25rem;
          }
          .admin-table td::before {
            content: attr(data-label);
            font-weight: 600;
            color: var(--color-text-muted);
            flex-shrink: 0;
            margin-right: 1rem;
            text-align: left;
          }
          .admin-table thead {
            display: none;
          }
        }
      `}</style>

      <AdminLayout currentPath="/admin/games">
        <div style={{ padding: '2rem' }}>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'white', marginBottom: '2rem' }}>Gestión de Juegos</h1>
          
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={async () => {
              if (window.confirm('⚠️ ¿ESTÁS SEGURO? Esto eliminará TODOS los cartones de la base de datos. Esta acción no se puede deshacer. Úsalo solo para limpiar pruebas.')) {
                if (window.confirm('Última confirmación: ¿Realmente deseas borrar TODOS los cartones?')) {
                  try {
                    await cardRepository.deleteAllCards();
                    alert('✅ Base de datos de cartones limpiada exitosamente. El error de falsos ganadores debería desaparecer.');
                  } catch (err) {
                    alert('Error al limpiar: ' + err);
                  }
                }
              }
            }}
            style={{ 
              marginBottom: '2rem', 
              color: 'var(--color-error)', 
              border: '1px solid var(--color-error)',
              width: '100%',
              maxWidth: '400px',
              fontWeight: 700
            }}
          >
            🗑️ Limpiar TODOS los Cartones (Solo para pruebas)
          </Button>
          
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Cargando juegos...</div>
          ) : error ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-error)', background: 'rgba(239,68,68,0.1)', borderRadius: 'var(--radius-lg)' }}>
              {error}
            </div>
          ) : (
            <>
              <form onSubmit={handleCreateGame} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '1rem', marginBottom: '2rem', alignItems: 'end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Nombre del juego</label>
                  <input type="text" placeholder="Ej: Bingo Nocturno #1" value={newGameName} onChange={(e) => setNewGameName(e.target.value)} required style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Valor por cartón ($)</label>
                  <input type="number" placeholder="5000 (0 para juego gratuito)" value={pricePerCard} onChange={(e) => setPricePerCard(e.target.value)} required min="0" step="100" style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Tipo de Premio</label>
                  <select value={prizeType} onChange={(e) => setPrizeType(e.target.value as 'CASH' | 'PRODUCT')} style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }}>
                    <option value="CASH">Efectivo 💰</option>
                    <option value="PRODUCT">Producto 🎁</option>
                  </select>
                </div>
                {prizeType === 'CASH' ? (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Valor del Premio ($)</label>
                    <input type="number" placeholder="500000" value={prizeValue} onChange={(e) => setPrizeValue(e.target.value)} required min="1" style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }} />
                  </div>
                ) : (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Nombre del Producto</label>
                      <input type="text" placeholder="Ej: Televisor 55 pulgadas" value={prizeName} onChange={(e) => setPrizeName(e.target.value)} required style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Descripción del Producto</label>
                      <input type="text" placeholder="Ej: Smart TV 4K con garantía de 1 año" value={prizeDescription} onChange={(e) => setPrizeDescription(e.target.value)} style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Imagen del Producto (Archivo Local)</label>
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} 
                        style={{ width: '100%', padding: '0.5rem', background: 'var(--color-bg-elevated)', border: '1px dashed var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem', cursor: 'pointer' }} 
                      />
                      {selectedFile && (
                        <div style={{ marginTop: '0.75rem', textAlign: 'center', padding: '0.5rem', background: 'rgba(255,255,255,0.05)', borderRadius: 'var(--radius-md)' }}>
                          <img src={URL.createObjectURL(selectedFile)} alt="Vista previa" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: 'var(--radius-md)', objectFit: 'cover' }} />
                          <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.5rem', wordBreak: 'break-all' }}>{selectedFile.name}</p>
                        </div>
                      )}
                    </div>
                  </>
                )}
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Fecha y Hora Programada</label>
                  <input type="datetime-local" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }} />
                </div>
                                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Patrocinador de la Partida (Opcional)</label>
                  <input 
                    type="text" 
                    placeholder="Ej: Supermercados Éxito (Si se deja vacío, dirá AppyBingo)" 
                    value={sponsorName} 
                    onChange={(e) => setSponsorName(e.target.value)} 
                    style={{ width: '100%', padding: '0.75rem 1rem', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', color: 'white', fontSize: '0.875rem' }} 
                  />
                </div>
                <div style={{ gridColumn: 'span 4', display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', background: 'rgba(252, 191, 73, 0.05)', borderRadius: 'var(--radius-lg)', border: '1px solid rgba(252, 191, 73, 0.2)' }}>
                  <input 
                    type="checkbox" 
                    id="isPrivate"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    style={{ width: '20px', height: '20px', accentColor: '#FCBF49', cursor: 'pointer' }}
                  />
                  <label htmlFor="isPrivate" style={{ color: 'rgba(255,255,255,0.9)', fontSize: '0.9rem', cursor: 'pointer', userSelect: 'none', fontWeight: 600 }}>
                    🔒 Juego Privado (Solo accesible por enlace directo)
                  </label>
                </div>
                <Button variant="primary" size="md" type="submit" disabled={creating || !newGameName.trim() || !pricePerCard || (prizeType === 'CASH' && !prizeValue) || (prizeType === 'PRODUCT' && !prizeName.trim())}>
                  {creating ? 'Creando...' : 'Crear Juego'}
                </Button>
              </form>

              <div className="admin-table-container" style={{ overflowX: 'auto', background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-xl)' }}>
                <table className="admin-table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: '900px' }}>
                  <thead>
                    <tr style={{ background: 'var(--color-bg-elevated)' }}>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Nombre</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Variante</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Estado Actual</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Cambiar a</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Sorteo</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Compartir</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Acciones</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Programado</th>
                      <th style={{ padding: '1rem', textAlign: 'left', color: 'var(--color-text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Creado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {games.map(g => {
                      const availableStates = getAvailableStates(g.state);
                      return (
                        <tr key={g.id} style={{ borderTop: '1px solid var(--color-border)' }}>
                          <td data-label="Nombre" style={{ padding: '1rem', color: 'white', fontWeight: 600 }}>{g.name}</td>
                          <td data-label="Variante" style={{ padding: '1rem', color: 'var(--color-text-secondary)' }}>{g.variant}</td>
                          <td style={{ padding: '1rem' }}>
                            <span style={{
                              padding: '0.25rem 0.5rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600,
                              background: `${getStateColor(g.state)}20`,
                              color: getStateColor(g.state),
                              border: `1px solid ${getStateColor(g.state)}`
                            }}>
                              {g.state}
                            </span>
                          </td>
                          <td style={{ padding: '1rem' }}>
                            {availableStates.length === 0 ? (
                              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>Estado final</span>
                            ) : (
                              <select
                                onChange={(e) => handleStateChange(g, e.target.value as GameState)}
                                value=""
                                style={{
                                  padding: '0.5rem',
                                  background: 'var(--color-bg-elevated)',
                                  border: '1px solid var(--color-border)',
                                  borderRadius: 'var(--radius-md)',
                                  color: 'white',
                                  fontSize: '0.875rem',
                                  cursor: 'pointer'
                                }}
                              >
                                <option value="">Seleccionar estado...</option>
                                {availableStates.map(state => (
                                  <option key={state} value={state}>{state}</option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            {g.state === 'RUNNING' ? (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                                {g.currentBall ? (
                                  <span style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--color-primary)' }}>
                                    {g.currentBall}
                                  </span>
                                ) : (
                                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Sin bolas</span>
                                )}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '100%' }}>
                                  <Button 
                                    variant="primary" 
                                    size="sm" 
                                    onClick={() => handleDrawNumber(g.id)}
                                    disabled={drawing === g.id || autoDrawGameId === g.id || (g.drawnNumbers?.length || 0) >= 75}
                                    style={{ width: '100%' }}
                                  >
                                    {drawing === g.id ? 'Sorteando...' : (g.drawnNumbers?.length || 0) >= 75 ? 'Finalizado' : 'Sacar Bola'}
                                  </Button>
                                  <Button 
                                    variant={autoDrawGameId === g.id ? "ghost" : "secondary"} 
                                    size="sm" 
                                    onClick={() => {
                                      if (autoDrawGameId === g.id) {
                                        setAutoDrawGameId(null);
                                      } else {
                                        setAutoDrawGameId(g.id);
                                      }
                                    }}
                                    disabled={(g.drawnNumbers?.length || 0) >= 75}
                                    style={{ 
                                      width: '100%', 
                                      fontSize: '0.75rem',
                                      color: autoDrawGameId === g.id ? 'var(--color-warning)' : 'var(--color-text-secondary)',
                                      borderColor: autoDrawGameId === g.id ? 'var(--color-warning)' : 'var(--color-border)'
                                    }}
                                  >
                                    {autoDrawGameId === g.id ? '⏸️ Pausar Auto' : '🤖 Activar Auto (12s)'}
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                                Inicia el juego (RUNNING)
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'center' }}>
                              <button
                                onClick={() => handleShareGame(g.id, g.name)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--color-primary)',
                                  cursor: 'pointer',
                                  padding: '0.5rem',
                                  borderRadius: 'var(--radius-md)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.75rem',
                                  fontWeight: 600
                                }}
                                title="Compartir enlace de solicitud para jugadores"
                              >
                                🔗 Jugador
                              </button>
                              <button
                                onClick={() => handleCopyOrganizerLink(g.id)}
                                style={{
                                  background: 'rgba(255,255,255,0.05)',
                                  border: '1px solid var(--color-border)',
                                  color: 'var(--color-text-secondary)',
                                  cursor: 'pointer',
                                  padding: '0.5rem',
                                  borderRadius: 'var(--radius-md)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = 'white'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
                                title="Copiar enlace para que el organizador apruebe cartones"
                              >
                                👤 Organizador
                              </button>
                            </div>
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            <button
                              onClick={() => handleDeleteGame(g.id, g.name)}
                              disabled={deletingGame === g.id}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--color-error)',
                                cursor: 'pointer',
                                padding: '0.5rem',
                                borderRadius: 'var(--radius-md)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto',
                                opacity: deletingGame === g.id ? 0.5 : 1
                              }}
                              title="Eliminar juego"
                            >
                              <Trash2 size={18} />
                            </button>
                          </td>
                          <td data-label="Programado" style={{ padding: '1rem', color: g.scheduledAt ? 'var(--color-warning)' : 'var(--color-text-muted)', fontSize: '0.875rem', fontWeight: g.scheduledAt ? 600 : 400 }}>
                            {g.scheduledAt ? new Date(g.scheduledAt).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Sin programar'}
                          </td>
                          <td data-label="Creado" style={{ padding: '1rem', color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{formatDate(g.createdAt)}</td>
                        </tr>
                      );
                    })}
                    {games.length === 0 && (
                      <tr>
                        <td colSpan={9} style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                          No hay juegos creados aún.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </AdminLayout>
    </>
  );
}