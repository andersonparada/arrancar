import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { ConceptosDeMovimientos } from '../aplicacion/conceptos-de-movimientos.js';
import { CuotasDelCargo } from '../aplicacion/cuotas-del-cargo.js';
import { DesgloseDeMovimientos } from '../aplicacion/desglose-de-movimientos.js';
import { RevisorDeCambios } from '../aplicacion/revisor-de-cambios.js';
import { AvisosDeMovimientosEnMediador } from '../infraestructura/avisos-de-movimientos-en-mediador.js';
import { ModulosDeOrigenEnModulosActivos } from '../infraestructura/modulos-de-origen-en-modulos-activos.js';
import { RepositorioDeCuotasDrizzle } from '../infraestructura/persistencia/repositorio-de-cuotas.drizzle.js';
import { RepositorioDeDesgloseDrizzle } from '../infraestructura/persistencia/repositorio-de-desglose.drizzle.js';

/**
 * Lo que comparten los casos de uso que tocan movimientos de otro módulo o notas marcadas (CP4): saber si Cuentas
 * por pagar está activo, avisarle antes de un cambio guardar el reparto por concepto y las cuotas de un cargo de tarjeta.
 */
export function piezasDeOrigen(conceptos: ConceptosDeMovimientos) {
  const modulosDeOrigen = new ModulosDeOrigenEnModulosActivos(new ModulosActivosDeLaCuentaEnRegistro());
  return {
    modulosDeOrigen,
    revisor: new RevisorDeCambios({ avisos: new AvisosDeMovimientosEnMediador(), modulosDeOrigen }),
    desglose: new DesgloseDeMovimientos({ conceptos, repositorio: new RepositorioDeDesgloseDrizzle() }),
    cuotas: new CuotasDelCargo(new RepositorioDeCuotasDrizzle()),
  };
}
