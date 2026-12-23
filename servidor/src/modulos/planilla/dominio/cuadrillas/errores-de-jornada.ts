import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class JornadaInvalida extends DatoInvalido {
  readonly codigo = 'jornada_invalida';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

export class JornadaEnFechaFutura extends DatoInvalido {
  readonly codigo = 'jornada_en_fecha_futura';

  constructor() {
    super('No se anotan jornadas de días que todavía no llegan.', { campo: 'fecha' });
  }
}

export class JornadaEnOtraLocalidad extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornada_en_otra_localidad';

  constructor() {
    super('La empresa solo permite anotar la jornada en la localidad base de la cuadrilla.');
  }
}

export class JornadaDeContratista extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornada_de_contratista';

  constructor() {
    super('La jornada de un contratista no se reparte: se revisa contra su factura.');
  }
}

export class JornadaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornada_anulada';

  constructor() {
    super('La jornada de la cuadrilla está anulada y no cambia: registre otra.');
  }
}

export class JornadaEnPlanillaCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornada_en_planilla_cerrada';

  constructor() {
    super('La jornada ya se pagó en una planilla aprobada y no se puede cambiar.');
  }
}

export class JornadaEnPlanillaCalculada extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornada_en_planilla_calculada';

  constructor() {
    super('La jornada ya está en una planilla calculada: vuélvala a borrador, corrija y vuelva a calcular.');
  }
}

export class RepartoCambiado extends ReglaDeNegocioInfringida {
  readonly codigo = 'reparto_cambiado';

  constructor() {
    super('La jornada o la ficha de alguna persona cambió mientras usted la llenaba: vuelva a abrirla.');
  }
}

export class RepartoFueraDeAlcance extends ReglaDeNegocioInfringida {
  readonly codigo = 'reparto_fuera_de_alcance';

  constructor() {
    super('En el reparto anterior hay personas que usted no ve: pida que lo corrija alguien con acceso a todas.');
  }
}

export class RepartoNoCuadra extends DatoInvalido {
  readonly codigo = 'reparto_no_cuadra';

  constructor(detalles: unknown) {
    super('El reparto no cuadra con la jornada: revise las personas, los jornales y las unidades.', detalles);
  }
}

/** Los errores del reparto que nombran a personas: `detalles.personas` trae sus nombres. */
abstract class ErrorConPersonas extends DatoInvalido {
  constructor(mensaje: string, personas: string[]) {
    super(`${mensaje} ${personas.join(', ')}.`, { campo: 'asistentes', personas });
  }
}

export class AsistenteSinTareas extends ErrorConPersonas {
  readonly codigo = 'asistente_sin_tareas';

  constructor(personas: string[]) {
    super('Cobra por tarea y no tiene unidades anotadas, así que no habría qué pagarle:', personas);
  }
}

export class AsistenteYaRegistrado extends ErrorConPersonas {
  readonly codigo = 'asistente_ya_registrado';

  constructor(personas: string[]) {
    super('Ya tiene ese día completo en otra jornada o novedad:', personas);
  }
}

export class AsistenteDeOtroGrupo extends ErrorConPersonas {
  readonly codigo = 'asistente_de_otro_grupo';

  constructor(personas: string[]) {
    super('Es de otro grupo de pago que la cuadrilla:', personas);
  }
}

export class UnidadSinTarifa extends ErrorConPersonas {
  readonly codigo = 'unidad_sin_tarifa';

  constructor(personas: string[]) {
    super('No hay tarifa para pagarle las unidades (ni en su condición ni en el concepto):', personas);
  }
}

export class AsistentesSinCondicion extends ErrorConPersonas {
  readonly codigo = 'trabajador_sin_condicion_en_la_fecha';

  constructor(personas: string[]) {
    super('No tiene relación vigente ese día, o usted no la ve (revise su ficha o quítela del reparto):', personas);
  }
}

export class PrimerDiaInvalido extends DatoInvalido {
  readonly codigo = 'primer_dia_invalido';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

export class MotivoDelPrimerDiaRequerido extends DatoInvalido {
  readonly codigo = 'motivo_del_primer_dia_requerido';

  constructor(campo: string) {
    super('Escriba por qué empezó antes del día de la jornada (de 10 a 300 letras).', { campo });
  }
}

export class JornadasAnterioresSinRepartir extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornadas_anteriores_sin_repartir';

  constructor(fechas: string[], sinVer: number) {
    const ocultas = sinVer > 0 ? ` Hay ${sinVer} de localidades que usted no ve.` : '';
    const vistas = fechas.length > 0 ? ` (${fechas.join(', ')})` : '';
    super(
      `La cuadrilla tiene jornadas anteriores sin repartir${vistas}: repártalas primero, porque quien se dé de alta hoy ya no podría ponerse en ellas.${ocultas}`,
      { fechas, fueraDeSuAlcance: sinVer },
    );
  }
}

/** Lo que viaja en `detalles` para poder ir a resolverlo. */
export interface JornadaQueDetiene {
  jornadaId: string;
  cuadrilla: string;
  fecha: string;
  personas: number;
}

/** Solo nombre, fecha y número de personas (y el id para ir a resolverlo): nunca identidades, montos ni localidad. */
const listaDe = (jornadas: JornadaQueDetiene[]) => ({
  jornadas: jornadas
    .slice(0, 50)
    .map(({ jornadaId, cuadrilla, fecha, personas }) => ({ jornadaId, cuadrilla, fecha, personas })),
});

/** Qué hacer con quien no se ha identificado: nunca bajar la cantidad sin anotar a los demás. */
const SIN_IDENTIFICAR =
  'Si falta identificar a alguien, corrija la jornada a las personas identificadas y anote otra, de la misma cuadrilla y fecha, con las que faltan.';

const MENSAJES_SIN_REPARTIR = {
  bloquear: `Hay jornadas de cuadrilla sin repartir: esas personas trabajaron y no cobrarían. Repártalas y vuelva a calcular. ${SIN_IDENTIFICAR} La planilla sigue detenida hasta repartirla, o hasta que la empresa cambie la configuración, con un motivo.`,
  avisar: `Estas personas trabajaron y no cobrarán en esta planilla. Repártalas y páguelas en una complementaria dentro del plazo de pago. ${SIN_IDENTIFICAR} Para aprobar así, escriba el motivo (de 10 a 300 letras).`,
};

export class JornadasSinRepartir extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornadas_sin_repartir';

  constructor(jornadas: JornadaQueDetiene[], alAprobar: keyof typeof MENSAJES_SIN_REPARTIR) {
    super(MENSAJES_SIN_REPARTIR[alAprobar], {
      ...listaDe(jornadas),
      ...(alAprobar === 'avisar' ? { campo: 'motivoJornadasSinRepartir' } : {}),
    });
  }
}

export class RepartoSinCalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'reparto_sin_calcular';

  constructor(jornadas: JornadaQueDetiene[]) {
    super(
      'Los recibos no dicen lo que se repartió: vuelva a calcular la planilla. Si siguen saliendo, corrija el reparto: la persona cambió de grupo o terminó su relación.',
      listaDe(jornadas),
    );
  }
}
