import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { lineasDevolviblesPorResolucion } from '../../../dominio/embargos/devolucion-por-resolucion.js';
import { deUnSoloBeneficiario, totalDevolvible } from '../../../dominio/embargos/lineas-por-devolver.js';
import { retencionesDeLaOrden } from './medir-lo-de-mas.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DevolucionAutorizada } from '../../../dominio/embargos/devolucion.js';
import { ordenaCesar, ordenaDevolver, superadaParaDevolver, yaLevanta } from '../../../dominio/embargos/resolucion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { SolicitudPendiente } from '../../dto/solicitud-pendiente.dto.js';
import type { ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { formaDeTerminar, type FormaDeTerminar } from './forma-de-terminar.js';
import { sigueTrabajando } from '../descuentos/sigue-trabajando.js';

/** Una resolución con lo que hoy permite hacer con la orden, para que la pantalla no lo deduzca. */
export interface ResolucionDeLaOrden extends ResolucionRegistrada {
  sirveParaTerminar: boolean;
  /** Ordena cesar, pero desde una fecha que todavía no llega. */
  rigeDesdeLaFecha: string | null;
  sirveParaDevolver: boolean;
}

export interface ResumenDeResoluciones {
  resoluciones: ResolucionDeLaOrden[];
  /** Cómo terminar hoy la orden que un levantamiento de su ficha deja sin efecto; nulo si no lo hay o ya se pidió. */
  terminacion: FormaDeTerminar | null;
  /** Lo pedido sobre la orden que espera a otra persona. */
  pendientes: SolicitudPendiente[];
  /** Parte de lo retenido no se puede devolver porque otra orden, o una de no pagar, lo alcanza. */
  retenidoPorOtraOrden: boolean;
  /** Lo más que hoy se puede pedir devolver al trabajador; cero mientras haya una devolución por autorizar. */
  porSolicitar: string;
  /** Lo más que quien pregunta puede reintegrar de una vez con una devolución que autorizó otra persona. */
  porReintegrar: string;
  /** Hay una devolución sin usar que solo la puede registrar otra persona, porque la autorizó quien pregunta. */
  autorizadoPorUsted: boolean;
  /** La persona de la orden sigue trabajando hoy: si no, no le queda planilla donde devolverle. */
  trabajaAqui: boolean;
}

type Datos = { descuentoId: string; vista: VistaDeDescuentos };

function puedeDevolver(
  resolucion: ResolucionRegistrada,
  { descuentoId, todas }: { descuentoId: string; todas: readonly ResolucionRegistrada[] },
): boolean {
  if (resolucion.anulada || !ordenaDevolver(resolucion)) return false;
  return !superadaParaDevolver(todas, { resolucionId: resolucion.id, descuentoId });
}

function conLoQuePermite(
  resolucion: ResolucionRegistrada,
  { hoy, descuentoId, todas }: { hoy: string; descuentoId: string; todas: readonly ResolucionRegistrada[] },
): ResolucionDeLaOrden {
  const desde = resolucion.dejaDeRetenerDesde;
  const cesa = !resolucion.anulada && ordenaCesar(resolucion);
  const rigeDespues = cesa && desde !== null && desde > hoy;
  return {
    ...resolucion,
    // Nombrar no es levantar: solo termina la registrada en la ficha de esta orden.
    sirveParaTerminar: cesa && !rigeDespues && resolucion.descuentoId === descuentoId,
    rigeDesdeLaFecha: rigeDespues ? desde : null,
    sirveParaDevolver: puedeDevolver(resolucion, { descuentoId, todas }),
  };
}

interface Medidas {
  /** Las autorizadas, con lo que de cada una hoy puede salir. */
  autorizadas: readonly (DevolucionAutorizada & { sale: number })[];
  devolvible: number;
  usuarioId: string;
  /** Con una devolución ya pedida no se puede pedir otra. */
  yaPedida: boolean;
}

function cifras({ autorizadas, devolvible, usuarioId, yaPedida }: Medidas) {
  const libres = autorizadas.filter((autorizada) => autorizada.disponibleCentavos > 0);
  const ajenas = libres.filter((autorizada) => autorizada.resueltaPor !== usuarioId);
  const mayor = Math.max(0, ...ajenas.map((autorizada) => Math.min(autorizada.disponibleCentavos, autorizada.sale)));
  return {
    porSolicitar: deCentavos(yaPedida ? 0 : devolvible),
    porReintegrar: deCentavos(mayor),
    autorizadoPorUsted: ajenas.length === 0 && libres.length > 0,
  };
}

/** Lo que una resolución todavía puede mandar devolver: lo que ya se pidió o autorizó no cuenta. */
async function devolviblePorResolucion(dependencias: DependenciasDeEmbargos, descuentoId: string): Promise<number> {
  const { persona, beneficiarioDe } = await retencionesDeLaOrden(dependencias, descuentoId);
  const posibles = persona ? lineasDevolviblesPorResolucion(persona, descuentoId) : [];
  return totalDevolvible(deUnSoloBeneficiario(posibles, beneficiarioDe));
}

async function autorizadasDe({ devoluciones }: DependenciasDeEmbargos, descuentoId: string) {
  const autorizadas = await devoluciones.autorizadas(descuentoId);
  const resultado = [];
  for (const autorizada of autorizadas) {
    resultado.push({ ...autorizada, sale: await devoluciones.devolvibleDe(autorizada.id) });
  }
  return resultado;
}

async function trabajaAqui(dependencias: DependenciasDeEmbargos, operador: Operador, descuentoId: string) {
  const { trabajadorId } = await dependencias.consultas.obtener(descuentoId);
  return sigueTrabajando(dependencias, operador, trabajadorId);
}

export class ListarResoluciones {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Las resoluciones que nombran la orden y lo que hoy se puede devolver de ella.
   * @throws EmbargosSinPermiso, MontosSinPermiso o RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, { descuentoId, vista }: Datos): Promise<ResumenDeResoluciones> {
    exigirPermisosDeEmbargos(vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.resumir(operador, descuentoId));
  }

  private async resumir(operador: Operador, descuentoId: string): Promise<ResumenDeResoluciones> {
    const { descuentos, resoluciones, devoluciones, consultas, reloj } = this.dependencias;
    await ubicacionDeLaOrden(descuentos, descuentoId);
    const hoy = await reloj.hoy(operador);
    const todas = await resoluciones.deLaOrden(descuentoId);
    const conPermiso = todas.map((resolucion) => conLoQuePermite(resolucion, { hoy, descuentoId, todas }));
    const pendientes = (await consultas.solicitudesPendientes([descuentoId])).get(descuentoId) ?? [];
    const medidas = {
      autorizadas: await autorizadasDe(this.dependencias, descuentoId),
      devolvible: await devolviblePorResolucion(this.dependencias, descuentoId),
      usuarioId: operador.usuarioId,
      yaPedida: pendientes.some(({ tipo }) => tipo === 'devolver'),
    };
    // Nombrar no es levantar: solo cuenta el levantamiento registrado en la ficha de esta orden.
    const levantada = todas.some((r) => !r.anulada && r.descuentoId === descuentoId && yaLevanta(r, hoy));
    return {
      resoluciones: conPermiso,
      terminacion: levantada ? await formaDeTerminar(this.dependencias, descuentoId) : null,
      pendientes,
      retenidoPorOtraOrden: await devoluciones.retenidoPorOtraOrden(descuentoId),
      ...cifras(medidas),
      trabajaAqui: await trabajaAqui(this.dependencias, operador, descuentoId),
    };
  }
}
