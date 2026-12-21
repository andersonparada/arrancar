import { avisosDeContrato, esPosibleContratoIndefinido } from '../../../dominio/avisos-de-contrato.js';
import { avisosDeTrabajador } from '../../../dominio/avisos-de-trabajador.js';
import type { AvisoDeContingencia } from '../../../dominio/contingencia-laboral.js';
import {
  avisoDelFiniquitoPendiente,
  mesesDesdeElFin,
  MESES_DE_POSIBLE_PRESCRIPCION,
} from '../../../dominio/finiquito-pendiente.js';
import { relacionSinActividad } from '../../../dominio/relacion-sin-actividad.js';
import { avisosDeLaTerminacion } from '../../avisos-de-la-liquidacion.js';
import type {
  ContextoDeHallazgos,
  Hallazgo,
  PersonaDeContingencia,
  RelacionDeContingencia,
} from './hechos-de-contingencia.js';
import { TEXTO_DE_LIQUIDACION_FUERA, TEXTO_DEL_MARGEN, textoDe } from './textos-de-contingencia.js';

/** Los avisos del contrato que entran en la contingencia (los marcados con * en §23.7.6). */
const DEL_CONTRATO = new Set<string>([
  'posible_contrato_indefinido',
  'contrato_verbal_no_permitido',
  'antiguedad_por_revisar',
]);

function hallazgo(aviso: AvisoDeContingencia, persona: PersonaDeContingencia, desde: string | null): Hallazgo {
  return { avisos: [aviso], trabajador: persona.nombre, desde, detalle: textoDe(aviso) };
}

/** Los avisos que la ficha ya calcula del contrato de la relación vigente: son los mismos de `avisosDeContrato`. */
function delContrato(persona: PersonaDeContingencia, contexto: ContextoDeHallazgos): Hallazgo[] {
  const vigente = persona.relaciones.find(({ fechaDeFin }) => fechaDeFin === null);
  if (vigente === undefined) return [];
  const { relaciones, condiciones } = persona;
  const avisos = avisosDeContrato(
    { relaciones, condiciones },
    { hoy: contexto.corte, diasMaxContratoVerbal: contexto.diasMaxContratoVerbal },
  );
  return avisos
    .filter((aviso) => DEL_CONTRATO.has(aviso))
    .map((aviso) => hallazgo(aviso as AvisoDeContingencia, persona, vigente.fechaDeInicio));
}

/** `relacion_vencida` (de la ficha) y `relacion_sin_actividad` (la relación abierta entre cosechas, D22-9). */
function delPlazoAbierto(persona: PersonaDeContingencia, contexto: ContextoDeHallazgos): Hallazgo[] {
  const vigente = persona.relaciones.find(({ fechaDeFin }) => fechaDeFin === null);
  if (vigente === undefined) return [];
  const resultado: Hallazgo[] = [];
  if (avisosDeTrabajador(persona, persona.relaciones, contexto.corte).includes('relacion_vencida')) {
    resultado.push(hallazgo('relacion_vencida', persona, vigente.fechaDeFinEstimada));
  }
  const sinActividad = relacionSinActividad(
    {
      tipoDePago: vigente.tipoDePago ?? 'sueldo',
      fechaDeInicio: vigente.fechaDeInicio,
      ultimaNovedad: vigente.ultimaNovedad,
    },
    { hoy: contexto.corte, diasSinActividad: contexto.politica.diasSinActividad },
  );
  if (sinActividad)
    resultado.push(hallazgo('relacion_sin_actividad', persona, vigente.ultimaNovedad ?? vigente.fechaDeInicio));
  return resultado;
}

/** Los avisos de cómo terminó cada relación terminada en el período: los mismos de la constancia de liquidación. */
function terminaciones(persona: PersonaDeContingencia, { desde, corte }: ContextoDeHallazgos): Hallazgo[] {
  return persona.relaciones.flatMap((relacion): Hallazgo[] => {
    const { fechaDeFin, causaDeFin } = relacion;
    if (fechaDeFin === null || causaDeFin === null || fechaDeFin < desde || fechaDeFin > corte) return [];
    const avisos = avisosDeLaTerminacion({
      ...relacion,
      fechaDeFin,
      causaDeFin,
      posibleContratoIndefinido: esPosibleContratoIndefinido(relacion),
      esMadre: persona.esMadre,
    });
    if (avisos.length === 0) return [];
    const codigos = avisos.map(({ codigo }) => codigo);
    const detalle = codigos.map((codigo) => textoDe(codigo as AvisoDeContingencia)).join(' ');
    return [{ avisos: codigos, trabajador: persona.nombre, desde: fechaDeFin, detalle }];
  });
}

/** El detalle de una relación terminada sin liquidar: los meses desde el fin, la prescripción y el margen de días. */
function detalleDelFiniquito(relacion: RelacionDeContingencia, contexto: ContextoDeHallazgos): string {
  const aviso =
    relacion.finiquito === 'aprobado_sin_pagar' ? 'finiquito_sin_pagar' : 'relacion_terminada_sin_finiquito';
  const meses = mesesDesdeElFin(relacion.fechaDeFin ?? contexto.corte, contexto.corte);
  const partes = [textoDe(aviso), `Terminó hace ${meses} meses.`];
  if (!contexto.politica.finiquitoHabilitado) partes.push(TEXTO_DE_LIQUIDACION_FUERA);
  if (contexto.politica.diasParaPagarElFiniquito > 0) partes.push(TEXTO_DEL_MARGEN);
  if (meses >= MESES_DE_POSIBLE_PRESCRIPCION) {
    partes.push('Posible prescripción (CT arts. 260 y 264): consulte a su abogado.');
  }
  return partes.join(' ');
}

/** Toda relación terminada hasta el corte que no está liquidada, sin límite por el inicio del período (es una foto al corte). */
function finiquitosPendientes(persona: PersonaDeContingencia, contexto: ContextoDeHallazgos): Hallazgo[] {
  return persona.relaciones.flatMap((relacion): Hallazgo[] => {
    if (relacion.fechaDeFin === null) return [];
    const datos = {
      fechaDeFin: relacion.fechaDeFin,
      diasParaPagar: contexto.politica.diasParaPagarElFiniquito,
      estado: relacion.finiquito,
    };
    const aviso = avisoDelFiniquitoPendiente(datos, contexto.corte);
    if (aviso === null) return [];
    return [
      {
        avisos: [aviso],
        trabajador: persona.nombre,
        desde: relacion.fechaDeFin,
        detalle: detalleDelFiniquito(relacion, contexto),
      },
    ];
  });
}

/** Todo lo que se avisa de las personas con las reglas del dominio (contrato, plazo, terminación y finiquito). */
export function hallazgosDeLasPersonas(personas: PersonaDeContingencia[], contexto: ContextoDeHallazgos): Hallazgo[] {
  return personas.flatMap((persona) => [
    ...delContrato(persona, contexto),
    ...delPlazoAbierto(persona, contexto),
    ...terminaciones(persona, contexto),
    ...finiquitosPendientes(persona, contexto),
  ]);
}
