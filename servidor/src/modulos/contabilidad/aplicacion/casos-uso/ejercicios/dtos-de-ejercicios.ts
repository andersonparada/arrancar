import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { PartidaCalculada } from '../../../dominio/cierre/partida-calculada.js';
import type { CuentaDeEstado } from '../../../dominio/estados/estado.js';
import type { PartidaDeVistaPreviaDto, RevisionDelEjercicioDto } from '../../dto/ejercicio.dto.js';
import type { CierreArmado } from './armador-del-cierre.js';

const aFaltante = ({ codigo, message, detalles }: ErrorEsperado) => ({
  codigo,
  mensaje: message,
  ...(detalles !== undefined && { detalles }),
});

function aVistaPrevia(partida: PartidaCalculada, cuentas: Map<string, CuentaDeEstado>): PartidaDeVistaPreviaDto {
  return {
    tipo: partida.tipo,
    fecha: partida.fecha,
    glosa: partida.glosa,
    total: deCentavos(partida.lineas.reduce((suma, { debe }) => suma + debe, 0)),
    lineas: partida.lineas.map(({ cuentaId, debe, haber }) => ({
      cuentaId,
      codigo: cuentas.get(cuentaId)!.codigo,
      nombre: cuentas.get(cuentaId)!.nombre,
      debe: deCentavos(debe),
      haber: deCentavos(haber),
    })),
  };
}

function hallazgosConSusMontos({ hallazgos }: CierreArmado) {
  return hallazgos.map(({ soloAlRevisar = '', mensaje, ...resto }) => ({
    ...resto,
    mensaje: `${mensaje}${soloAlRevisar}`,
  }));
}

/** Sin ver reportes solo salen los faltantes, que no llevan montos, y no se puede cerrar (§3.6). */
export function aRevisionDelEjercicio(
  ejercicio: number,
  armado: CierreArmado,
  veCifras: boolean,
): RevisionDelEjercicioDto {
  const faltantes = armado.faltantes.map(aFaltante);
  if (!veCifras) {
    const nada = { hallazgos: [], cifras: [], partidas: [], destino: null, huella: '' };
    return { ejercicio, faltantes, ...nada, exigeMotivo: false, puedeCerrar: false };
  }
  const cuentas = new Map(armado.cuentas.map((cuenta) => [cuenta.id, cuenta]));
  return {
    ejercicio,
    faltantes,
    hallazgos: hallazgosConSusMontos(armado),
    cifras: armado.cifras,
    partidas: (armado.calculo?.partidas ?? []).map((partida) => aVistaPrevia(partida, cuentas)),
    destino: armado.calculo?.traslado.destino ?? null,
    huella: armado.huella,
    exigeMotivo: armado.exigeMotivo,
    puedeCerrar: faltantes.length === 0,
  };
}
