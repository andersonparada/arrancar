import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const BASES = ['literal', 'total_con_piso'] as const;
const COMBINACIONES = ['adicional', 'excluyentes'] as const;
const ROTULOS = ['generico', 'concepto'] as const;

/**
 * Los ajustes de los embargos (`docs/modulos/diseno-planilla.md` §23.3, PL-8). La empresa elige entre lo que la
 * instalación permite; si su valor queda fuera de la lista, Planilla usa el de la instalación y avisa en la planilla.
 * Cambiarlos cambia cuánto se retiene a una persona: todos son auditados.
 */
export const configuracionDeEmbargos: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.embargos.base',
    descripcion:
      'Sobre qué se calcula el límite de un embargo común: literal (hasta el 35 % de la base embargable aunque el neto quede bajo el mínimo, art. 96 e) o total_con_piso (el 35 % sin bajar al trabajador del salario mínimo).',
    esquema: z.enum(BASES),
    predeterminado: 'literal',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.combinacion',
    descripcion:
      'Qué pasa cuando hay embargo por alimentos y otros embargos: adicional (alimentos primero y los comunes con un porcentaje adicional, con un tope total) o excluyentes (con alimentos no se aplica otro embargo).',
    esquema: z.enum(COMBINACIONES),
    predeterminado: 'adicional',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.rotulo_en_boleta',
    descripcion:
      'Cómo se rotula un embargo en la boleta que se entrega al trabajador: generico («Embargo judicial» para todos, sin la clase) o concepto (el nombre del concepto, solo para quien tiene permiso de ver embargos). No cambia recibos ya cerrados.',
    esquema: z.enum(ROTULOS),
    predeterminado: 'generico',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.freno_por_alimentos_posteriores',
    descripcion:
      'Cuándo una orden de alimentos que llega después frena lo ya retenido de un embargo común: según lo que diga su oficio o siempre.',
    esquema: z.enum(['segun_la_orden', 'siempre']),
    predeterminado: 'segun_la_orden',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.dias_para_resolver_disputa',
    descripcion:
      'Días calendario desde que se aprueba la planilla para resolver lo retenido que no se puede entregar. Pasado el plazo solo se resalta; no suelta dinero.',
    esquema: z.number().int().min(1).max(60),
    predeterminado: 5,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.separacion_al_pagar',
    descripcion:
      'Qué pasa si quien paga lo retenido de un embargo registró la orden, aprobó la planilla o puso a quién se entrega: bloquear o permitirlo con un motivo (avisar).',
    esquema: z.enum(['bloquear', 'avisar']),
    predeterminado: 'bloquear',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.bases_permitidas',
    descripcion: 'El tope de la instalación: qué valores de la base de los embargos puede elegir una empresa.',
    esquema: z.array(z.enum(BASES)).min(1),
    predeterminado: [...BASES],
    niveles: ['instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.embargos.combinaciones_permitidas',
    descripcion:
      'El tope de la instalación: qué combinaciones de embargos puede elegir una empresa. «Excluyentes» retiene menos de lo que ordena el juzgado y solo la habilita Soporte.',
    esquema: z.array(z.enum(COMBINACIONES)).min(1),
    predeterminado: ['adicional'],
    niveles: ['instalacion'],
    publica: false,
    auditada: true,
  }),
];
