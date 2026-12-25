import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Los ajustes de los anticipos de salario (`docs/modulos/diseno-planilla.md` §31.3). Cambian un control sobre dinero
 * de la empresa: auditados.
 */
export const configuracionDeAnticipos: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.anticipos.dias_por_pagar_para_avisar',
    descripcion: 'Días que un anticipo puede estar «por pagar» antes de que el reporte lo marque.',
    esquema: z.number().int().min(1).max(60),
    predeterminado: 3,
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.anticipos.separacion_de_funciones',
    descripcion:
      'Qué pasa si quien registró un anticipo o una deuda también lo paga, lo asigna a un retiro, lo entrega, recibe su abono en efectivo, lo condona o lo anula por error; si quien entregó o registró un pago en efectivo también deshace su entrega; si quien registró un abono o una condonación también los anula; y si quien registró un reintegro también lo paga. bloquear: lo hace otra persona, y el tope de un retiro no cuenta los anticipos de quien lo abre ni los del custodio. avisar: se permite con aviso y rastro. Si el banco exige aprobación para el pago o el retiro, siempre se bloquea',
    esquema: z.enum(['bloquear', 'avisar']),
    predeterminado: 'avisar',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.anticipos.tratamiento_de_condonacion',
    descripcion:
      'Qué hace Planilla al condonar un anticipo o una deuda con el patrono: ingreso_afecto_en_planilla (el saldo condonado entra como ingreso afecto a IGSS e ISR en la planilla, con su descuento par) o solo_avisar (queda un pendiente visible para el contador, sin partida).',
    esquema: z.enum(['ingreso_afecto_en_planilla', 'solo_avisar']),
    predeterminado: 'ingreso_afecto_en_planilla',
    niveles: ['empresa', 'instalacion'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.anticipos.tratamiento_de_condonacion_de_danos',
    descripcion:
      'Lo mismo para la deuda por daños o pérdidas que el patrono carga al trabajador (CT art. 62, c y d). Solo avisar (recomendado): no se agrega nada a la planilla y su contador decide.',
    esquema: z.enum(['ingreso_afecto_en_planilla', 'solo_avisar']),
    predeterminado: 'solo_avisar',
    niveles: ['empresa', 'instalacion'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.anticipos.vales_del_periodo',
    descripcion:
      'Si se aceptan anticipos como vale del período: se descuentan completos en la planilla de su período y lo que no quepa, en los períodos mínimos del plan.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa', 'instalacion'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.anticipos.periodos_minimos',
    descripcion:
      'En cuántas planillas, como mínimo, se descuenta un anticipo o una deuda por daños (CT art. 99: cinco). La empresa solo puede subirlo; para descontar en menos planillas hace falta que conste la autorización escrita del trabajador.',
    esquema: z.number().int().min(5).max(24),
    predeterminado: 5,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.anticipos.anular_abono_de_descuento_cubierto',
    descripcion:
      'Qué pasa al anular un abono de un descuento que una planilla aprobada ya cubrió: reabrir (el descuento vuelve a cobrarse con el saldo nuevo) o rechazar (se pide anular primero la planilla). Un descuento cerrado con condonación, anulado o con finiquito siempre rechaza.',
    esquema: z.enum(['reabrir', 'rechazar']),
    predeterminado: 'reabrir',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.anticipos.testigo_en_constancia',
    descripcion:
      'Si la constancia de un abono en efectivo trae también la línea «Testigo (firma a ruego)», para quien no sabe firmar. Apagado por omisión: la constancia lleva siempre las líneas de quien entregó (firma o huella) y de quien recibió.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa', 'instalacion'],
    publica: true,
    auditada: false,
  }),
];
