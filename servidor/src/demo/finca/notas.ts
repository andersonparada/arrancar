/** Lo que la finca paga sin factura: jornales de temporada, cuotas, prestaciones y el 5 %. Salen como notas de débito. */
import { q } from '../comunes.js';
import type { Finca } from './finca.js';

export interface Egreso {
  fecha: string;
  monto: number;
  concepto: keyof Finca['egreso'];
  referencia: string;
}

export async function pagarConNota(finca: Finca, { fecha, monto, concepto, referencia }: Egreso): Promise<void> {
  await finca.actores.oficina.post('/api/bancos/notas', {
    cuentaBancariaId: finca.cuentaBancariaId,
    tipo: 'debito',
    fecha,
    monto: q(monto),
    referencia,
    beneficiario: null,
    observaciones: null,
    conceptoId: finca.egreso[concepto],
  });
}
