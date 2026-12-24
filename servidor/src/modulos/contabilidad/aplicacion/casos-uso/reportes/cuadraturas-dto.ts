import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DiferenciaDeCuadratura, ResultadoDeCuadratura } from '../../../dominio/cierre/cuadratura.js';
import type { ConciliatoriaDeCuenta } from '../../../dominio/cierre/conciliatorias.js';
import type { CuadraturasDto, DiferenciaDeCuadraturaDto, DocumentoConciliatorioDto } from '../../dto/reporte.dto.js';

function documentoDto({ conciliatoria, centavos }: ConciliatoriaDeCuenta): DocumentoConciliatorioDto {
  const { porCuenta: _porCuenta, ...datos } = conciliatoria;
  return { ...datos, monto: deCentavos(centavos) };
}

export function diferenciaDto(
  d: DiferenciaDeCuadratura,
  etiquetas: ReadonlyMap<string, string>,
): DiferenciaDeCuadraturaDto {
  return {
    cuentaId: d.cuentaId,
    cuenta: etiquetas.get(d.cuentaId) ?? d.cuentaId,
    modulos: d.modulos,
    roles: d.roles,
    auxiliares: deCentavos(d.auxiliaresCentavos),
    mayor: deCentavos(d.mayorCentavos),
    diferencia: deCentavos(d.diferenciaCentavos),
    conciliatorias: deCentavos(d.conciliatoriasCentavos),
    sinExplicar: deCentavos(d.sinExplicarCentavos),
    documentos: d.documentos.map(documentoDto),
  };
}

/**
 * Los documentos asentados en otra fecha y por cuánto. Una partida mueve a la vez varias cuentas (un pago: Proveedores
 * y Bancos), así que cuenta una vez, por el mayor de sus montos.
 */
export function conciliado({ comparadas }: ResultadoDeCuadratura): CuadraturasDto['conciliado'] {
  const porPartida = new Map<string, number>();
  for (const { conciliatoria, centavos } of comparadas.flatMap(({ documentos }) => documentos)) {
    const previo = porPartida.get(conciliatoria.partidaId) ?? 0;
    porPartida.set(conciliatoria.partidaId, Math.max(previo, Math.abs(centavos)));
  }
  const total = [...porPartida.values()].reduce((suma, centavos) => suma + centavos, 0);
  return { documentos: porPartida.size, monto: deCentavos(total) };
}
