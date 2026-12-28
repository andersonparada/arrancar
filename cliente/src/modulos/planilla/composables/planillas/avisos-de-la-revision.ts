import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { PersonaSinAnotar, RevisionDeLaPlanilla } from '../../servicios/revision.api';
import { diaEnPalabras } from '../dia/semana-del-dia';
import { enumerar } from '../labores/enumerar';

export const PIE_DE_LOS_DIAS =
  'Si trabajó, anótelo. Si nadie de la cuadrilla trabajó, marque «Nadie trabajó». Si alguien no vino, regístrelo. Si la empresa no le dio trabajo y es de planta, ese día se le paga.';

const enDias = (fechas: string[]): string => enumerar(fechas.map((fecha) => `el ${diaEnPalabras(fecha)}`));

/** Un aviso de días sin anotar, con la cuadrilla y la fecha que abre su botón; sin cuadrilla no hay día que abrir. */
export interface AvisoDeDias {
  clave: string;
  texto: string;
  cuadrillaId: string | null;
  fecha: string;
}

const SUELDO_COMPLETO = 'Su sueldo se está pagando completo: si faltó, registre la ausencia.';

function textoDeLaPersona({ nombre, cuadrillaId, tipoDePago }: PersonaSinAnotar, fechas: string[]): string {
  const varios = fechas.length > 1;
  const mixto = tipoDePago === 'mixto';
  const sinPago = `${varios ? 'Esos días no se le están pagando' : 'Ese día no se le está pagando'} y puede bajarle el séptimo.`;
  const pago = mixto ? SUELDO_COMPLETO : sinPago;
  if (cuadrillaId === null) {
    return `${nombre} no tiene nada anotado ${enDias(fechas)} y no se sabe con qué cuadrilla trabaja. ${pago}`;
  }
  if (!mixto) return `${nombre} no tiene nada anotado ${enDias(fechas)}. ${pago}`;
  const cuantos = varios ? `${fechas.length} días` : 'un día';
  return `${nombre} tiene ${cuantos} sin trabajo ni ausencia anotados. ${pago}`;
}

/** Primero las cuadrillas enteras; de cada persona, solo lo que su cuadrilla no dice ya (al de sueldo mixto, todo). */
export function avisosDeDias({ diasSinAnotar: { cuadrillas, personas } }: RevisionDeLaPlanilla): AvisoDeDias[] {
  const deCuadrilla = cuadrillas.map(({ cuadrillaId, nombre, fechas }) => ({
    ...{ clave: cuadrillaId, cuadrillaId, fecha: fechas[0]! },
    texto: `${nombre}: nada anotado ${enDias(fechas)}.`,
  }));
  const yaDichas = new Map<string | null, Set<string>>(cuadrillas.map((c) => [c.cuadrillaId, new Set(c.fechas)]));
  const dePersona = personas.flatMap((persona) => {
    const { trabajadorId, cuadrillaId, tipoDePago } = persona;
    const dichas = tipoDePago === 'mixto' ? undefined : yaDichas.get(cuadrillaId);
    const fechas = persona.fechas.filter((fecha) => !dichas?.has(fecha));
    if (fechas.length === 0) return [];
    return {
      clave: `${trabajadorId}:${cuadrillaId}`,
      cuadrillaId,
      fecha: fechas[0]!,
      texto: textoDeLaPersona(persona, fechas),
    };
  });
  return [...deCuadrilla, ...dePersona];
}

export function textoDeLabores(nombres: string[]): string | null {
  if (nombres.length === 0) return null;
  const van = nombres.length === 1 ? 'no va' : 'no van';
  return `${enumerar(nombres)} ${van} a ninguna siembra: su costo no llegará al cultivo.`;
}

export const textoDeLocalidad = ({ nombre, personas }: { nombre: string; personas: number }): string =>
  `No se puede aprobar: ${nombre} no tiene departamento y no se sabe qué salario mínimo le toca a ${personas === 1 ? '1 persona' : `${personas} personas`}. Complete el departamento de la localidad y vuelva a calcular.`;

const PRESTACIONES = { aguinaldo: 'aguinaldo', bono_14: 'Bono 14' } as const;

/** Un renglón por persona y período que se paga de más, sin cifras. */
export const textosDePrestacionesDeMas = ({ prestacionesDeMas = [] }: RevisionDeLaPlanilla) =>
  prestacionesDeMas.map(({ trabajadorId, nombre, prestacion, periodo, sinCalculo }) => {
    const deQue = `${nombre}: el ${PRESTACIONES[prestacion]} del período que empezó el ${formatearFecha(periodo)}`;
    const queTiene = sinCalculo
      ? 'ya tiene pagos y no hay con qué calcular lo que corresponde.'
      : 'pasa de lo que corresponde, sumando lo ya pagado.';
    return { clave: `${trabajadorId}-${prestacion}-${periodo}`, texto: `${deQue} ${queTiene}` };
  });
