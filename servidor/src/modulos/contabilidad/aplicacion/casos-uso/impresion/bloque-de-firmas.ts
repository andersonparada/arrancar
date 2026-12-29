import type { BloqueImpreso } from '../../../dominio/impresion/documento-impreso.js';
import type { FirmantesDto } from '../../dto/estados.dto.js';
import { columna, fila } from './formato-de-impresion.js';

/** Los espacios de firma del representante legal y del contador (C. Com. art. 374), al final del libro. */
export function bloqueDeFirmas(firmantes: FirmantesDto): BloqueImpreso {
  const contador = firmantes.contador
    ? `${firmantes.contador}${firmantes.registroDelContador ? ` — Registro ${firmantes.registroDelContador}` : ''}`
    : '';
  const linea = '______________________________';
  return {
    titulo: 'Firmas',
    indivisible: true,
    columnas: [columna('Representante legal', 50), columna('Contador', 50)],
    filas: [fila(['', '']), fila(['', '']), fila([linea, linea]), fila([firmantes.representante ?? '', contador])],
  };
}
