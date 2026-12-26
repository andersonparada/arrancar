import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type * as dia from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { diaInvalido, personaSinCondicion } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { PersonaDelDia, RenglonDeLaPersona } from '../../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import { horasCortasDe } from '../../../dominio/dias-de-cuadrilla/dia-corto.js';
import { descansosDelDia } from './leer-descansos.js';
import type { DescansoDelDia } from '../../../dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import { precioQueRige, type PrecioVigente } from '../../../dominio/reglas-de-precio.js';
import { horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type { CondicionDelDia, FormaLeida } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

export interface FormasDelDia {
  formas: Map<string, FormaLeida>;
  precios: PrecioVigente[];
}

/** Las formas de las tarjetas, tomadas antes de leer sus precios (§5.3); las que el día ya tenía valen aunque estén inactivas. */
export async function leerFormas(
  { consultas, precios }: DependenciasDeDias,
  { tarjetas }: Pick<dia.DiaEscrito, 'tarjetas'>,
  delDia: ReadonlySet<string> = new Set(),
): Promise<FormasDelDia> {
  const ids = [...new Set(tarjetas.map(({ formaDeLaborId }) => formaDeLaborId))];
  const formas = await consultas.tomarFormas(ids);
  for (const id of ids) {
    const forma = formas.get(id);
    if (!forma) throw new RecursoNoEncontrado('La labor');
    if (!forma.activa && !delDia.has(id)) throw diaInvalido(`«${forma.labor}» está inactiva: elija otra labor.`);
  }
  return { formas, precios: await precios.vigentes(ids) };
}

interface PersonasLeidas {
  condiciones: Map<string, CondicionDelDia>;
  nombres: Map<string, { nombre: string; codigo: string }>;
  registrado: Map<string, { dias: number; horasExtra: number }>;
  conceptos: { jornal: string; horasExtra: string };
  descansos: Map<string, DescansoDelDia>;
  /** Lo que dice hoy la empresa del pago por hora en el día corto. */
  porHoraSoloMinimo?: boolean;
}

/** Con las personas ya tomadas: sus condiciones y lo que tienen registrado ese día no cambian hasta guardar. */
export async function leerPersonas(
  dependencias: DependenciasDeDias,
  operador: Operador,
  { personas, fecha, sinDia }: dia.DiaEscrito & { sinDia: string },
): Promise<PersonasLeidas> {
  const { consultas, novedades, sembrar } = dependencias;
  const ids = personas.map(({ trabajadorId }) => trabajadorId);
  await novedades.bloquearPersonas(ids);
  await sembrar.ejecutar(operador);
  const condiciones = await consultas.condiciones(ids, fecha);
  const nombres = await consultas.nombres(ids);
  const sinCondicion = ids.find((id) => !condiciones.has(id));
  if (sinCondicion) {
    throw personaSinCondicion(nombres.get(sinCondicion)?.nombre ?? 'Una persona que usted no ve', fecha);
  }
  const registrado = await consultas.registrado(ids, fecha, sinDia);
  const descansos = await descansosDelDia(dependencias, condiciones, fecha);
  return { condiciones, nombres, registrado, descansos, conceptos: await consultas.conceptosDelDia() };
}

const centesimas = (texto: string | null) => (texto === null ? null : aCentavos(texto));
const diezmilesimas = (texto: string | null) => (texto === null ? null : Math.round(Number(texto) * 10_000));

function renglonDe(
  renglon: dia.RenglonEscrito,
  { deLaForma, tarjeta }: { deLaForma: FormaLeida; tarjeta: number },
  precio: PrecioVigente | null,
): RenglonDeLaPersona {
  const esHora = deLaForma.forma === 'hora';
  if (esHora && renglon.horas === null) throw diaInvalido(`Faltan las horas en «${deLaForma.labor}».`);
  return {
    tarjeta,
    deLaForma,
    precio,
    forma: deLaForma.forma,
    seSumaAlDia: deLaForma.seSumaAlDia,
    parte: diezmilesimas(renglon.parte),
    horas: esHora ? centesimas(renglon.horas) : null,
    cantidad: deLaForma.forma === 'destajo' ? centesimas(renglon.cantidad) : null,
  };
}

function renglonesDe(
  ref: string,
  { tarjetas, fecha, localidadId }: dia.DiaEscrito,
  { formas, precios }: FormasDelDia,
): RenglonDeLaPersona[] {
  return tarjetas.flatMap((tarjeta, posicion) =>
    tarjeta.renglones
      .filter(({ persona }) => persona === ref)
      .map((renglon) => {
        const deLaForma = formas.get(tarjeta.formaDeLaborId)!;
        const destino = { formaDeLaborId: deLaForma.id, localidadId, fecha };
        const precio = deLaForma.usaJornalDeLaPersona ? null : precioQueRige(precios, destino);
        return renglonDe(renglon, { deLaForma, tarjeta: posicion }, precio);
      }),
  );
}

interface DeLaPersona {
  condicion: CondicionDelDia;
  descanso: DescansoDelDia;
  /** Las horas cortas del día, en centésimas. */
  horasDelDia: number | null;
  porHoraSoloMinimo: boolean;
}

/** Con qué jornada se le mide ese día y cómo se le paga. */
function medidaDe({ condicion, descanso, horasDelDia, porHoraSoloMinimo }: DeLaPersona) {
  const jornada = horasOrdinariasDelDia(condicion.jornada, condicion.horasSemanales);
  const horasCortas = horasCortasDe({ jornada, descanso }, horasDelDia);
  return { jornada, descanso, horasCortas, porHoraSoloMinimo: horasCortas !== null && porHoraSoloMinimo };
}

/** Cada persona escrita con lo que hace falta de ella para repartir y pagar su día. */
export function armarPersonas(
  escrito: dia.DiaEscrito,
  deFormas: FormasDelDia,
  { condiciones, nombres, registrado, conceptos, descansos, porHoraSoloMinimo = false }: PersonasLeidas,
): PersonaDelDia[] {
  const horasDelDia = centesimas(escrito.horasDelDiaCorto ?? null);
  return escrito.personas.map((persona) => {
    const condicion = condiciones.get(persona.trabajadorId)!;
    const descanso = descansos.get(persona.trabajadorId) ?? 'no';
    return {
      ...medidaDe({ condicion, descanso, horasDelDia, porHoraSoloMinimo }),
      trabajadorId: persona.trabajadorId,
      nombre: nombres.get(persona.trabajadorId)?.nombre ?? '',
      situacion: persona.situacion,
      medioDia: persona.medioDia,
      causa: persona.causaDelDiaIncompleto,
      horas: centesimas(persona.horas),
      horasExtra: centesimas(persona.horasExtra),
      horasExtraYaAnotadas: registrado.get(persona.trabajadorId)?.horasExtra ?? 0,
      tipoDePago: condicion.tipoDePago,
      conceptoDelJornal: condicion.conceptoPorDiaId ?? conceptos.jornal,
      renglones: renglonesDe(persona.ref, escrito, deFormas),
    };
  });
}
