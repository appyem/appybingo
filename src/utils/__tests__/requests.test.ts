import { describe, it, expect } from 'vitest';
import { 
  generateRequestId, 
  normalizeWhatsApp, 
  isValidWhatsApp, 
  formatWhatsAppDisplay,
  buildWhatsAppRequestMessage,
  buildWhatsAppDeepLink
} from '../requests';

describe('Generacion de Request ID', () => {
  it('genera un ID con formato APPY-XXXXXX', () => {
    const id = generateRequestId();
    expect(id).toMatch(/^APPY-[A-Z0-9]{6}$/);
  });
  it('genera IDs unicos', () => {
    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      ids.add(generateRequestId());
    }
    expect(ids.size).toBe(100);
  });
});

describe('Normalizacion y validacion de WhatsApp (Retrocompatibilidad Colombia)', () => {
  it('normaliza numeros eliminando caracteres no numericos', () => {
    expect(normalizeWhatsApp('+57 321 517 9153')).toBe('573215179153');
    expect(normalizeWhatsApp('321-517-9153')).toBe('573215179153'); // Agrega 57 por retrocompatibilidad
  });

  it('valida numeros colombianos validos', () => {
    expect(isValidWhatsApp('3215179153')).toBe(true);
    expect(isValidWhatsApp('573215179153')).toBe(true);
    expect(isValidWhatsApp('+57 321 517 9153')).toBe(true);
  });

  it('rechaza numeros invalidos', () => {
    expect(isValidWhatsApp('300123456')).toBe(false);
    expect(isValidWhatsApp('571234567890')).toBe(false);
    expect(isValidWhatsApp('abc')).toBe(false);
  });

  it('formatea para visualizacion', () => {
    expect(formatWhatsAppDisplay('573215179153')).toBe('+57 321 517 9153');
    expect(formatWhatsAppDisplay('3215179153')).toBe('+57 321 517 9153'); // Retrocompat: sin 57, lo asume colombiano
  });
});

describe('Normalizacion y validacion de WhatsApp (Internacional)', () => {
  it('normaliza numeros con codigo de pais especifico', () => {
    expect(normalizeWhatsApp('5512345678', '52')).toBe('525512345678'); // México
    expect(normalizeWhatsApp('600123456', '34')).toBe('34600123456'); // España
    expect(normalizeWhatsApp('912345678', '51')).toBe('51912345678'); // Perú
  });

  it('no duplica el codigo de pais si ya esta presente', () => {
    expect(normalizeWhatsApp('525512345678', '52')).toBe('525512345678');
    expect(normalizeWhatsApp('34600123456', '34')).toBe('34600123456');
  });

  it('valida numeros internacionales con codigo de pais', () => {
    expect(isValidWhatsApp('5512345678', '52')).toBe(true); // México
    expect(isValidWhatsApp('600123456', '34')).toBe(true); // España
    expect(isValidWhatsApp('912345678', '51')).toBe(true); // Perú
  });

  it('rechaza numeros internacionales demasiado cortos o largos', () => {
    expect(isValidWhatsApp('123', '52')).toBe(false); // Muy corto
    expect(isValidWhatsApp('12345678901234567', '52')).toBe(false); // Muy largo
  });

  it('formatea numeros internacionales correctamente', () => {
    expect(formatWhatsAppDisplay('525512345678', '52')).toBe('+52 551 234 567 8');
    expect(formatWhatsAppDisplay('34600123456', '34')).toBe('+34 600 123 456');
  });
});

describe('Construccion de mensaje y Deep Link', () => {
  it('construye el mensaje correctamente', () => {
    const msg = buildWhatsAppRequestMessage('Cristian', '321 517 9153', 3, 'APPY-8F42K7');
    expect(msg).toContain('Cristian');
    expect(msg).toContain('321 517 9153');
    expect(msg).toContain('3');
    expect(msg).toContain('APPY-8F42K7');
    expect(msg).toContain('metodos de pago');
  });

  it('construye el deep link nativo de WhatsApp correctamente', () => {
    const link = buildWhatsAppDeepLink('Hola Mundo');
    expect(link).toBe('whatsapp://send?phone=573215179153&text=Hola%20Mundo');
    expect(link).not.toContain('wa.me');
    expect(link).not.toContain('api.whatsapp.com');
  });
});