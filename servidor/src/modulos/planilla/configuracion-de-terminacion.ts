import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/**
 * Qué hace la terminación de la relación con quien tiene registrado un embarazo o una lactancia, y cómo se propone el fin
 * de la lactancia (`docs/modulos/diseno-planilla.md` §34 y la decisión del representante del 2026-12-16). Todas son
 * auditadas: cambian un control legal. Lo que **no** es configurable: los permisos, la tabla aparte y su seguridad, la
 * respuesta genérica que no dice la causa, la auditoría y la casilla general de la terminación.
 */
export const configuracionDeTerminacion: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.terminacion.inamovilidad_sin_autorizacion',
    descripcion:
      'Qué hace la terminación cuando despide a una persona con protección registrada contra el despido (CT arts. 151 c y 153) sin autorización judicial anotada: rechazarla (predeterminado: el despido sería nulo y obliga a reinstalar y a pagar los salarios caídos) o dejarla pasar con un aviso. La respuesta nunca dice la causa.',
    esquema: z.enum(['rechazar', 'avisar']),
    predeterminado: 'rechazar',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.terminacion.inamovilidad_fin_de_plazo',
    descripcion:
      'Qué hace la terminación por fin de plazo u obra con una persona con protección registrada: dejarla pasar con un aviso destacado (predeterminado; la certeza legal es baja) o rechazarla.',
    esquema: z.enum(['avisar', 'rechazar']),
    predeterminado: 'avisar',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.terminacion.exigir_constancia_de_renuncia',
    descripcion:
      'Si toda renuncia y todo mutuo acuerdo exigen confirmar que constan por escrito y son voluntarios. Se pide a todas las personas, nunca a algunas: pedirla solo a las protegidas delataría el dato.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.terminacion.exigir_ratificacion_de_renuncia',
    descripcion:
      'Si toda renuncia y todo mutuo acuerdo exigen anotar su ratificación ante la Inspección General de Trabajo (fecha y número de acta). La ley no la exige, pero es la mejor prueba de que la renuncia fue libre. Se aplica a todas las renuncias y acuerdos, nunca persona por persona.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: NIVELES,
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.lactancia.meses_propuestos',
    descripcion:
      'Meses de lactancia con que se propone el fin de la protección desde que la madre regresa a sus labores (parto más 54 días de descanso), si la empresa los alarga (por ejemplo, por un pacto colectivo). Nunca baja de la cifra de la ley (CT art. 153), que Soporte mantiene como parámetro con vigencia; con 0 se usa solo la de la ley.',
    esquema: z.number().int().min(0).max(36),
    predeterminado: 0,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
];
