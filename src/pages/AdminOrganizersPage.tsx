import { useEffect, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button } from '../components/ui/Button';
import { organizerRepository, gameRepository } from '../repositories';
import { db } from '../config/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { Trash2, Edit2, Check, X } from 'lucide-react';
import type { Organizer, OrganizerCategory } from '@bingo-types/index';

const CATEGORIES: OrganizerCategory[] = ['NEGOCIO', 'POLITICA', 'CASUAL', 'EMPRESAS', 'OTROS'];

export function AdminOrganizersPage() {
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [filter, setFilter] = useState<OrganizerCategory | 'TODOS'>('TODOS');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<OrganizerCategory>('CASUAL');
  const [saving, setSaving] = useState(false);

  const loadOrganizers = async () => {
    try {
      const all = await organizerRepository.getAll();
      setOrganizers(all);
    } catch (err) {
      console.error('Error cargando organizadores:', err);
    } finally {
      setLoading(false);
    }
  };

    useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOrganizers();
  }, []);

  const handleDeleteOrganizer = async (orgId: string, orgName: string) => {
    if (!confirm(`¿Estás seguro de eliminar a ${orgName}? Esto borrará sus juegos y base de datos.`)) return;
    
    try {
      setLoading(true);
      const games = await gameRepository.getGames();
      const orgGames = games.filter(g => g.organizerId === orgId);
      
      for (const game of orgGames) {
        await gameRepository.deleteGame(game.id);
      }

      await organizerRepository.deleteOrganizerData(orgId);
      alert(`✅ Organizador ${orgName} eliminado.`);
      await loadOrganizers();
      setLoading(false);
    } catch (err) {
      console.error(err);
      alert('Error al eliminar.');
      setLoading(false);
    }
  };

  const startEdit = (org: Organizer) => {
    setEditingId(org.id);
    setEditingCategory(org.categoria || 'CASUAL');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingCategory('CASUAL');
  };

  const saveCategory = async () => {
    if (!editingId) return;
    
    setSaving(true);
    try {
      const orgRef = doc(db, 'organizers', editingId);
      await updateDoc(orgRef, {
        categoria: editingCategory,
      });
      
      alert('✅ Categoría actualizada exitosamente');
      setEditingId(null);
      await loadOrganizers();
    } catch (err) {
      console.error('Error actualizando categoría:', err);
      alert('Error al actualizar la categoría: ' + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const filteredOrganizers = filter === 'TODOS' 
    ? organizers 
    : organizers.filter(o => o.categoria === filter);

  const formatDate = (timestamp: number) => {
    return new Intl.DateTimeFormat('es-CO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(timestamp));
  };

  const getCategoryBadgeStyle = (categoria?: OrganizerCategory) => {
    const styles: Record<OrganizerCategory, { bg: string; color: string }> = {
      NEGOCIO: { bg: 'rgba(59, 130, 246, 0.15)', color: '#3B82F6' },
      POLITICA: { bg: 'rgba(168, 85, 247, 0.15)', color: '#A855F7' },
      CASUAL: { bg: 'rgba(156, 163, 175, 0.15)', color: '#9CA3AF' },
      EMPRESAS: { bg: 'rgba(34, 197, 94, 0.15)', color: '#22C55E' },
      OTROS: { bg: 'rgba(251, 191, 36, 0.15)', color: '#FBBF24' },
    };
    return styles[categoria || 'OTROS'];
  };

  return (
    <AdminLayout currentPath="/admin/organizers">
      <div style={{ padding: '2rem' }}>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'white', marginBottom: '2rem' }}>
          Gestión de Organizadores
        </h1>
        
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
          {(['TODOS', ...CATEGORIES] as const).map(cat => (
            <Button 
              key={cat}
              variant={filter === cat ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setFilter(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>

        {loading ? (
          <p style={{ color: 'var(--color-text-secondary)' }}>Cargando organizadores...</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', color: 'white' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)', textAlign: 'left' }}>
                  <th style={{ padding: '1rem' }}>Nombre</th>
                  <th style={{ padding: '1rem' }}>WhatsApp (ID)</th>
                  <th style={{ padding: '1rem' }}>Categoría</th>
                  <th style={{ padding: '1rem' }}>Registrado</th>
                  <th style={{ padding: '1rem' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrganizers.map(org => {
                  const isEditing = editingId === org.id;
                  const badgeStyle = getCategoryBadgeStyle(org.categoria);
                  
                  return (
                    <tr key={org.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                      <td style={{ padding: '1rem' }}>{org.name}</td>
                      <td style={{ padding: '1rem', fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {org.whatsapp}
                      </td>
                      <td style={{ padding: '1rem' }}>
                        {isEditing ? (
                          <select
                            value={editingCategory}
                            onChange={(e) => setEditingCategory(e.target.value as OrganizerCategory)}
                            style={{
                              padding: '0.5rem',
                              background: 'var(--color-bg-elevated)',
                              color: 'white',
                              border: '1px solid var(--color-border)',
                              borderRadius: '4px',
                              fontSize: '0.875rem'
                            }}
                            disabled={saving}
                          >
                            {CATEGORIES.map(cat => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                        ) : (
                          <span style={{ 
                            padding: '0.25rem 0.75rem', 
                            borderRadius: '4px', 
                            background: badgeStyle.bg,
                            color: badgeStyle.color,
                            fontSize: '0.875rem',
                            fontWeight: 600
                          }}>
                            {org.categoria || 'SIN CATEGORÍA'}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '1rem', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        {org.createdAt ? formatDate(org.createdAt) : 'N/A'}
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          {isEditing ? (
                            <>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={saveCategory}
                                disabled={saving}
                                style={{ color: 'var(--color-success)' }}
                              >
                                {saving ? '⏳' : <Check size={16} />} Guardar
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={cancelEdit}
                                disabled={saving}
                                style={{ color: 'var(--color-text-secondary)' }}
                              >
                                <X size={16} /> Cancelar
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => startEdit(org)}
                                style={{ color: 'var(--color-primary)' }}
                              >
                                <Edit2 size={16} style={{ marginRight: '0.25rem' }} /> Editar
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => handleDeleteOrganizer(org.id, org.name)}
                                style={{ color: 'var(--color-error)' }}
                              >
                                <Trash2 size={16} style={{ marginRight: '0.25rem' }} /> Eliminar
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredOrganizers.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                      No se encontraron organizadores.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}