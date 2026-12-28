import type { HallazgoDeCierre } from '../../../../core/contratos/empresas.contratos.js';
import type { CodigoDeIncoherencia, Incoherencia } from '../../../dominio/coherencia-de-la-carga.js';
import type { TrabajadorParaSaldo } from '../../dto/saldo-inicial.dto.js';

/** Cuántas personas se nombran en un aviso; las demás se cuentan. */
const NOMBRES_POR_AVISO = 5;

/** Lo que dice cada aviso (sin dinero) y si es de toda la carga en vez de ir por persona. */
const TEXTOS: Record<CodigoDeIncoherencia, { texto: string; deLaCarga?: true }> = {
  saldo_sin_provisiones: {
    texto:
      'Tienen ordinarios acumulados pero ninguna provisión cargada (aguinaldo, Bono 14, vacaciones ni indemnización): probablemente se olvidó',
  },
  ordinario_desde_diciembre_en_cero: {
    texto:
      'No tienen nada en «Ordinario desde el 1 de diciembre» y ya trabajaban al corte: su aguinaldo saldría incompleto',
  },
  ordinario_desde_julio_en_cero: {
    texto: 'No tienen nada en «Ordinario desde el 1 de julio» y ya trabajaban al corte: su Bono 14 saldría incompleto',
  },
  provision_aguinaldo_no_cuadra: {
    texto:
      'La provisión de aguinaldo cargada no cuadra con la doceava parte de lo ordinario desde diciembre menos lo ya pagado: revise las cifras',
  },
  provision_bono_14_no_cuadra: {
    texto:
      'La provisión de Bono 14 cargada no cuadra con la doceava parte de lo ordinario desde julio menos lo ya pagado: revise las cifras',
  },
  dias_suspendidos_sin_declarar: {
    texto:
      'No se declararon sus días suspendidos por el IGSS antes del corte: si no hubo, escriba 0; si los hubo y faltan, su aguinaldo y Bono 14 saldrán de menos',
  },
  aguinaldo_pendiente_esperado: {
    texto:
      'El corte cae entre el 1 de diciembre y el 15 de enero y ningún saldo trae aguinaldo pendiente del período anterior: si falta pagar una mitad, anótela o el pago saldrá incompleto',
    deLaCarga: true,
  },
  bono_14_pendiente_esperado: {
    texto:
      'El corte cae en los primeros 15 días de julio y ningún saldo trae Bono 14 pendiente del período anterior: si falta pagarlo, anótelo o el pago saldrá incompleto',
    deLaCarga: true,
  },
  vacaciones_sin_promedio: {
    texto: 'Tienen días de vacaciones pendientes pero no promedio diario: sin él no se pueden valorar en el finiquito',
  },
  vacaciones_pendientes_altas: {
    texto:
      'Tienen más días de vacaciones pendientes que el tope de la empresa: acumular períodos sin goce es un riesgo',
  },
  sin_promedio_de_seis_meses: {
    texto:
      'Llevaban seis meses o más al corte y no tienen promedio de los últimos seis meses, que es la base de la indemnización',
  },
  indemnizacion_sin_politica: {
    texto:
      'Traen provisión de indemnización cargada, pero la empresa no provisiona indemnización (política «ninguna»): confirme con su contador',
  },
  isr_del_anio_con_corte_al_31_12: {
    texto:
      'Traen ISR retenido del año, pero el corte es el 31 de diciembre: ese ISR es del año cerrado y no entra en la proyección del año nuevo; el ajuste anual y la constancia de retención se hacen en el sistema anterior',
  },
};

const plural = (cantidad: number, singular: string, pluralDe: string): string =>
  `${cantidad} ${cantidad === 1 ? singular : pluralDe}`;

/** «Ana (T-1), Luis (T-2) y 3 personas más»; sin nadie visible, solo la cuenta: a quien no se ve no se le nombra. */
function listado(total: number, visibles: readonly TrabajadorParaSaldo[]): string {
  const nombradas = visibles.slice(0, NOMBRES_POR_AVISO);
  if (nombradas.length === 0) return plural(total, 'persona', 'personas');
  const nombres = nombradas.map(({ nombre, codigo }) => `${nombre} (${codigo})`).join(', ');
  const resto = total - nombradas.length;
  return resto > 0 ? `${nombres} y ${plural(resto, 'persona más', 'personas más')}` : nombres;
}

/** Las personas (ids de trabajador) de los avisos por persona: las que conviene buscar para nombrarlas. */
export const idsParaNombrar = (incoherencias: readonly Incoherencia[]): string[] => [
  ...new Set(incoherencias.filter(({ codigo }) => !TEXTOS[codigo].deLaCarga).flatMap((i) => i.trabajadorIds)),
];

/** Un aviso por tipo de incoherencia: ninguno bloquea ni pide motivo (EM-2) y ninguno lleva dinero. */
export function avisosDeCoherencia(
  incoherencias: readonly Incoherencia[],
  visibles: readonly TrabajadorParaSaldo[],
): HallazgoDeCierre[] {
  return incoherencias.map(({ codigo, trabajadorIds }) => {
    const { texto, deLaCarga } = TEXTOS[codigo];
    const afectadas = new Set(trabajadorIds);
    const lista = visibles.filter(({ id }) => afectadas.has(id));
    return {
      codigo,
      nivel: 'aviso',
      mensaje: deLaCarga ? `${texto}.` : `${texto}: ${listado(trabajadorIds.length, lista)}.`,
      registro: null,
    };
  });
}
