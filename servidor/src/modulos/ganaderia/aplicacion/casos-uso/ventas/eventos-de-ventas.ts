import type { DocumentoDeVentaEnEvento } from '../../../../core/contratos/ganaderia.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Venta } from '../../../dominio/venta.js';
import {
  type VentaDeGanadoAnulada,
  type VentaDeGanadoLigada,
  type VentaDeGanadoRegistrada,
} from '../../../dominio/eventos-de-salidas.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

type Clase = typeof VentaDeGanadoRegistrada | typeof VentaDeGanadoAnulada | typeof VentaDeGanadoLigada;

/** Anuncia lo que pasó con la venta dentro de la unidad de trabajo: si se deshace, el evento tampoco queda. */
export function publicarVenta(
  { publicadorDeEventos }: Pick<DependenciasDeVentas, 'publicadorDeEventos'>,
  operador: Operador,
  datos: { venta: Venta; evento: Clase; documento?: DocumentoDeVentaEnEvento },
): Promise<void> {
  const { venta, evento: Evento, documento } = datos;
  const p = venta.instantanea();
  const evento = new Evento({
    empresaId: operador.empresaId,
    localidadId: p.localidadId,
    fecha: p.fecha,
    ventaId: p.id.valor,
    cabezas: p.cabezas,
    ...(p.pesoTotalKg === null ? {} : { pesoTotalKg: p.pesoTotalKg }),
    ...(p.precioTotal === null ? {} : { precioTotalCentavos: aCentavos(p.precioTotal) }),
    ...(p.moneda === null ? {} : { moneda: p.moneda }),
    ...(documento ? { documento } : {}),
  });
  return publicadorDeEventos.publicar([evento]);
}
