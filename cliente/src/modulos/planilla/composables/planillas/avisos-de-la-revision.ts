import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { PersonaSinAnotar, PrestacionDeMas, RevisionDeLaPlanilla } from '../../servicios/revision.api';
import { diaEnPalabras } from '../dia/semana-del-dia';
import { enumerar } from '../labores/enumerar';
import { aCentavos, deCentavos } from '../novedades/centavos-de-captura';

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

const deMasSinDescontar = (pagado: string, corresponde: string): string =>
  formatearMonto(deCentavos(aCentavos(pagado) - aCentavos(corresponde)));

/** El finiquito dio Q0 de ese período y la diferencia sigue sin descontarse. No se sugiere un anticipo: saldría dos veces. */
function textoDelComputo({ nombre, prestacion, corresponde, pagado }: PrestacionDeMas): string {
  const cifras =
    pagado && corresponde
      ? `le corresponden ${formatearMonto(corresponde)} y ya se le pagaron ${formatearMonto(pagado)}. Hay ${deMasSinDescontar(pagado, corresponde)} de más que no se descontaron.`
      : 'ya se le pagó más de lo que le corresponde y la diferencia no se descontó.';
  return `${nombre}: de ${PRESTACIONES[prestacion]} ${cifras} Si fue un anticipo o un error y tiene el documento firmado, consulte con su contador cómo cobrarlo antes de aprobar; no lo registre como anticipo nuevo, porque el dinero saldría dos veces. Nunca se toma de la indemnización. Si fue voluntad de la empresa o no hay documento, no lo descuente.`;
}

function textoDeAntesDelIngreso({ nombre, prestacion, pagado }: PrestacionDeMas, ingreso: string): string {
  const deQue = `${PRESTACIONES[prestacion]} de un período anterior a su ingreso (${formatearFecha(ingreso)})`;
  return pagado
    ? `${nombre}: se le pagan ${formatearMonto(pagado)} de ${deQue}. Corresponde ${formatearMonto('0')}.`
    : `${nombre}: se le paga ${deQue}.`;
}

function textoDeLaLinea({ nombre, prestacion, periodo, sinCalculo, corresponde, pagado }: PrestacionDeMas): string {
  const deQue = `${nombre}: el ${PRESTACIONES[prestacion]} del período que empezó el ${formatearFecha(periodo)}`;
  if (sinCalculo) return `${deQue} ya tiene pagos y no hay con qué calcular lo que corresponde.`;
  const cifras = pagado && corresponde ? ` (${formatearMonto(pagado)} de ${formatearMonto(corresponde)})` : '';
  return `${deQue} pasa de lo que corresponde, sumando lo ya pagado${cifras}.`;
}

/** Lo que pide cada aviso cuando la empresa exige el motivo; con el motivo apagado no se menciona. */
function textoDelExceso(exceso: PrestacionDeMas, exigeMotivo: boolean): string {
  if (exceso.ingreso) {
    const queHacer = exigeMotivo ? 'Corríjalo o escriba por qué lo aprueba.' : 'Corríjalo antes de aprobar.';
    return `${textoDeAntesDelIngreso(exceso, exceso.ingreso)} ${queHacer}`;
  }
  if (!exceso.deComputo) return textoDeLaLinea(exceso);
  return exigeMotivo ? `${textoDelComputo(exceso)} Escriba el motivo para aprobar.` : textoDelComputo(exceso);
}

/** Un renglón por persona y período que se paga de más y pide atención; las cifras, solo si el servidor las mandó. */
export const textosDePrestacionesDeMas = ({
  prestacionesDeMas = [],
  exigeMotivoPrestacionDeMas,
}: RevisionDeLaPlanilla) =>
  prestacionesDeMas
    .filter(({ tolerada }) => !tolerada)
    .map((exceso) => ({
      clave: `${exceso.trabajadorId}-${exceso.prestacion}-${exceso.periodo}-${exceso.deComputo ? 'computo' : 'linea'}`,
      texto: textoDelExceso(exceso, Boolean(exigeMotivoPrestacionDeMas)),
    }));

/** El total solo se dice si llegaron todas las cifras (a quien ve montos). */
function totalDeMas(excesos: PrestacionDeMas[]): string {
  if (!excesos.every(({ pagado, corresponde }) => pagado && corresponde)) return '';
  const centavos = excesos.reduce(
    (suma, { pagado, corresponde }) => suma + aCentavos(pagado!) - aCentavos(corresponde!),
    0,
  );
  return ` (${formatearMonto(deCentavos(centavos))} en total)`;
}

/** Un solo renglón informativo de lo que pasa de lo calculado por tan poco que no pide motivo. */
export function textoDeLoTolerado({ prestacionesDeMas = [] }: RevisionDeLaPlanilla): string | null {
  const toleradas = prestacionesDeMas.filter(({ tolerada }) => tolerada);
  if (toleradas.length === 0) return null;
  const personas = new Set(toleradas.map(({ trabajadorId }) => trabajadorId)).size;
  const aQuienes = personas === 1 ? 'a 1 persona se le paga' : `a ${personas} personas se les paga`;
  return `Aguinaldo y Bono 14: ${aQuienes} un poco más de lo calculado${totalDeMas(toleradas)}. No necesita motivo.`;
}

const CORREGIR_EL_ASUETO =
  'Si alguien lo trabaja o deja la empresa antes, corríjalo después: lo que falte va en una complementaria.';
const NO_SE_APRUEBA_AUN =
  'La empresa no deja aprobarla así: hágalo cuando llegue la fecha o cambie ese ajuste en la configuración.';

/** Un renglón por cada asueto que la planilla ya paga y todavía no llega. */
export const textosDeAsuetosPorVenir = ({ asuetosPorVenir = [], reglaDeAsuetoPorVenir }: RevisionDeLaPlanilla) =>
  asuetosPorVenir.map(({ fecha, personas }) => {
    const aQuienes = personas === 1 ? '1 persona' : `${personas} personas`;
    const queHacer = reglaDeAsuetoPorVenir === 'impedir' ? NO_SE_APRUEBA_AUN : CORREGIR_EL_ASUETO;
    const texto = `Esta planilla ya paga el asueto del ${formatearFecha(fecha)}, que todavía no llega, a ${aQuienes}. ${queHacer}`;
    return { clave: fecha, texto };
  });

export const impideElAsuetoPorVenir = (revision: RevisionDeLaPlanilla | null): boolean =>
  revision?.reglaDeAsuetoPorVenir === 'impedir' && Boolean(revision.asuetosPorVenir?.length);
