import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { accionesDeMovimiento, moduloMarcado, type HechosDeUnMovimiento } from '../../aplicacion/acciones-posibles.js';
import type { CuotaDeMovimientoDto, LineaDeDesgloseDto, MovimientoDto } from '../../aplicacion/dto/movimiento.dto.js';
import { Movimiento } from '../../dominio/movimiento.js';
import { hechosDeLaFila } from './hechos-de-movimiento.js';
import type { movimientos } from './movimientos.tablas.js';

type Fila = typeof movimientos.$inferSelect;

/** Lo que trae la consulta además de la fila: para saber qué se puede hacer con el movimiento. */
interface DatosDeLaConsulta extends Pick<
  MovimientoDto,
  'cuentaBancariaNombre' | 'chequeId' | 'numeroDeCheque' | 'conceptoNombre' | 'terceroNombre'
> {
  mesConciliado: boolean;
  cuentaConConciliaciones: boolean;
  claveDelConcepto: string | null;
  desglose: LineaDeDesgloseDto[];
  cuotas: CuotaDeMovimientoDto[];
  /** Los cambios que otros módulos le impiden (`LigasDeMovimientos`). */
  impedidos?: HechosDeUnMovimiento['impedidos'];
  sinMarcaDeProveedores?: boolean;
  ligas?: MovimientoDto['ligas'];
}

/** La parte de apertura viaja en el DTO; la cabecera de la que cuelga, no, ni lo que solo decide la marca. */
function soloLoDelDto<T extends { saldoInicialId: unknown; sinMarcaDeProveedores?: boolean }>({
  saldoInicialId: _saldoInicialId,
  sinMarcaDeProveedores: _sinMarca,
  ...resto
}: T) {
  return resto;
}

const marcaDe = ({ sinMarcaDeProveedores }: DatosDeLaConsulta) => ({ sinMarcaDeProveedores });

const marcaYAcciones = (hechos: HechosDeUnMovimiento, ligas: MovimientoDto['ligas'] = []) => ({
  ligas,
  marcadaParaModulo: moduloMarcado(hechos),
  ...accionesDeMovimiento(hechos),
});

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeMovimiento = {
  aEntidad({
    id,
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    conciliacionId: _conciliacionId,
    beneficiarioParaComparar: _beneficiarioParaComparar,
    ...campos
  }: Fila): Movimiento {
    return Movimiento.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(movimiento: Movimiento): typeof movimientos.$inferInsert {
    const { id, empresaId, ...datos } = movimiento.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto(fila: Fila & DatosDeLaConsulta): MovimientoDto {
    const {
      empresaId: _empresaId,
      creadoEn: _creadoEn,
      actualizadoEn: _actualizadoEn,
      creadoPor: _creadoPor,
      actualizadoPor: _actualizadoPor,
      beneficiarioParaComparar: _beneficiarioParaComparar,
      mesConciliado: _mesConciliado,
      cuentaConConciliaciones: _cuentaConConciliaciones,
      claveDelConcepto: _claveDelConcepto,
      esRetiroDeEfectivo: _esRetiroDeEfectivo,
      anuladoEn,
      revertidoEn,
      impedidos,
      ligas,
      ...dto
    } = soloLoDelDto(fila);
    return {
      ...dto,
      anuladoEn: anuladoEn ? anuladoEn.toISOString() : null,
      revertidoEn: revertidoEn ? revertidoEn.toISOString() : null,
      ...marcaYAcciones({ ...hechosDeLaFila(fila), impedidos, ...marcaDe(fila) }, ligas),
    };
  },
};
