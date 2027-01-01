import type { MovimientoDto } from '../../aplicacion/dto/movimiento.dto.js';
import { moduloMarcado } from '../../aplicacion/acciones-posibles.js';
import { MODULO_CUENTAS_POR_PAGAR } from '../../dominio/conceptos-reservados.js';
import type { LigasDeMovimientos } from '../../aplicacion/puertos/ligas-de-movimientos.js';
import { hechosDeLaFila } from './hechos-de-movimiento.js';
import { mapeadorDeMovimiento } from './movimiento.mapeador.js';
import { contextoEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ModulosDeOrigenEnModulosActivos } from '../modulos-de-origen-en-modulos-activos.js';

type FilaConsultada = Parameters<typeof mapeadorDeMovimiento.aDto>[0];

/** Si la empresa de la petición paga sus compras sin Cuentas por pagar: entonces «Pago a proveedores» no marca. */
export type SinMarcaDeProveedores = () => Promise<boolean>;

export const sinMarcaDeLaEmpresa: SinMarcaDeProveedores = () =>
  new ModulosDeOrigenEnModulosActivos(new ModulosActivosDeLaCuentaEnRegistro()).pagaComprasSinCuentasPorPagar(
    contextoEnCurso(),
  );

/** Una nota que ya paga una factura del libro de compras no espera en Cuentas por pagar. */
const pagaUnaCompra = (ligas: MovimientoDto['ligas'] | undefined): boolean =>
  ligas?.some(({ modulo }) => modulo === 'libro-de-compras') === true;

/**
 * La que tiene un pago vigente en Cuentas por pagar conserva su marca aunque esa empresa ya no la ponga: con el módulo
 * apagado, la marca es lo que hace rechazar sus cambios (nadie revisaría el pago).
 */
const pagaEnCuentasPorPagar = (ligas: MovimientoDto['ligas'] | undefined): boolean =>
  ligas?.some(({ modulo, situacion }) => modulo === MODULO_CUENTAS_POR_PAGAR && situacion !== 'anulada') === true;

interface FuentesDeLaLista {
  ligas: LigasDeMovimientos;
  sinMarca: SinMarcaDeProveedores;
}

/** Las filas como las ve la pantalla, sin ofrecer lo que otros módulos impiden (se les pregunta una vez por lista). */
export async function aDtosDeMovimientos(
  filas: FilaConsultada[],
  { ligas, sinMarca }: FuentesDeLaLista,
): Promise<MovimientoDto[]> {
  if (filas.length === 0) return [];
  const sinMarcaDeProveedores = await sinMarca();
  const reunidas = await ligas.de(
    filas.map((fila) => ({
      id: fila.id,
      moduloDeOrigen: fila.moduloDeOrigen,
      marcadaParaModulo: moduloMarcado({ ...hechosDeLaFila(fila), sinMarcaDeProveedores }),
    })),
  );
  return filas.map((fila) => {
    const suyas = reunidas.get(fila.id);
    return mapeadorDeMovimiento.aDto({
      ...{ ...fila, impedidos: suyas?.impide, ligas: suyas?.ligas },
      sinMarcaDeProveedores:
        !pagaEnCuentasPorPagar(suyas?.ligas) && (sinMarcaDeProveedores || pagaUnaCompra(suyas?.ligas)),
    });
  });
}
