/** Las líneas de dinero de cada mes y lo que ya se debe o le deben, con el detalle solo para quien puede verlo. */
import type { PagoPendiente, SentidoDelDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DatosDelDinero } from './entrada.js';
import type { PrevistoRepartido } from './previsto-en-dinero.js';
import type { GrupoDeDineroDto } from './salida.js';

export interface Linea {
  mes: string;
  origen: string;
  concepto: string | null;
  sentido: SentidoDelDinero;
  centavos: number;
}

interface Origen {
  titulo: string;
  visible: boolean;
  pagos: readonly PagoPendiente[];
}

export const ORIGEN_DE_LO_PREVISTO = 'Lo previsto';

/** Cada módulo, y las retenciones que la empresa debe enterar. */
function origenes({ aportes, retencionesPorEnterar, permisos }: DatosDelDinero): Origen[] {
  const deModulos = aportes.map((a) => ({
    titulo: a.titulo,
    visible: permisos.has(a.permisoDeDetalle),
    pagos: a.pagos ?? [],
  }));
  const retenciones = {
    titulo: 'Retenciones por enterar',
    visible: permisos.has('libro-de-compras.documentos.ver'),
    pagos: retencionesPorEnterar,
  };
  return [...deModulos, retenciones];
}

/** A lo que se cobra de una venta se le restan las retenciones que aún no se descontaron. */
function retencionesPorDocumento({ aportes }: DatosDelDinero): Map<string, number> {
  const porDocumento = new Map<string, number>();
  for (const retencion of aportes.flatMap((a) => a.retencionesQueNosHacen ?? [])) {
    if (!retencion.pendienteDeCobro || !retencion.documentoDeVentaId) continue;
    const id = retencion.documentoDeVentaId;
    porDocumento.set(id, (porDocumento.get(id) ?? 0) + retencion.centavos);
  }
  return porDocumento;
}

function neto(pago: PagoPendiente, retenciones: ReadonlyMap<string, number>): number {
  const retenido = retenciones.get(pago.documentoDeVentaId ?? '') ?? 0;
  return retenido === 0 ? pago.centavos : Math.max(0, pago.centavos - retenido);
}

export interface Conocido {
  lineas: Linea[];
  /** Lo que le deben y ya venció: aparte y sin sumar. */
  vencido: GrupoDeDineroDto[];
}

/** Junta por nombre y deja el detalle solo si se puede ver. */
export function grupo(titulo: string, visible: boolean, montos: ReadonlyArray<[string, number]>): GrupoDeDineroDto {
  const porNombre = new Map<string, number>();
  for (const [nombre, centavos] of montos) porNombre.set(nombre, (porNombre.get(nombre) ?? 0) + centavos);
  const total = [...porNombre.values()].reduce((suma, centavos) => suma + centavos, 0);
  const detalle = [...porNombre].map(([nombre, centavos]) => ({ nombre, monto: deCentavos(centavos) }));
  return { titulo, total: deCentavos(total), detalle: visible ? detalle : null };
}

/** Lo que ya se debe va en el mes en que vence (lo vencido, en el actual); lo vencido por cobrar, aparte. */
export function loConocido(datos: DatosDelDinero): Conocido {
  const mesActual = `${datos.hoy.slice(0, 7)}-01`;
  const retenciones = retencionesPorDocumento(datos);
  const resultado: Conocido = { lineas: [], vencido: [] };
  for (const { titulo, visible, pagos } of origenes(datos)) {
    const vencido: Array<[string, number]> = [];
    for (const pago of pagos) {
      const centavos = neto(pago, retenciones);
      if (pago.sentido === 'entra' && pago.fecha < datos.hoy) {
        vencido.push([pago.concepto, centavos]);
        continue;
      }
      const mes = `${pago.fecha.slice(0, 7)}-01`;
      resultado.lineas.push({
        mes: mes > mesActual ? mes : mesActual,
        origen: titulo,
        concepto: visible ? pago.concepto : null,
        sentido: pago.sentido,
        centavos,
      });
    }
    if (vencido.length > 0) resultado.vencido.push(grupo(titulo, visible, vencido));
  }
  return resultado;
}

export const lineasDeLoPrevisto = (reparto: PrevistoRepartido): Linea[] =>
  reparto.pagos.map(({ mesDePago, rubro, sentido, base, ivaCentavos }) => ({
    mes: mesDePago,
    origen: ORIGEN_DE_LO_PREVISTO,
    concepto: rubro.nombre,
    sentido,
    centavos: base + ivaCentavos,
  }));
