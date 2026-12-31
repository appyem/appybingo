// src/services/ExcelService.ts
import * as XLSX from 'xlsx';

// Interfaz estricta para los datos que irán al Excel
interface PlayerExportData {
  'Nombre Completo': string;
  'WhatsApp': string;
  'Cédula': string;
  'Puesto de Votación': string;
  'Mesa': string;
  'Municipio': string;
  'Departamento': string;
  'Enlace Maps': string;
}

export function generatePlayerExcel(players: PlayerExportData[]): Blob {
  // 1. Creamos la hoja de cálculo directamente desde los datos tipados
  const ws = XLSX.utils.json_to_sheet(players);
  
  // Ajustamos el ancho de las columnas para mejor legibilidad
  const colWidths = [
    { wch: 25 }, // Nombre
    { wch: 15 }, // WhatsApp
    { wch: 15 }, // Cédula
    { wch: 30 }, // Puesto
    { wch: 10 }, // Mesa
    { wch: 20 }, // Municipio
    { wch: 20 }, // Departamento
    { wch: 40 }  // Maps
  ];
  ws['!cols'] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Jugadores");

  // 2. Generamos el archivo como un Blob
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}