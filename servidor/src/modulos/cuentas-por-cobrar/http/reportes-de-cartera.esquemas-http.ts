import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { BASES_DE_ANTIGUEDAD } from '../dominio/reportes-de-cartera/antiguedad.js';
import { FILTROS_DE_CLASE } from '../dominio/reportes-de-cartera/cartera-al-corte.js';
import { FORMAS_QUE_SE_REGISTRAN, MEDIOS_DE_COBRO } from '../dominio/cobros/medios-del-cobro.js';

const DIAS_POR_OMISION = 30;
const DIAS_MAXIMOS = 365;
/** Las que se registran en la oficina y las que nacen de la caja, la tarjeta o la carga inicial. */
const FORMAS_DEL_REPORTE = [...FORMAS_QUE_SE_REGISTRAN, 'caja', 'tarjeta', 'cuenta_de_apertura'] as const;

const clase = z.enum(FILTROS_DE_CLASE).default('todas');
const clienteId = z.uuid().optional();

export const esquemaAlCorte = z.object({ corte: fechaObligatoria().optional(), clienteId, clase });

export const esquemaDeAntiguedad = esquemaAlCorte.extend({ por: z.enum(BASES_DE_ANTIGUEDAD).default('vencimiento') });

export const esquemaDePorVencer = esquemaAlCorte.extend({
  dias: z.coerce.number().int().min(1).max(DIAS_MAXIMOS).default(DIAS_POR_OMISION),
});

const delPeriodo = { desde: fechaObligatoria().optional(), hasta: fechaObligatoria().optional(), clase };

const casilla = z
  .enum(['true', 'false'])
  .default('false')
  .transform((valor) => valor === 'true');

export const esquemaDeAnticipos = z.object({ incluirSinVencer: casilla });

export const esquemaDeEstadoDeCuenta = z.object({
  ...delPeriodo,
  clienteId: z.uuid(),
  mostrarAnulados: casilla,
});

export const esquemaDelPeriodo = z.object({ ...delPeriodo, clienteId });

export const esquemaDeCobrosRealizados = esquemaDelPeriodo.extend({
  forma: z.enum(FORMAS_DEL_REPORTE).optional(),
  medio: z.enum(MEDIOS_DE_COBRO).optional(),
  cuentaBancariaId: z.uuid().optional(),
});
