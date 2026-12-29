import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeOrdenTerminada } from '../../../../core/contratos/produccion.contratos.js';
import { OrdenTerminada } from '../../../dominio/eventos.js';
import type { OrdenPorAgregar } from '../../puertos/repositorio-de-ordenes.js';
import type { Entrada, Salida } from './mover-existencias.js';

const centavos = (monto: string) => Number(monto.replace('.', ''));

type Movimiento = DatosDeOrdenTerminada['movimientos'][number];

function consumidos({ consumos }: OrdenPorAgregar, { tipos }: Salida): Movimiento[] {
  return consumos.flatMap(({ movimientoId, costo }) => {
    if (!movimientoId) return [];
    const tipoDeInventario = tipos.get(movimientoId) ?? '';
    return [{ movimientoId, tipo: 'consumo' as const, costoCentavos: centavos(costo), tipoDeInventario }];
  });
}

function metido({ orden }: OrdenPorAgregar, entrada: Entrada | null): Movimiento[] {
  if (!entrada) return [];
  const { movimientoId, tipoDeInventario } = entrada;
  return [{ movimientoId, tipo: 'entrada', costoCentavos: centavos(orden.costoTotal), tipoDeInventario }];
}

/** Lo que Contabilidad necesita del lote: cada movimiento con su costo y su tipo, y lo que sumó de sueldos y gas. */
export function eventoDeOrdenTerminada(
  operador: Operador,
  nueva: OrdenPorAgregar,
  { salida, entrada }: { salida: Salida; entrada: Entrada | null },
): OrdenTerminada {
  const { orden } = nueva;
  return new OrdenTerminada({
    ...{ empresaId: operador.empresaId, ordenId: orden.id, fecha: orden.fecha, numero: orden.numero },
    movimientos: [...consumidos(nueva, salida), ...metido(nueva, entrada)],
    manoDeObraCentavos: centavos(orden.manoDeObra),
    gastosIndirectosCentavos: centavos(orden.gastosIndirectos),
  });
}
