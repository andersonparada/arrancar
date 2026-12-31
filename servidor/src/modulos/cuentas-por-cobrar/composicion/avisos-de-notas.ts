import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import { RECURSO_DE_LA_NOTA } from '../aplicacion/apoyo/devoluciones-de-venta/certificada/dependencias.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import { confirmacionDeNotas } from './devoluciones-de-venta.js';
import { confirmacionDeNotasDeVenta } from './notas-de-venta.js';
import { avisosDeNotasRechazadas } from './notas-rechazadas.js';

/** La SAT rechazó lo certificado: la factura de una venta queda marcada (FEL-C13); la nota, además, anotada. */
function atenderAceptacion({ rechazo }: ReturnType<typeof avisosDeNotasRechazadas>): void {
  const certificaciones = new CertificacionesDeVentasDrizzle();
  mediador.escuchar('cuentas-por-cobrar', 'facturacion-fel.aceptacion_resuelta', (aviso, operador) =>
    aviso.recurso === RECURSO_DE_LA_SOLICITUD && aviso.aceptacion === 'rechazada'
      ? certificaciones.rechazarPorLaSat(aviso.solicitudId)
      : rechazo.ejecutar(operador, aviso),
  );
}

/**
 * Atiende lo que se dice de las notas. @returns lo que recibe la respuesta del certificador a una: la que reemplaza a una
 * que la SAT rechazó, o la primera de quien la pidió.
 */
export function atenderLasNotas(): (operador: Operador, aviso: SolicitudResuelta) => Promise<void> {
  const rechazadas = avisosDeNotasRechazadas();
  atenderAceptacion(rechazadas);
  const devolucion = confirmacionDeNotas();
  const notaDeVenta = confirmacionDeNotasDeVenta();
  return async (operador, aviso) => {
    if (await rechazadas.reemplazo.ejecutar(operador, aviso)) return;
    await (aviso.recurso === RECURSO_DE_LA_NOTA ? devolucion : notaDeVenta).ejecutar(operador, aviso);
  };
}
