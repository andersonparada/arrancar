import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Compra } from '../../../dominio/compra.js';
import {
  type CompraDeGanadoAnulada,
  type CompraDeGanadoLigada,
  type CompraDeGanadoRegistrada,
} from '../../../dominio/eventos-de-salidas.js';
import type { LineaDeCompraDto } from '../../dto/compra.dto.js';
import type { DependenciasDeCompras } from './dependencias-de-compras.js';

type Clase = typeof CompraDeGanadoRegistrada | typeof CompraDeGanadoAnulada | typeof CompraDeGanadoLigada;

/** Anuncia lo que pasó con la compra dentro de la unidad de trabajo: si se deshace, el evento tampoco queda. */
export function publicarCompra(
  { hato }: Pick<DependenciasDeCompras, 'hato'>,
  operador: Operador,
  datos: { compra: Compra; evento: Clase; lineas: LineaDeCompraDto[] },
): Promise<void> {
  const { compra, evento: Evento, lineas } = datos;
  const p = compra.instantanea();
  const evento = new Evento({
    empresaId: operador.empresaId,
    localidadId: p.localidadId,
    fecha: p.fecha,
    compraId: p.id.valor,
    cabezas: p.cabezas,
    ...(p.pesoTotalKg === null ? {} : { pesoTotalKg: p.pesoTotalKg }),
    ...(p.precioTotal === null ? {} : { precioTotalCentavos: aCentavos(p.precioTotal) }),
    ...(p.moneda === null ? {} : { moneda: p.moneda }),
    ...(p.precioIncluyeIva === null ? {} : { precioIncluyeIva: p.precioIncluyeIva }),
    lineasDelLibro: lineas.map(({ lineaDeDocumentoId, documentoDeCompraId }) => ({
      lineaDeDocumentoId,
      documentoDeCompraId,
    })),
  });
  return hato.publicadorDeEventos.publicar([evento]);
}
