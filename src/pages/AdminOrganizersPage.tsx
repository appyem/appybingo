import { useEffect, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button } from '../components/ui/Button';
import { organizerRepository, gameRepository } from '../repositories';
import { Trash2 } from 'lucide-react';
import type { Organizer, OrganizerCategory } from '@bingo-types/index';

export function AdminOrganizersPage() {
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [filter, setFilter] = useState<OrganizerCategory | 'TODOS'>('TODOS');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Definimos la función DENTRO del efecto para evitar errores de hoisting y dependencias
    const fetchData = async () => {
      try {
        const all = await organizerRepository.getAll(); 
        setOrganizers(all);
      } catch (err) {
        console.error('Error cargando organizadores:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []); // Array vacío asegura que solo corra una vez al montar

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
      
      // Recargamos la lista manualmente
      const all = await organizerRepository.getAll();
      setOrganizers(all);
      setLoading(false);

    } catch (err) {
      console.error(err);
      alert('Error al eliminar.');
      setLoading(false);
    }
  };

  const filteredOrganizers = filter === 'TODOS' 
    ? organizers 
    : organizers.filter(o => o.categoria === filter);

  return (
    <AdminLayout currentPath="/admin/organizers">
      <div style={{ padding: '2rem' }}>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'white', marginBottom: '2rem' }}>Gestión de Organizadores</h1>
        
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
          {(['TODOS', 'NEGOCIO', 'POLITICA', 'CASUAL', 'EMPRESAS', 'OTROS'] as const).map(cat => (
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
                  <th style={{ padding: '1rem' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrganizers.map(org => (
                  <tr key={org.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <td style={{ padding: '1rem' }}>{org.name}</td>
                    <td style={{ padding: '1rem', fontFamily: 'monospace' }}>{org.whatsapp}</td>
                    <td style={{ padding: '1rem' }}>
                      <span style={{ 
                        padding: '0.25rem 0.5rem', 
                        borderRadius: '4px', 
                        background: 'var(--color-bg-elevated)',
                        fontSize: '0.875rem'
                      }}>
                        {org.categoria || 'SIN CATEGORÍA'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleDeleteOrganizer(org.id, org.name)}
                        style={{ color: 'var(--color-error)' }}
                      >
                        <Trash2 size={16} style={{ marginRight: '0.5rem' }} /> Eliminar
                      </Button>
                    </td>
                  </tr>
                ))}
                {filteredOrganizers.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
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