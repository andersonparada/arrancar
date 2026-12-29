import { deCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { tipoDeNotaDe } from '../../../../dominio/camino-de-devolucion.js';
import type { DevolverConCertificadorDto } from '../../../dto/devolucion-de-venta.dto.js';
import type { DatosDeLaDevolucion, TramiteFel } from '../../../puertos/puertos-de-tramites-fel.js';
import { tienePermiso } from '../../../tiene-permiso.js';
import { notaYaAnotada } from './piezas-de-la-preparacion.js';
import { caminoDeLaVenta, type VentaPorEncaminar } from './camino.js';
import { PERMISO_DE_DINERO_FUERA_DE_PLAZO, type DependenciasDeDevolverConCertificador } from './dependencias.js';

/** Lo que falta de una devolución con su nota ya certificada. */
async function porCompletarDe(
  dependencias: DependenciasDeDevolverConCertificador,
  tramite: TramiteFel<DatosDeLaDevolucion> | null,
) {
  if (tramite?.estado !== 'por_completar') return null;
  const { aplicadoCentavos } = await notaYaAnotada(dependencias, tramite);
  const { porQueFalta, datos } = tramite;
  return { porQueFalta, lineas: datos.solicitud.lineas, yaBajoLaDeuda: deCentavos(aplicadoCentavos) };
}

/** Lo que la pantalla de devolución necesita saber de una venta que facturó el certificador. */
export async function devolverConCertificadorDe(
  dependencias: DependenciasDeDevolverConCertificador,
  datos: VentaPorEncaminar & { asignaciones: AsignacionesDelUsuario },
): Promise<DevolverConCertificadorDto> {
  const { venta, asignaciones } = datos;
  const { tramites, certificaciones } = dependencias;
  const vivo = await tramites.vivoDeLaVenta<DatosDeLaDevolucion>(venta.id);
  const tramite = vivo?.clase === 'devolver' ? vivo : null;
  const factura = (await certificaciones.buscar(venta.certificacionId!))!;
  return {
    camino: tramite ? 'nota_del_certificador' : await caminoDeLaVenta(dependencias, datos),
    tipoDeNota: tipoDeNotaDe(factura.tipoDte),
    puedeEntregarDinero: tienePermiso(asignaciones, PERMISO_DE_DINERO_FUERA_DE_PLAZO),
    sinCliente: venta.clienteId === null,
    porCompletar: await porCompletarDe(dependencias, tramite),
    esperando: tramite?.estado === 'en_tramite',
  };
}
