import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { InteresesCorridosDto } from '../aplicacion/casos-uso/intereses/calculo-de-intereses.js';
import { dinero, entero, fecha, texto } from './columnas-de-cartera.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

const COLUMNAS: Columna[] = [
  texto('clienteNombre', 'Cliente'),
  texto('documento', 'Documento'),
  fecha('vencimiento', 'Vence'),
  dinero('capitalPendiente', 'Capital pendiente'),
  dinero('tasaAnual', 'Tasa anual %'),
  entero('dias', 'Días'),
  dinero('interes', 'Interés corrido'),
  dinero('documentado', 'Documentado'),
  dinero('condonado', 'Condonado'),
  dinero('pendiente', 'Sin documentar'),
  dinero('iva', 'IVA incluido'),
];

export const hojaDeInteresesCorridos = ({ hasta, cargos }: InteresesCorridosDto): HojaDeReporte => ({
  columnas: COLUMNAS,
  filas: cargos,
  notas: [
    `Intereses por mora corridos y sin documentar al ${hasta}. Son un cálculo estimado: el sistema no hace partidas.`,
  ],
});
