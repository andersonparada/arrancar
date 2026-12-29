import { createHash } from 'node:crypto';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import { causasPorArticuloEnOrden } from '../ventas/hashes-de-venta.js';
import type { RepartoDelDinero } from './reparto-del-dinero.js';

const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex');

const limpio = (texto: string | null | undefined) => texto?.trim() || null;

const bancoCanonico = ({ chequeraId, cuentaBancariaId, noNegociable }: SolicitudDeDevolucionDeVenta) => [
  chequeraId ?? null,
  cuentaBancariaId ?? null,
  noNegociable ?? true,
];

/** La nota que se autoriza es la que se registra. */
const notaCanonica = ({ nota }: SolicitudDeDevolucionDeVenta) =>
  nota ? [nota.tipoDte, nota.serie.trim(), nota.numero.trim(), nota.autorizacion.toUpperCase()] : null;

/** Quien autoriza firma también cómo se declara lo perdido; sin pérdida no cambia la huella. */
const perdidaCanonica = ({ perdida }: SolicitudDeDevolucionDeVenta) =>
  perdida
    ? [
        [
          perdida.causa ?? null,
          causasPorArticuloEnOrden(perdida.causasPorArticulo),
          limpio(perdida.soporteNumero),
          perdida.soporteArchivoId ?? null,
        ],
      ]
    : [];

/** Lo que se devuelve, sin importar el orden: la nota certificada se termina con esto mismo. */
export const lineasDevueltas = ({ lineas }: Pick<SolicitudDeDevolucionDeVenta, 'lineas'>): string =>
  JSON.stringify(lineas.map(({ lineaId, cantidad }) => [lineaId, Number(cantidad)]).sort());

/** El orden en que se eligen las líneas y los lotes no cambia lo pedido. */
const lineasCanonicas = ({ lineas }: SolicitudDeDevolucionDeVenta) =>
  lineas
    .map(({ lineaId, cantidad, lotes = [], destinoDeReceta }) => [
      lineaId,
      cantidad.trim(),
      lotes.map((l) => `${l.movimientoDeSalidaId}:${l.cantidad.trim()}`).sort(),
      ...(destinoDeReceta ? [destinoDeReceta] : []),
    ])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));

/** A nombre de quién queda el saldo de una venta sin cliente; sin él no cambia la huella. */
const saldoCanonico = ({ clienteDelSaldoId }: SolicitudDeDevolucionDeVenta) =>
  clienteDelSaldoId ? [clienteDelSaldoId] : [];

/** Lo pedido en forma canónica: la misma clave con otro contenido es un error. Las autorizaciones no entran. */
export function hashDelContenidoDeLaDevolucion(solicitud: SolicitudDeDevolucionDeVenta): string {
  const { ventaId, motivo, destino, medioId, referencia, recibidoPor, chequeConfirmado } = solicitud;
  return sha256(
    JSON.stringify([
      ventaId,
      lineasCanonicas(solicitud),
      motivo.trim(),
      destino ?? null,
      medioId ?? null,
      limpio(referencia),
      limpio(recibidoPor),
      chequeConfirmado ?? false,
      notaCanonica(solicitud),
      bancoCanonico(solicitud),
      ...perdidaCanonica(solicitud),
      ...saldoCanonico(solicitud),
    ]),
  );
}

export interface LoQueSeAutoriza {
  totalCentavos: number;
  reparto: Pick<RepartoDelDinero, 'aLaDeudaCentavos' | 'entregadoCentavos' | 'aFavorCentavos'>;
  medioId: string | null;
}

/**
 * La huella que liga la autorización a lo que se devuelve: cambia una línea, el monto, el medio, quién recibe
 * o cuánto baja la deuda y cuánto queda a favor, y ya no sirve.
 */
export function huellaDeLaDevolucion(solicitud: SolicitudDeDevolucionDeVenta, loAutorizado: LoQueSeAutoriza): string {
  const { totalCentavos, reparto, medioId } = loAutorizado;
  return sha256(
    JSON.stringify([
      'devolver_venta',
      solicitud.ventaId,
      lineasCanonicas(solicitud),
      totalCentavos,
      [reparto.aLaDeudaCentavos, reparto.entregadoCentavos, reparto.aFavorCentavos],
      medioId,
      limpio(solicitud.recibidoPor),
      limpio(solicitud.referencia),
      // Quien autoriza firma también que el cheque del cliente se dio por cobrado.
      solicitud.chequeConfirmado ?? false,
      notaCanonica(solicitud),
      bancoCanonico(solicitud),
      ...perdidaCanonica(solicitud),
      ...saldoCanonico(solicitud),
    ]),
  );
}
