import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/**
 * Cómo el finiquito trata los descuentos programados (`docs/modulos/diseno-planilla.md` §23.5 y §37.6, PL-8f). Que los
 * embargos corran según la orden, sus topes y su prelación, que la indemnización no se compense y el límite del art. 96
 * para los préstamos de terceros son ley y no se configuran. Cambiar cualquiera de estas cinco claves cambia lo que se
 * le retiene a una persona al liquidarla: todas son auditadas.
 */
export const configuracionDeDescuentosDelFiniquito: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.finiquito.saldo_de_anticipos',
    descripcion:
      'Qué se hace con el saldo de un anticipo o de una deuda con el patrono al liquidar: descontar (el saldo del anticipo, después de los embargos y hasta lo disponible; la deuda con el patrono, hasta la parte embargable; CT art. 99) o conservar (queda vigente para la próxima temporada, con aviso; sirve a fincas que recontratan a su personal). Lo que no alcance queda vigente y nunca se condona solo.',
    esquema: z.enum(['descontar', 'conservar']),
    predeterminado: 'descontar',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.finiquito.anticipo_contra_aguinaldo_y_bono14',
    descripcion:
      'Si el saldo de un anticipo puede tomar el aguinaldo y el Bono 14 proporcionales: con_autorizacion (solo con la autorización escrita del trabajador guardada) o nunca. Mientras no exista el registro de esa autorización se comporta como nunca. La indemnización nunca responde por un anticipo.',
    esquema: z.enum(['con_autorizacion', 'nunca']),
    predeterminado: 'con_autorizacion',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.finiquito.limite_de_voluntarios_pct',
    descripcion:
      'Porcentaje de las vacaciones compensadas y lo salarial del finiquito que pueden tomar los préstamos de terceros, los descuentos voluntarios y la deuda con el patrono (el límite rige también para ella). Sin valor rige el porcentaje del embargo común (CT art. 96); un valor mayor que ese tope no se usa.',
    esquema: z.number().gt(0).max(100).multipleOf(0.0001).nullable(),
    predeterminado: null,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.al_terminar_la_relacion',
    descripcion:
      'Qué pasa con un embargo vigente al aprobar el finiquito: conservar (queda vigente hasta que el juzgado lo levante; terminarlo solo no libera al patrono) o terminar (se termina con el motivo «fin de la relación» y su auditoría; anular el finiquito lo reabre).',
    esquema: z.enum(['conservar', 'terminar']),
    predeterminado: 'conservar',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.dias_para_salario_equivalente',
    descripcion:
      'Cuántos días hacia atrás se mira lo ordinario devengado por quien cobra a destajo o por tarea para saber si gana el salario mínimo o menos (CT art. 96 a) y decidir si procede un embargo común en el finiquito. Si el último período es más corto, se usa ese período. Sin datos para calcularlo se retiene según la orden y sale un aviso.',
    esquema: z.number().int().min(1).max(366),
    predeterminado: 30,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
];
