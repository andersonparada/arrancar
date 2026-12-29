import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldosParaMedir } from '../../aplicacion/puertos/saldos-para-medir.js';
import { aDiezmilesimas } from '../../dominio/decimales.js';
import { saldosDeArticulos } from './saldos-de-articulos.tablas.js';

export class SaldosParaMedirDrizzle implements SaldosParaMedir {
  async de(articuloId: string): Promise<{ costoUnitario: string; hayExistencia: boolean }> {
    const [fila] = await transaccionEnCurso()
      .select({ costoPromedio: saldosDeArticulos.costoPromedio, cantidad: saldosDeArticulos.cantidad })
      .from(saldosDeArticulos)
      .where(eq(saldosDeArticulos.articuloId, articuloId));
    return {
      costoUnitario: fila?.costoPromedio ?? '0.000000',
      hayExistencia: aDiezmilesimas(fila?.cantidad ?? '0') > 0n,
    };
  }
}
