import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeFin } from '../../../dominio/datos-de-relacion.js';
import {
  ConstanciaDeRenunciaRequerida,
  TerminacionConProteccionRegistrada,
} from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import {
  pideConstanciaDeRenuncia,
  veredictoDeInamovilidad,
  type ReglasDeTerminacion,
} from '../../../dominio/inamovilidad-al-terminar.js';
import type { ProteccionEnFecha } from '../../puertos/puertos-de-proteccion-de-maternidad.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/** El aviso genérico de una terminación de persona con protección registrada: no dice cuál ni por qué (CT arts. 151, 209, 223 y 380). */
export const AVISO_DE_PROTECCION_REGISTRADA = 'terminacion_con_proteccion_registrada';

/** Quién termina y por qué causa. */
export interface PersonaATerminar {
  trabajadorId: string;
  causa: CausaDeFin;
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
 */
export class InamovilidadDeLaTerminacion {
  constructor(private readonly dependencias: Pick<DependenciasDeTrabajadores, 'politica' | 'proteccion'>) {}

  /**
   * Revisa la casilla de renuncia (de todas las personas) y la protección registrada. Las personas deben haberse
   * comprobado ya con la seguridad por filas.
   * @returns por persona protegida, lo que debe dejar la terminación.
   * @throws ConstanciaDeRenunciaRequerida si hay renuncia o mutuo acuerdo y no se confirmó que constan por escrito y son voluntarios.
   * @throws TerminacionConProteccionRegistrada con la lista de personas, sin la causa.
   */
  async revisar(
    operador: Operador,
    entrada: { personas: PersonaATerminar[]; fechaDeFin: string; confirmoRenunciaEscritaYVoluntaria?: boolean },
  ): Promise<Map<string, ProteccionAlTerminar>> {
    const { personas, fechaDeFin } = entrada;
    const reglas = await this.dependencias.politica.reglasDeTerminacion(operador);
    const pideLaCasilla = personas.some(({ causa }) => pideConstanciaDeRenuncia(causa, reglas));
    if (pideLaCasilla && entrada.confirmoRenunciaEscritaYVoluntaria !== true) throw new ConstanciaDeRenunciaRequerida();
    const rigen = await this.dependencias.proteccion.protegidasEn(
      personas.map(({ trabajadorId }) => trabajadorId),
      fechaDeFin,
    );
    return decidir(personas, rigen, reglas);
  }
}

/** @throws TerminacionConProteccionRegistrada */
function decidir(
  personas: PersonaATerminar[],
  rigen: ProteccionEnFecha[],
  reglas: ReglasDeTerminacion,
): Map<string, ProteccionAlTerminar> {
  const decisiones = new Map<string, ProteccionAlTerminar>();
  const rechazadas: string[] = [];
  for (const { trabajadorId, causa } of personas) {
    const delTrabajador = rigen.filter((proteccion) => proteccion.trabajadorId === trabajadorId);
    if (delTrabajador.length === 0) continue;
    const autorizada = delTrabajador.some((proteccion) => proteccion.autorizada);
    const veredicto = veredictoDeInamovilidad({ causa, protegida: true, autorizada }, reglas);
    if (veredicto === 'rechazar') rechazadas.push(trabajadorId);
    decisiones.set(trabajadorId, {
      proteccionIds: delTrabajador.map((proteccion) => proteccion.proteccionId),
      autorizada,
      conAviso: veredicto === 'avisar',
    });
  }
  if (rechazadas.length > 0) throw new TerminacionConProteccionRegistrada(rechazadas);
  return decisiones;
}
