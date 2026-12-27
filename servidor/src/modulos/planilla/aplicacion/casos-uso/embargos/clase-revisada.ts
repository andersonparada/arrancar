import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { DatosCambiadosAlAutorizar } from '../../../dominio/embargos/errores-de-liberacion.js';
import { comprometido } from '../../../dominio/embargos/exceso-del-total.js';
import type { LineaRetenida } from '../../../dominio/embargos/retencion.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { AutorizacionDeEmbargo, ColumnasDeLaOrden } from '../../puertos/puertos-de-embargos.js';
import { cambiosDeClase } from './cambios-de-clase.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { faltanteDeAlimentos } from './faltante-de-alimentos.js';
import { retencionesDeLaOrden } from './medir-lo-de-mas.js';
import type { Revision } from './revisar-liberacion.js';

/** Lo retenido por la orden y a dónde fue. */
async function cifrasDe(dependencias: DependenciasDeEmbargos, descuentoId: string) {
  const { persona } = await retencionesDeLaOrden(dependencias, descuentoId);
  const lineas = (persona?.lineas ?? []).filter((linea) => linea.descuentoId === descuentoId);
  const suma = (valor: (linea: LineaRetenida) => number) => lineas.reduce((total, linea) => total + valor(linea), 0);
  const retenido = suma(({ monto }) => monto);
  const entregado = suma(comprometido);
  const devuelto = suma((linea) => linea.devuelto);
  return {
    retenido: deCentavos(retenido),
    entregado: deCentavos(entregado),
    devuelto: deCentavos(devuelto),
    sinEntregar: deCentavos(Math.max(0, retenido - entregado - devuelto)),
  };
}

/** Lo que pide la orden y a quién se le entrega hoy. */
async function deLaOrden({ liberaciones }: DependenciasDeEmbargos, orden: DescuentoDto) {
  const { entregaOrdenada, receptorOrdenado, cuentaDeEntrega, fijadoPor } = await liberaciones.receptorDe(orden.id);
  const { forma, cuota, porcentaje, montoTotal, expediente, beneficiario } = orden;
  return {
    pide: { forma, cuota, porcentaje, montoTotal },
    expediente,
    oficioNumero: orden.orden?.oficioNumero ?? null,
    beneficiarioNombre: beneficiario?.nombre ?? null,
    beneficiarioId: beneficiario?.id ?? null,
    entregaOrdenada,
    receptorOrdenado,
    cuentaDeEntrega,
    fijadoPor,
  };
}

async function otrasOrdenesDe({ consultas }: DependenciasDeEmbargos, { id, trabajadorId }: DescuentoDto) {
  const todas = await consultas.listar({ trabajadorId });
  return todas
    .filter((orden) => esEmbargo(orden.clase) && orden.id !== id)
    .map((orden) => `${orden.id}:${orden.estado}`)
    .sort();
}

/** Al pasar a alimentos, lo que faltó retener; en el otro sentido, nada. */
async function faltanteDelCambio(dependencias: DependenciasDeEmbargos, descuentoId: string, nuevo: ColumnasDeLaOrden) {
  if (nuevo.clase !== 'embargo_alimentos') return null;
  return faltanteDeAlimentos(dependencias, descuentoId, {
    alimentosAtrasadosDesde: (nuevo.alimentos_atrasados_desde as string | null | undefined) ?? null,
    alcanzaIndemnizacion: nuevo.alcanza_indemnizacion === true,
  });
}

/**
 * Lo que ve quien va a autorizar un cambio de clase, con el resumen que devuelve al hacerlo: lo que cambia, lo retenido,
 * a quién se entrega, los cambios anteriores y, al pasar a alimentos, lo que faltó retener.
 */
export async function claseRevisada(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { descuentoId, cambio, resolucionId, documentoDeRespaldo }: AutorizacionDeEmbargo,
) {
  const orden = await dependencias.consultas.obtener(descuentoId);
  const visto = {
    deClase: String(cambio!.anterior.clase),
    aClase: String(cambio!.nuevo.clase),
    ...(await cifrasDe(dependencias, descuentoId)),
    ...(await deLaOrden(dependencias, orden)),
    cambiosAnteriores: await cambiosDeClase(dependencias, operador, descuentoId),
    faltante: await faltanteDelCambio(dependencias, descuentoId, cambio!.nuevo),
  };
  const otras = await otrasOrdenesDe(dependencias, orden);
  const resumen = JSON.stringify([visto, cambio, resolucionId, documentoDeRespaldo, otras]);
  const { beneficiarioId: _beneficiarioId, fijadoPor: _fijadoPor, ...visible } = visto;
  return { ...visible, huellaDeLoRevisado: createHash('sha256').update(resumen).digest('hex') };
}

export type ClaseRevisada = Awaited<ReturnType<typeof claseRevisada>>;

/** Al autorizar, lo que se vio sigue igual. @throws DatosCambiadosAlAutorizar */
export async function revisarCambioDeClase(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { autorizacion, huella }: Revision,
): Promise<void> {
  const { huellaDeLoRevisado } = await claseRevisada(dependencias, operador, autorizacion);
  if (huella !== huellaDeLoRevisado) throw new DatosCambiadosAlAutorizar();
}
