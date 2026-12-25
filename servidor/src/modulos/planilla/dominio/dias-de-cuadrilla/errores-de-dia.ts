import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Algo del día que impide guardarlo; el código dice qué y el mensaje lo entiende quien anota en el campo. */
export class DiaNoSePuedeGuardar extends ReglaDeNegocioInfringida {
  constructor(
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export const diaInvalido = (mensaje: string) => new DiaNoSePuedeGuardar('dia_invalido', mensaje);

export const personaSinCondicion = (nombre: string, fecha: string) =>
  new DiaNoSePuedeGuardar('persona_sin_condicion', `${nombre} no estaba contratado el ${fecha}.`);

export const faltaElLugar = (labor: string) =>
  new DiaNoSePuedeGuardar('falta_el_lugar', `Falta decir dónde se hizo ${labor}.`);

export const laborQueNoEsDeCampo = (labor: string) =>
  new DiaNoSePuedeGuardar(
    'labor_no_es_de_campo',
    `«${labor}» no se anota en una siembra. Déjela como trabajo general.`,
  );

export const cultivosApagado = () =>
  new DiaNoSePuedeGuardar(
    'cultivos_apagado',
    'Esta labor es de una siembra y Cultivos está apagado. Actívelo para corregirla.',
  );

export const cuadrillaConJornada = () =>
  new DiaNoSePuedeGuardar(
    'cuadrilla_con_jornada',
    'Esa cuadrilla ya tiene gente anotada ese día en «Contratistas y gente sin nombre». Pida a la oficina que lo revise.',
  );

export interface AnotacionPrevia {
  /** Nulo si quien guarda no puede ver ese día: no se dice quién ni cuándo. */
  quien: string | null;
  hora: string | null;
}

export const diaYaAnotado = ({ quien, hora }: AnotacionPrevia) =>
  new DiaNoSePuedeGuardar(
    'dia_ya_anotado',
    quien && hora
      ? `Ese día ya lo anotó ${quien} (${hora}). Ábralo para corregirlo.`
      : 'Esa cuadrilla ya tiene anotado ese día. Pida ayuda a la oficina.',
  );

/** Nunca dice dónde está lo demás. */
export function personaConMasDeUnDia(nombre: string, yaTiene: number): DiaNoSePuedeGuardar {
  const lleva = yaTiene === 5000 ? 'medio día' : yaTiene >= 10_000 ? 'un día' : 'parte del día';
  const cabe = yaTiene >= 10_000 ? 'Ya no cabe más.' : 'Aquí solo cabe lo que falta.';
  return new DiaNoSePuedeGuardar(
    'persona_con_mas_de_un_dia',
    `${nombre} ya tiene ${lleva} anotado ese día. ${yaTiene === 5000 ? 'Aquí solo cabe otro medio.' : cabe}`,
  );
}

export const diaAnulado = () => new DiaNoSePuedeGuardar('dia_no_editable', 'Ese día ya está anulado.');

export const diaCambiado = () =>
  new DiaNoSePuedeGuardar(
    'dia_cambiado',
    'Alguien cambió este día mientras usted lo corregía. Lo suyo sigue aquí: ábralo de nuevo y compare.',
  );

export const diaFueraDeAlcance = () =>
  new DiaNoSePuedeGuardar(
    'dia_fuera_de_alcance',
    'Este día tiene personas que usted no puede ver. Pida que lo corrija alguien con acceso a su grupo.',
  );

export interface PlanillaQueLaTomo {
  desde: string;
  hasta: string;
  estado: string;
}

const enDiaMesAnio = (fecha: string) => fecha.split('-').reverse().join('/');

export const personaEnPlanilla = (nombre: string, { desde, hasta, estado }: PlanillaQueLaTomo) => {
  const salida =
    estado === 'calculada'
      ? 'La oficina debe devolver la planilla a borrador para corregirlo.'
      : 'Se corrige en una planilla complementaria.';
  return new DiaNoSePuedeGuardar(
    'persona_en_planilla',
    `${nombre} ya está en la planilla del ${enDiaMesAnio(desde)} al ${enDiaMesAnio(hasta)}. ${salida}`,
  );
};

export const motivoDeCorreccionRequerido = (porque: 'otra_persona' | 'planilla_calculada') =>
  new DiaNoSePuedeGuardar(
    'motivo_de_correccion_requerido',
    porque === 'otra_persona'
      ? 'Este día lo anotó otra persona. Escriba por qué lo cambia.'
      : 'La planilla de esa fecha ya está calculada: escriba por qué cambia el día.',
  );

export const revisionYaAtendida = () =>
  new DiaNoSePuedeGuardar('revision_ya_atendida', 'Esto ya lo atendió alguien: abra el día y revise.');

export const noSePagaComoExtra = (motivo: string) =>
  new DiaNoSePuedeGuardar('revision_no_se_paga_como_extra', `${motivo} Elija «Se pagó aparte».`);

export const noSePagaConRecargo = (motivo: string) =>
  new DiaNoSePuedeGuardar('revision_no_se_paga_con_recargo', motivo);

export const novedadNoSirveParaLaRevision = (nombre: string) =>
  new DiaNoSePuedeGuardar(
    'novedad_no_sirve_para_la_revision',
    `Esa novedad no sirve: debe ser un monto vigente de ${nombre}, anotado a mano, que no pague otra revisión.`,
  );

export const sinTrabajoNoAplica = (mensaje: string) => new DiaNoSePuedeGuardar('sin_trabajo_no_aplica', mensaje);

export const sinMinimoParaElDia = () =>
  new DiaNoSePuedeGuardar(
    'sin_minimo_para_la_fecha',
    'No hay salario mínimo cargado para esa fecha y ese departamento: avise a soporte.',
  );
