import type { ComputoDeFiniquito } from '../finiquito/tipos.js';
import type { AvisoDeRecibo } from '../salida.js';

/** Los avisos que dicen que a la cifra le puede faltar algo: aprobar pide un motivo por la planilla (PL-20c). */
export const AVISOS_DE_DATOS_INCOMPLETOS = {
  falta_ordinario_del_saldo:
    'Falta lo que se le pagó de salario antes de que la empresa llevara aquí su planilla (saldo inicial)',
  ordinaria_sin_aprobar: 'Le falta una planilla ordinaria aprobada de parte del período',
  dias_suspendidos_sin_declarar: 'Nadie ha declarado sus días suspendidos del período',
} as const;

export const esAvisoDeDatosIncompletos = ({ codigo }: Pick<AvisoDeRecibo, 'codigo'>): boolean =>
  Object.hasOwn(AVISOS_DE_DATOS_INCOMPLETOS, codigo);

/** Lo que de una persona decide qué se le avisa. */
export interface HechosDeLaPersona {
  computo: ComputoDeFiniquito;
  antiguedadDesde: string;
  /** El día desde el que la empresa lleva aquí su planilla; `null` si no se ha dicho. */
  inicioDeLaEmpresa: string | null;
  /** Lo ordinario desde julio que declara su saldo inicial, en centavos. */
  ordinarioDelSaldo: number;
  ordinariaSinAprobar: boolean;
  permisoSinGoce: boolean;
  fechaDePago: string;
}

/** ¿La base sale de lo pagado y parte de eso es anterior a lo que hay en el sistema? */
function faltaElOrdinarioDelSaldo(hechos: HechosDeLaPersona): boolean {
  const { computo, antiguedadDesde, inicioDeLaEmpresa, ordinarioDelSaldo } = hechos;
  if (computo.metodo === 'salario_vigente' || ordinarioDelSaldo > 0 || inicioDeLaEmpresa === null) return false;
  return inicioDeLaEmpresa > computo.periodoDePrestacion! && antiguedadDesde < inicioDeLaEmpresa;
}

/** El último día que manda la ley para pagar el Bono 14 del período (Decreto 42-92, art. 3). */
const plazoDelBono14 = (periodo: string): string => `${Number(periodo.slice(0, 4)) + 1}-07-15`;

const DETALLES = {
  ...AVISOS_DE_DATOS_INCOMPLETOS,
  calculado_con_datos_disponibles: 'Calculado con los datos disponibles: lo que falte se paga en un complemento',
  permiso_sin_goce_en_el_periodo: 'Tiene permiso sin goce de sueldo en el período: revise la cifra',
  pago_atrasado: 'El plazo de la ley (15 de julio) ya pasó (Decreto 42-92, art. 3)',
};

const aviso = (codigo: keyof typeof DETALLES): AvisoDeRecibo => ({ codigo, detalle: DETALLES[codigo] ?? null });

/** Los avisos de la persona en la planilla de una prestación anual; ninguno la deja fuera. */
export function avisosDeLaPrestacionAnual(hechos: HechosDeLaPersona): AvisoDeRecibo[] {
  const { computo, permisoSinGoce, fechaDePago } = hechos;
  const incompletos = [
    ...(faltaElOrdinarioDelSaldo(hechos) ? [aviso('falta_ordinario_del_saldo')] : []),
    ...(hechos.ordinariaSinAprobar ? [aviso('ordinaria_sin_aprobar')] : []),
    ...(computo.parametros['diasSuspendidosSinDeclarar'] ? [aviso('dias_suspendidos_sin_declarar')] : []),
  ];
  return [
    ...incompletos,
    ...(incompletos.length > 0 ? [aviso('calculado_con_datos_disponibles')] : []),
    ...(permisoSinGoce ? [aviso('permiso_sin_goce_en_el_periodo')] : []),
    ...(fechaDePago > plazoDelBono14(computo.periodoDePrestacion!) ? [aviso('pago_atrasado')] : []),
  ];
}
