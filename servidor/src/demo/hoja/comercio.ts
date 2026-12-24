/** La hoja del comercio: qué hacer en cada minuto y lo que hay que copiar, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import { planDelComercio } from '../comercio/plan.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { aManoDelComercio } from './comercio-a-mano.js';
import { cifrasDelGuion } from './comercio-cifras.js';
import { minutosDelComercio } from './comercio-minutos.js';
import { usuariosDe, type SeccionDeLaHoja } from './seccion.js';

export async function seccionDelComercio(
  dueno: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
): Promise<SeccionDeLaHoja> {
  const plan = planDelComercio(calendario);
  const cifras = await cifrasDelGuion(dueno, plan);
  const cuenta = CUENTAS_DE_DEMO.find(({ propietario }) => propietario.usuario === DUENO_DEL_COMERCIO)!;
  return {
    titulo: 'Comercio (17 minutos)',
    usuarios: usuariosDe(cuenta),
    minutos: minutosDelComercio(cifras, plan),
    aMano: aManoDelComercio(cifras, plan),
  };
}
