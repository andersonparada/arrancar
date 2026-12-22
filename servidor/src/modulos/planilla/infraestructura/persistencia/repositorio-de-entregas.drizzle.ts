import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeEntregas, UbicacionDeEntrega } from '../../aplicacion/puertos/puertos-de-entregas.js';
import type { EntregaDeAnticipo } from '../../dominio/entregas/datos-de-entrega.js';
import { entregasDeAnticipos } from './entregas-de-anticipos.tablas.js';

/** La seguridad por empresa, localidad y grupo (RLS) limita lo que se ve. */
export class RepositorioDeEntregasDrizzle implements RepositorioDeEntregas {
  async agregar(entrega: EntregaDeAnticipo, ubicacion: UbicacionDeEntrega): Promise<void> {
    const { montoCentavos, asignadaPor, ...datos } = entrega;
    await transaccionEnCurso()
      .insert(entregasDeAnticipos)
      .values({ ...datos, ...ubicacion, monto: deCentavos(montoCentavos), creadoPor: asignadaPor });
  }
}
