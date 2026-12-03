import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { accionesDeMovimiento, moduloMarcado } from '../../aplicacion/acciones-posibles.js';
import type { CuotaDeMovimientoDto, LineaDeDesgloseDto, MovimientoDto } from '../../aplicacion/dto/movimiento.dto.js';
import { Movimiento } from '../../dominio/movimiento.js';
import { hechosDeLaFila } from './hechos-de-movimiento.js';
import type { movimientos } from './movimientos.tablas.js';

type Fila = typeof movimientos.$inferSelect;

/** Lo que trae la consulta además de la fila: para saber qué se puede hacer con el movimiento. */
interface DatosDeLaConsulta extends Pick<
  MovimientoDto,
  'cuentaBancariaNombre' | 'chequeId' | 'numeroDeCheque' | 'conceptoNombre'
> {
  mesConciliado: boolean;
  cuentaConConciliaciones: boolean;
  claveDelConcepto: string | null;
  desglose: LineaDeDesgloseDto[];
  cuotas: CuotaDeMovimientoDto[];
}

/** La parte de apertura viaja en el DTO; la cabecera de la que cuelga, no. */
function sinLaCabecera<T extends { saldoInicialId: unknown }>({ saldoInicialId: _saldoInicialId, ...resto }: T) {
  return resto;
}

/** Los datos de moneda aún no viajan en la entidad ni en el DTO (los trae MM-B2): la fila nueva los llena en quetzales. */
function sinLaMoneda<T extends { moneda: unknown; tipoDeCambio: unknown; montoEnQuetzales: unknown }>({
  moneda: _moneda,
  tipoDeCambio: _tipoDeCambio,
  montoEnQuetzales: _montoEnQuetzales,
  ...resto
}: T) {
  return resto;
}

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
    fechaDelTipoDeCambio: _fechaDelTipoDeCambio,
    ...conMoneda
  }: Fila): Movimiento {
    const campos = sinLaMoneda(conMoneda);
    return Movimiento.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(movimiento: Movimiento): typeof movimientos.$inferInsert {
    const { id, empresaId, ...datos } = movimiento.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, montoEnQuetzales: datos.monto };
  },

  aDto(fila: Fila & DatosDeLaConsulta): MovimientoDto {
    const {
      empresaId: _empresaId,
      creadoEn: _creadoEn,
      actualizadoEn: _actualizadoEn,
      creadoPor: _creadoPor,
      actualizadoPor: _actualizadoPor,
      beneficiarioParaComparar: _beneficiarioParaComparar,
      fechaDelTipoDeCambio: _fechaDelTipoDeCambio,
      mesConciliado: _mesConciliado,
      cuentaConConciliaciones: _cuentaConConciliaciones,
      claveDelConcepto: _claveDelConcepto,
      anuladoEn,
      revertidoEn,
      ...dto
    } = sinLaMoneda(sinLaCabecera(fila));
    const hechos = hechosDeLaFila(fila);
    return {
      ...dto,
      anuladoEn: anuladoEn ? anuladoEn.toISOString() : null,
      revertidoEn: revertidoEn ? revertidoEn.toISOString() : null,
      marcadaParaModulo: moduloMarcado(hechos),
      ...accionesDeMovimiento(hechos),
    };
  },
};
