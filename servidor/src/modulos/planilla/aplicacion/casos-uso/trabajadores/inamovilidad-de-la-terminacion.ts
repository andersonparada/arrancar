import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeFin } from '../../../dominio/datos-de-relacion.js';
import {
  ConstanciaDeRenunciaRequerida,
  RatificacionDeRenunciaRequerida,
  TerminacionConProteccionRegistrada,
  type IntentoDeTerminacionRechazado,
} from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import {
  pideConstanciaDeRenuncia,
  pideRatificacionDeRenuncia,
  veredictoDeLaPersona,
  type ReglasDeTerminacion,
} from '../../../dominio/inamovilidad-al-terminar.js';
import type { ProteccionEnFecha } from '../../puertos/puertos-de-proteccion-de-maternidad.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/** El aviso genérico de una terminación de persona con protección registrada: no dice cuál ni por qué (CT arts. 151, 209, 223 y 380). */
export const AVISO_DE_PROTECCION_REGISTRADA = 'terminacion_con_proteccion_registrada';

/** Quién termina y por qué causa. `ratificada` dice si trae la ratificación de su renuncia (solo la terminación individual la lleva). */
export interface PersonaATerminar {
  trabajadorId: string;
  causa: CausaDeFin;
  ratificada?: boolean;
  /** Su renuncia o acuerdo consta por escrito (la confirmación de esa persona, además de la casilla general). */
  consta?: boolean;
  /** La relación que se termina: la autorización judicial solo vale si es de un registro de esa relación. */
  relacionId: string | null;
}

/** Lo que la terminación hace con la protección de una persona: dejar el rastro y, si corresponde, el aviso genérico. */
export interface ProteccionAlTerminar {
  /** Las protecciones que regían al terminar: su identificador va en la auditoría `cerrar` de `planilla.embarazo-y-lactancia`. */
  proteccionIds: string[];
  autorizada: boolean;
  conAviso: boolean;
}

/**
 * Aplica a la terminación, individual o en lote, la regla de las personas con protección registrada
 * (`dominio/inamovilidad-al-terminar.ts`). Pregunta a la base solo «qué protecciones rigen y si ya tienen autorización»
 * (`ConsultaDeProteccionDeMaternidad`), sin abrir la tabla, y responde siempre con el mismo texto genérico.
 *
 * Va en dos tiempos para no servir de oráculo (H3): `revisarCasillas` antes de tocar nada y `decidir` **al final**, cuando
 * todo lo demás de todas las personas ya pasó, justo antes de confirmar la transacción.
 */
export class InamovilidadDeLaTerminacion {
  constructor(private readonly dependencias: Pick<DependenciasDeTrabajadores, 'politica' | 'proteccion'>) {}

  /**
   * Las casillas y la ratificación de las renuncias y los acuerdos, que se piden a todas las personas tengan o no protección.
   * @returns las reglas de la empresa, para `decidir`.
   * @throws ConstanciaDeRenunciaRequerida si hay renuncia o mutuo acuerdo y no se confirmó que constan por escrito y son voluntarios.
   * @throws RatificacionDeRenunciaRequerida si la empresa exige la ratificación y alguna renuncia o acuerdo no la trae.
   */
  async revisarCasillas(
    operador: Operador,
    entrada: { personas: PersonaATerminar[]; confirmoRenunciaEscritaYVoluntaria?: boolean },
  ): Promise<ReglasDeTerminacion> {
    const { personas } = entrada;
    const reglas = await this.dependencias.politica.reglasDeTerminacion(operador);
    const sinConstancia = personas
      .filter(({ causa, consta }) => pideConstanciaDeRenuncia(causa, reglas) && consta !== true)
      .map(({ trabajadorId }) => trabajadorId);
    if (sinConstancia.length > 0 && entrada.confirmoRenunciaEscritaYVoluntaria !== true) {
      throw new ConstanciaDeRenunciaRequerida(sinConstancia);
    }
    if (personas.some(({ causa, ratificada }) => pideRatificacionDeRenuncia(causa, reglas) && ratificada !== true)) {
      throw new RatificacionDeRenunciaRequerida();
    }
    return reglas;
  }

  /**
   * Decide qué pasa con las personas que tienen una protección registrada. Las personas deben haberse comprobado ya con la
   * seguridad por filas. Se llama al final de la terminación.
   * @returns por persona protegida, lo que debe dejar la terminación.
   * @throws TerminacionConProteccionRegistrada con la lista de personas, sin la causa ni si el motivo es la fecha de la autorización.
   */
  async decidir(
    operador: Operador,
    entrada: { personas: PersonaATerminar[]; fechaDeFin: string; reglas: ReglasDeTerminacion },
  ): Promise<Map<string, ProteccionAlTerminar>> {
    const { personas, fechaDeFin, reglas } = entrada;
    const conRelacion = personas.filter(({ relacionId }) => relacionId !== null);
    const rigen = await this.dependencias.proteccion.protegidasEn({
      trabajadorIds: conRelacion.map(({ trabajadorId }) => trabajadorId),
      relacionIds: conRelacion.map(({ relacionId }) => relacionId as string),
      fecha: fechaDeFin,
    });
    return decidir({ personas, rigen, reglas, fechaDeFin });
  }
}

/** Lo que decide la regla de las personas protegidas, antes de levantar el error. */
interface Veredictos {
  decisiones: Map<string, ProteccionAlTerminar>;
  rechazadas: IntentoDeTerminacionRechazado[];
}

/** @throws TerminacionConProteccionRegistrada */
function decidir(datos: {
  personas: PersonaATerminar[];
  rigen: ProteccionEnFecha[];
  reglas: ReglasDeTerminacion;
  fechaDeFin: string;
}): Map<string, ProteccionAlTerminar> {
  const veredictos: Veredictos = { decisiones: new Map(), rechazadas: [] };
  for (const persona of datos.personas) {
    const delTrabajador = datos.rigen.filter(({ trabajadorId }) => trabajadorId === persona.trabajadorId);
    if (delTrabajador.length > 0) decidirPersona({ ...datos, persona, delTrabajador }, veredictos);
  }
  if (veredictos.rechazadas.length > 0) {
    throw new TerminacionConProteccionRegistrada(idsDe(veredictos.rechazadas), veredictos.rechazadas);
  }
  return veredictos.decisiones;
}

function decidirPersona(
  datos: {
    persona: PersonaATerminar;
    delTrabajador: ProteccionEnFecha[];
    reglas: ReglasDeTerminacion;
    fechaDeFin: string;
  },
  veredictos: Veredictos,
): void {
  const { persona, delTrabajador, reglas, fechaDeFin } = datos;
  const { trabajadorId, causa } = persona;
  const veredicto = veredictoDeLaPersona({ causa, registros: delTrabajador }, reglas);
  const autorizada = delTrabajador.some((proteccion) => proteccion.autorizada && !proteccion.autorizacionPosterior);
  const intentos = delTrabajador.map(({ proteccionId }) => ({ proteccionId, trabajadorId, causa, fechaDeFin }));
  if (veredicto === 'rechazar' || veredicto === 'anterior_a_la_autorizacion') veredictos.rechazadas.push(...intentos);
  veredictos.decisiones.set(trabajadorId, {
    proteccionIds: delTrabajador.map((proteccion) => proteccion.proteccionId),
    autorizada,
    conAviso: veredicto === 'avisar',
  });
}

const idsDe = (intentos: IntentoDeTerminacionRechazado[]): string[] => [
  ...new Set(intentos.map(({ trabajadorId }) => trabajadorId)),
];
