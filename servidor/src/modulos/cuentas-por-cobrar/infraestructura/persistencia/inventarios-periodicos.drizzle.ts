import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConteoDeCambioDeControl,
  InventariosPeriodicosDeLaEmpresa,
} from '../../aplicacion/puertos/puertos-para-apagar.js';
import { inventariosPeriodicos } from './funciones-de-empresa.tablas.js';

/** Los conteos valuados de lo que se vende sin kardex, en PostgreSQL (§24.8-D). Sin `delete`: se anulan con motivo. */
export class InventariosPeriodicosDrizzle implements InventariosPeriodicosDeLaEmpresa {
  async registrarCambioDeControl(conteo: ConteoDeCambioDeControl): Promise<void> {
    await transaccionEnCurso()
      .insert(inventariosPeriodicos)
      .values({
        empresaId: contextoEnCurso().empresaId,
        fecha: conteo.fecha,
        tipo: 'cambio_de_control',
        valor: deCentavos(conteo.valorCentavos),
        contadoPor: conteo.contadoPor,
        autorizadoPor: conteo.autorizadoPor,
        motivo: conteo.motivo,
      });
  }
}
