// NOTA ARQUITECTONICA: 
// generateRequestId es temporal para Fase 3. 
// En fases posteriores, este ID debe ser generado y controlado por el Backend/Firebase 
// para garantizar unicidad global y seguridad.

export function generateRequestId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'APPY-';
  const array = new Uint8Array(6);
  globalThis.crypto.getRandomValues(array);
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(array[i] % chars.length);
  }
  return result;
}

export function normalizeWhatsApp(phone: string, countryCode?: string): string {
  let cleaned = phone.replace(/\D/g, '');
  
  // Si se proporciona un código de país, usarlo
  if (countryCode) {
    const code = countryCode.replace(/\D/g, '');
    // Si el número ya empieza con el código, no duplicar
    if (!cleaned.startsWith(code)) {
      cleaned = code + cleaned;
    }
    return cleaned;
  }
  
  // Compatibilidad hacia atrás: Si es un número colombiano de 10 dígitos que empieza en 3, agregar 57
  if (cleaned.length === 10 && cleaned.startsWith('3')) {
    cleaned = '57' + cleaned;
  }
  return cleaned;
}

export function isValidWhatsApp(phone: string, countryCode?: string): boolean {
  const normalized = normalizeWhatsApp(phone, countryCode);
  
  // Validación flexible para números internacionales
  // Debe tener entre 10 y 15 dígitos (estándar internacional E.164)
  if (normalized.length < 10 || normalized.length > 15) {
    return false;
  }
  
  // Debe ser solo dígitos
  if (!/^\d+$/.test(normalized)) {
    return false;
  }
  
  // Compatibilidad hacia atrás: Validación específica para Colombia
  if (countryCode === '57' || (!countryCode && normalized.startsWith('57'))) {
    return /^573\d{9}$/.test(normalized);
  }
  
  return true;
}

export function formatWhatsAppDisplay(phone: string, countryCode?: string): string {
  const normalized = normalizeWhatsApp(phone, countryCode);
  
  // Formateo específico para Colombia
  if (normalized.startsWith('57') && normalized.length === 12) {
    return '+57 ' + normalized.slice(2, 5) + ' ' + normalized.slice(5, 8) + ' ' + normalized.slice(8);
  }
  
  // Formateo genérico para otros países
  // Intenta agrupar en bloques de 3-4 dígitos después del código de país
  if (countryCode && normalized.startsWith(countryCode.replace(/\D/g, ''))) {
    const code = countryCode.replace(/\D/g, '');
    const number = normalized.slice(code.length);
    const groups = [];
    for (let i = 0; i < number.length; i += 3) {
      groups.push(number.slice(i, i + 3));
    }
    return `+${code} ${groups.join(' ')}`;
  }
  
  // Fallback: formateo básico
  return '+' + normalized;
}

export function buildWhatsAppRequestMessage(name: string, phone: string, quantity: number, requestId: string): string {
  return "Hola, quiero solicitar cartones de AppyBingo.\n\nNombre:\n" + name + "\n\nWhatsApp:\n" + phone + "\n\nCantidad de cartones:\n" + quantity + "\n\nID de solicitud:\n" + requestId + "\n\nQuedo atento a los metodos de pago y al proceso de aprobacion.";
}

export function buildWhatsAppDeepLink(message: string): string {
  const officialPhone = '573215179153';
  return "whatsapp://send?phone=" + officialPhone + "&text=" + encodeURIComponent(message);
}