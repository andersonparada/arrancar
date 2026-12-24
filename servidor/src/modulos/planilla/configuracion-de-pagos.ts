import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Los ajustes de los pagos (`docs/modulos/diseno-planilla.md` §10.4, PL-9); solo en los niveles empresa e instalación. */
export const configuracionDePagos: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.pagos.dias_de_cuenta_reciente',
    requiereModulo: 'bancos',
    descripcion:
      'Al transferir, avisa si la cuenta bancaria de la persona se cambió hace menos de estos días (aviso antifraude; no bloquea).',
    esquema: z.number().int().min(1).max(365),
    predeterminado: 30,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.retiros.tope',
    requiereModulo: 'bancos',
    descripcion:
      'Hasta cuánto se puede retirar en efectivo: por_pagar (lo retirado no pasa de lo aprobado y pendiente de pago, menos lo que aún no se reparte de otros retiros abiertos) o sin_tope (para quien saca el efectivo antes de aprobar).',
    esquema: z.enum(['por_pagar', 'sin_tope']),
    predeterminado: 'por_pagar',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.pagos.permitir_cobro_al_custodio',
    requiereModulo: 'bancos',
    descripcion:
      'Si el faltante de un retiro se puede cobrar al custodio como cuenta por cobrar a su tercero (por omisión sí). Con «no», el faltante solo se registra como pérdida no deducible. El cobro nunca se descuenta solo del salario: si el custodio es trabajador, el descuento va por las deducciones, con los topes del Código de Trabajo (arts. 97 y 99).',
    esquema: z.boolean(),
    predeterminado: true,
    // Apaga un control sobre el dinero de un retiro: es de cada empresa, con motivo y rastro (SOP-1b).
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.retiros.separacion_de_funciones',
    requiereModulo: 'bancos',
    descripcion:
      'Qué pasa si el custodio, o quien abrió el retiro con nota de débito, liquida con faltante o anula ese retiro: bloquear (no se permite) o avisar (se permite con aviso, motivo y rastro). Si el banco exige aprobación para el retiro, siempre se bloquea.',
    esquema: z.enum(['bloquear', 'avisar']),
    predeterminado: 'bloquear',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.retiros.dias_para_aviso',
    requiereModulo: 'bancos',
    descripcion:
      'Días que un retiro de efectivo puede seguir abierto antes de resaltarse en «Sueldos pagados y por pagar» y de avisarse en la contingencia laboral como salario retirado sin entregar. De 1 a 15; 15 es el tope legal de la quincena (CT art. 92).',
    esquema: z.number().int().min(1).max(15),
    predeterminado: 3,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
];
