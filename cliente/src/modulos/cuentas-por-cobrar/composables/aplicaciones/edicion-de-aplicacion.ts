import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { SaldoDeDocumento, SolicitudDeAplicacion } from '../../servicios/tipos-de-aplicaciones';
import { tituloDeDocumento } from '../detalles-de-documento';

type Errores = Record<string, string>;

/** Lo que se rebaja de cada factura (por id de la factura); solo están las que se marcaron. */
export type MontosAplicados = Record<string, string>;

const centavosDe = (texto: string): number => aCentavos(texto) ?? 0;

/** Lo que va quedando al repartir la nota: lo que rebaja, lo que le sobra y cuántas facturas cubre. */
export interface ResumenDeAplicacion {
  libreCentavos: number;
  aplicadoCentavos: number;
  restanteCentavos: number;
  facturas: number;
  /** Se está rebajando más de lo que le queda libre a la nota. */
  sobrepasa: boolean;
}

/** Suma lo escrito contra el saldo libre de la nota; no decide nada, solo muestra cómo va el reparto. */
export function resumenDeAplicacion(
  nota: Pick<SaldoDeDocumento, 'saldo'> | null,
  montos: MontosAplicados,
): ResumenDeAplicacion {
  const libreCentavos = nota ? centavosDe(nota.saldo) : 0;
  const escritos = Object.values(montos)
    .map(centavosDe)
    .filter((centavos) => centavos > 0);
  const aplicadoCentavos = escritos.reduce((suma, centavos) => suma + centavos, 0);
  return {
    libreCentavos,
    aplicadoCentavos,
    restanteCentavos: libreCentavos - aplicadoCentavos,
    facturas: escritos.length,
    sobrepasa: aplicadoCentavos > libreCentavos,
  };
}

/** Las facturas con las que esta nota se puede cruzar y las que no (control con control, fiscal con fiscal). */
export function separarPorCompatibilidad(
  nota: Pick<SaldoDeDocumento, 'deControl'> | null,
  cargos: readonly SaldoDeDocumento[],
) {
  if (!nota) return { compatibles: [], incompatibles: [] as SaldoDeDocumento[] };
  const ordenados = [...cargos].sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision));
  return {
    compatibles: ordenados.filter(({ deControl }) => deControl === nota.deControl),
    incompatibles: ordenados.filter(({ deControl }) => deControl !== nota.deControl),
  };
}

/** El error del monto escrito para una factura, o `undefined` si está bien. */
function errorDelMonto(monto: string, factura: SaldoDeDocumento | undefined): string | undefined {
  const centavos = aCentavos(monto);
  if (centavos === null || centavos <= 0) return 'Escriba un monto mayor que cero, con hasta dos decimales.';
  if (factura && centavos > centavosDe(factura.saldo))
    return `Esta factura solo debe ${formatearMonto(factura.saldo)}.`;
  return undefined;
}

/** Los montos escritos que no sirven, por factura; lo vacío es «no rebajar». */
function erroresDeLosMontos(cargos: readonly SaldoDeDocumento[], montos: MontosAplicados): Errores {
  const errores: Errores = {};
  for (const [cargoId, monto] of Object.entries(montos)) {
    if (monto.trim() === '') continue;
    const error = errorDelMonto(
      monto,
      cargos.find(({ id }) => id === cargoId),
    );
    if (error) errores[`cargo-${cargoId}`] = error;
  }
  return errores;
}

/** Lo que no hace falta mandar al servidor para saber que está mal: montos con formato, sin pasar la factura ni la nota. */
export function erroresDeAplicacion(
  nota: Pick<SaldoDeDocumento, 'saldo'> | null,
  cargos: readonly SaldoDeDocumento[],
  montos: MontosAplicados,
): Errores {
  if (!nota) return { nota: 'Elija la nota que va a aplicar.' };
  const delMonto = erroresDeLosMontos(cargos, montos);
  if (Object.keys(delMonto).length > 0) return delMonto;
  const resumen = resumenDeAplicacion(nota, montos);
  if (resumen.facturas === 0) return { aplicaciones: 'Escriba cuánto de la nota rebaja a cada factura.' };
  if (!resumen.sobrepasa) return {};
  return { aplicaciones: `La nota solo tiene ${formatearMonto(nota.saldo)} libres: rebaje menos a las facturas.` };
}

/** El cuerpo de la petición: solo las facturas con un monto mayor que cero, la más vieja primero. */
export function solicitudDeAplicacion(
  cargos: readonly SaldoDeDocumento[],
  montos: MontosAplicados,
): SolicitudDeAplicacion {
  const aplicaciones = cargos
    .filter(({ id }) => centavosDe(montos[id] ?? '') > 0)
    .map(({ id }) => ({ cargoId: id, monto: centavosATexto(centavosDe(montos[id]!)) }));
  return { aplicaciones };
}

/**
 * Pasa los errores del servidor (`aplicaciones.N.monto`, `aplicaciones.N.cargoId`) a la factura que los causó, para
 * mostrarlos en su fila; lo demás se queda como estaba.
 */
export function erroresPorFactura(errores: Errores, solicitud: SolicitudDeAplicacion): Errores {
  const traducidos: Errores = {};
  for (const [campo, mensaje] of Object.entries(errores)) {
    const partes = /^aplicaciones\.(\d+)\.(?:monto|cargoId)$/.exec(campo);
    const cargoId = partes ? solicitud.aplicaciones[Number(partes[1])]?.cargoId : undefined;
    traducidos[cargoId ? `cargo-${cargoId}` : campo] = mensaje;
  }
  return traducidos;
}

/** Lo que va a pasar al aplicar, para leerlo antes de confirmar. */
export function resumenDeConfirmacion(
  nota: SaldoDeDocumento,
  resumen: ResumenDeAplicacion,
  clienteNombre: string,
): string {
  const facturas = resumen.facturas === 1 ? '1 factura' : `${resumen.facturas} facturas`;
  const sobra =
    resumen.restanteCentavos > 0
      ? ` A la nota le quedarán ${formatearMonto(centavosATexto(resumen.restanteCentavos))} libres.`
      : ' La nota quedará sin saldo.';
  return (
    `${tituloDeDocumento(nota)} de ${clienteNombre} rebajará ${formatearMonto(centavosATexto(resumen.aplicadoCentavos))} ` +
    `de ${facturas}.${sobra} Si se equivoca, puede quitar la aplicación con un motivo.`
  );
}

/** Una nota vigente a la que todavía le queda saldo libre: la única que tiene algo que aplicar. */
export function notaConSaldoLibre(documento: { clase: string; estado: string; saldo: string }): boolean {
  return documento.clase === 'abono' && documento.estado === 'vigente' && centavosDe(documento.saldo) > 0;
}

/** La dirección de la pantalla de aplicar, ya con el cliente y, si se sabe, la nota elegida. */
export function rutaParaAplicar(clienteId: string, notaId?: string) {
  return { name: 'cuentas-por-cobrar.notas.aplicar', query: { clienteId, ...(notaId ? { notaId } : {}) } };
}

/**
 * La nota que queda elegida cuando cambia la lista de notas con saldo: solo se elige sola si no había ninguna y queda
 * una; la que ya estaba elegida se conserva aunque se haya quedado sin saldo, para seguir viendo (y quitando) lo que
 * rebajó.
 */
export function notaTrasRecargar(actual: string | null, conSaldo: readonly SaldoDeDocumento[]): string | null {
  if (actual) return actual;
  return conSaldo.length === 1 ? conSaldo[0]!.id : null;
}
