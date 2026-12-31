// src/services/PlacApiService.ts

const API_URL = 'https://placapi.com/api/puesto-votacion';
const API_KEY = import.meta.env.VITE_PLACAPI_KEY;

export interface PlacApiResponse {
  documento: string;
  puesto: string;
  mesa: string;
  direccion: string;
  municipio: string;
  departamento: string;
  mapsUrl?: string;
}

export async function consultarPuestoVotacion(cedula: string): Promise<PlacApiResponse | null> {
  if (!API_KEY) {
    console.error('Falta la API Key de PlacAPI en el archivo .env');
    return null;
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'x-api-key': API_KEY,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        docType: "CC",
        docNumber: cedula
      })
    });

    if (!response.ok) {
      // Si es 404 o 400, no cobró. Si es 500/503, podemos reintentar después.
      console.warn('Respuesta PlacAPI:', response.status);
      return null;
    }

    const result = await response.json();
    
    if (result.status === 'info' && result.data) {
      return {
        documento: result.data.documento,
        puesto: result.data.puesto,
        mesa: result.data.mesa,
        direccion: result.data.direccion,
        municipio: result.data.municipio,
        departamento: result.data.departamento,
        mapsUrl: result.data.ubicacion?.mapsUrl
      };
    }
    return null;

  } catch (error) {
    console.error('Error conectando con PlacAPI:', error);
    return null;
  }
}