import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NoHayRechazoQueDescartar } from '../../../dominio/errores-de-facturas.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import type { SolicitudesDeNotas } from '../../apoyo/devoluciones-de-venta/certificada/dependencias.js';
import type { FacturasDeLasNotas } from '../../apoyo/notas-de-venta/dependencias.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type {
  FacturasDeVentas,
  NotasDeDevoluciones,
  VentasConCertificadorLeidas,
} from '../../puertos/puertos-de-factura-electronica.js';
import type { NotasDeVenta } from '../../puertos/puertos-de-notas-de-venta.js';
import type { AnulacionesDelCertificador, TramitesFel } from '../../puertos/puertos-de-tramites-fel.js';

export interface DependenciasDeDescartes {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  modulos: { exigirActivos(operador: Operador): Promise<void> };
  ventas: VentasConCertificadorLeidas;
  notas: Pick<NotasDeVenta, 'porId'>;
  facturasDeLasNotas: Pick<FacturasDeLasNotas, 'deLaNota' | 'cerrar'>;
  tramites: Pick<TramitesFel, 'ultimoDeLaVenta'>;
  notasDeDevolucion: Pick<SolicitudesDeNotas, 'cerrar'> & Pick<NotasDeDevoluciones, 'deLaNota'>;
  facturas: Pick<FacturasDeVentas, 'solicitudDeAnulacion'>;
  anulaciones: Pick<AnulacionesDelCertificador, 'atenderRechazadas'>;
}

/** Soporte no descarta: es el rastro de quien responde por la venta. */
export async function exigirAntesDeDescartar(operador: Operador): Promise<void> {
  exigirQuienVende(operador);
}

/** @throws RecursoNoEncontrado si la venta no existe o no se ve. */
export async function exigirVentaALaVista(
  { modulos, ventas }: DependenciasDeDescartes,
  operador: Operador,
  ventaId: string,
): Promise<void> {
  await modulos.exigirActivos(operador);
  if (!(await ventas.leer(ventaId))) throw new RecursoNoEncontrado('La venta');
}

/** @throws NoHayRechazoQueDescartar si no está rechazada o ya se atendió: nunca una incierta o en revisión. */
export function exigirRechazoSinAtender(solicitud: { estado: string; atendida: boolean } | null): void {
  if (solicitud?.estado !== 'rechazada' || solicitud.atendida) throw new NoHayRechazoQueDescartar();
}
