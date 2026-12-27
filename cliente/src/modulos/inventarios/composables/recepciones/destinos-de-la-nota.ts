import { apiNotas, type RenglonDeSaldo } from '../../servicios/notas.api';
import { apiRecepciones, type LineaPorRecibir } from '../../servicios/recepciones.api';
import type { OpcionesDeLaLinea } from '../../servicios/restos.api';
import { entradasDeLaFactura, type EntradaDevolvible } from './edicion-de-nota';
import type { DestinosDeRebaja } from './edicion-de-rebaja';

/** Los renglones del saldo inicial como entradas devolvibles: lo que se puede devolver es lo que queda. */
export const entradasDeSaldos = (saldos: RenglonDeSaldo[]): EntradaDevolvible[] =>
  saldos.map(({ quedan, bodegaId: _bodegaId, costo: _costo, ...renglon }) => ({
    ...renglon,
    cantidad: quedan,
    deSaldoInicial: true,
  }));

const saldosDe = async (nota: LineaPorRecibir, opciones: OpcionesDeLaLinea): Promise<RenglonDeSaldo[]> =>
  opciones.facturaEnSaldos ? apiNotas.saldosIniciales(nota.lineaId) : [];

/** Lo que se puede devolver por una nota: lo recibido de su factura y lo que hay en el saldo inicial. */
export async function entradasPorDevolver(
  nota: LineaPorRecibir,
  opciones: OpcionesDeLaLinea,
): Promise<EntradaDevolvible[]> {
  const facturaId = nota.documentoAfectadoId;
  const [recepciones, saldos] = await Promise.all([
    opciones.conEntradas && facturaId ? apiRecepciones.recepcionesDeLaFactura(facturaId) : [],
    saldosDe(nota, opciones),
  ]);
  return [...entradasDeLaFactura(recepciones, facturaId), ...entradasDeSaldos(saldos)];
}

/** La mercadería cuyo costo puede rebajar la nota. */
export async function mercaderiaPorRebajar(
  nota: LineaPorRecibir,
  opciones: OpcionesDeLaLinea,
): Promise<DestinosDeRebaja> {
  const saldos = await saldosDe(nota, opciones);
  return {
    origenes: [
      ...(opciones.conEntradas ? (['recepciones'] as const) : []),
      ...(saldos.length ? (['saldos_iniciales'] as const) : []),
    ],
    saldos,
  };
}
