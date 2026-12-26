import { deCentavos, deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { SaldoDeAuxiliarEnlazado } from '../../../dominio/cierre/cuadratura.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';

const ROL_DE_LA_BOLSA = 'costos_agricolas_por_distribuir';

/**
 * La bolsa común de costos agrícolas debe quedar en cero al 31 de diciembre (`docs/modulos/diseno-cultivos.md` §4.3,
 * NIIF Pymes 13.9): lo que quede se manda a «costos agrícolas no absorbidos» con el reparto de cierre de Cultivos.
 * Solo aviso: el contador decide si cierra sin repartir.
 */
export function hallazgoDeLaBolsaAgricola(saldos: readonly SaldoDeAuxiliarEnlazado[]): HallazgoDeCierre[] {
  const conSaldo = saldos.filter(({ rol, montoCentavos }) => rol === ROL_DE_LA_BOLSA && montoCentavos !== 0);
  if (conSaldo.length === 0) return [];
  const total = conSaldo.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  return [
    {
      codigo: 'bolsa_agricola_con_saldo',
      nivel: 'aviso',
      mensaje:
        `La bolsa de costos agrícolas por distribuir tiene saldo (Q ${deCentavos(total)}) al cierre del año. ` +
        'Haga el reparto de cierre en Cultivos: lo que no se reparta a un ciclo pasa a «costos agrícolas no absorbidos» ' +
        '(gasto del año).',
    },
  ];
}

/**
 * Lo que le falta por asentar a la variación por hechos sin partida (CU-CT-e): negativo falta al Debe y positivo, al
 * Haber. No afirma el saldo de la cuenta, porque no se lee el mayor. Solo aviso.
 */
export function hallazgoDeLaVariacionEnEspera(centavos: number): HallazgoDeCierre[] {
  if (centavos === 0) return [];
  const lado = centavos < 0 ? 'Debe' : 'Haber';
  return [
    {
      codigo: 'variacion_agricola_con_hechos_en_espera',
      nivel: 'aviso',
      mensaje:
        `A la cuenta de variación de la producción agrícola le faltan Q ${deCentavosConMiles(Math.abs(centavos))} al ` +
        `${lado} al cierre del año, por hechos en espera (todavía sin partida). Revíselos en «Hechos sin partida»: al ` +
        'asentarlos cambia el saldo de esa cuenta.',
    },
  ];
}

/** NIIF Pymes 34.9: con ese marco, la cosecha al costo de Cultivos necesita un ajuste de cierre al valor razonable. */
export function hallazgoDeLaCosechaAlCosto(): HallazgoDeCierre {
  return {
    codigo: 'niif_cosecha_al_costo',
    nivel: 'aviso',
    mensaje:
      'La cosecha está al costo; para la NIIF hace falta un ajuste de cierre al valor razonable (NIIF para las Pymes ' +
      '34.9). Cultivos todavía no lo calcula: el contador lo registra con una partida manual.',
  };
}
