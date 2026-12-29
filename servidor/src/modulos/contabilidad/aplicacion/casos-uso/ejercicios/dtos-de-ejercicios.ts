import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { PartidaCalculada } from '../../../dominio/cierre/partida-calculada.js';
import type { CuentaDeEstado } from '../../../dominio/estados/estado.js';
import type { PartidaDeVistaPreviaDto, RevisionDelEjercicioDto } from '../../dto/ejercicio.dto.js';
import type { CierreArmado } from './armador-del-cierre.js';

export const aFaltante = ({ codigo, message, detalles }: ErrorEsperado) => ({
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

function enCapitalDe({ calculo, enlaces }: CierreArmado): RevisionDelEjercicioDto['enCapital'] {
  if (calculo?.traslado.destino !== 'capital') return null;
  const linea = calculo.traslado.partida?.lineas.find(({ cuentaId }) => cuentaId === enlaces.capital?.id);
  return {
    retiros: deCentavos(calculo.traslado.retirosTrasladadosCentavos),
    cambio: deCentavos(linea ? linea.haber - linea.debe : 0),
  };
}

function hallazgosConSusMontos({ hallazgos }: CierreArmado) {
  return hallazgos.map(({ soloAlRevisar = '', mensaje, ...resto }) => ({
    ...resto,
    mensaje: `${mensaje}${soloAlRevisar}`,
  }));
}

/** Lo que se responde a quien no ve reportes. */
const SIN_CIFRAS = {
  hallazgos: [],
  cifras: [],
  partidas: [],
  destino: null,
  tipoDePersona: null,
  enCapital: null,
  huella: '',
  exigeMotivo: false,
  puedeCerrar: false,
};

/** Sin ver reportes solo salen los faltantes, que no llevan montos, y no se puede cerrar (§3.6). */
export function aRevisionDelEjercicio(
  ejercicio: number,
  armado: CierreArmado,
  veCifras: boolean,
): RevisionDelEjercicioDto {
  const faltantes = armado.faltantes.map(aFaltante);
  if (!veCifras) return { ejercicio, faltantes, ...SIN_CIFRAS };
  const cuentas = new Map(armado.cuentas.map((cuenta) => [cuenta.id, cuenta]));
  return {
    ejercicio,
    faltantes,
    hallazgos: hallazgosConSusMontos(armado),
    cifras: armado.cifras,
    partidas: (armado.calculo?.partidas ?? []).map((partida) => aVistaPrevia(partida, cuentas)),
    destino: armado.calculo?.traslado.destino ?? null,
    tipoDePersona: armado.foto.tipoDePersona,
    enCapital: enCapitalDe(armado),
    huella: armado.huella,
    exigeMotivo: armado.exigeMotivo,
    puedeCerrar: faltantes.length === 0,
  };
}
