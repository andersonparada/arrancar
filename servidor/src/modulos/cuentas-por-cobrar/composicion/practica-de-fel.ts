import { count } from 'drizzle-orm';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ventas } from '../infraestructura/persistencia/ventas.tablas.js';

/** Una empresa que ya vendió no puede volverse de práctica. Corre dentro de la transacción de quien pregunta. */
export function responderActividadDePractica(): void {
  mediador.responder('cuentas-por-cobrar', 'facturacion-fel.actividad_de_practica', async () => {
    const [fila] = await transaccionEnCurso().select({ total: count() }).from(ventas);
    return fila!.total > 0 ? 'ventas' : null;
  });
}
