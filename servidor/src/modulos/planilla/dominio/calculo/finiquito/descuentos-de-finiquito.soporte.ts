import { NATURALEZAS } from '../../naturalezas.js';
import { alimentos, descuento } from '../embargos.soporte.js';
import type { DescuentoDeCalculo } from '../entrada.js';
import { CATALOGO, conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada, ReciboCalculado } from '../salida.js';
import type { DatosDeCuotasDeFiniquito } from './cuotas-de-finiquito.js';
import { reciboDeFiniquito } from './recibo-de-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';

export const CUOTAS: DatosDeCuotasDeFiniquito = {
  afiliadoIgss: false,
  empresa: { estadoDeInscripcion: 'inscrita', aplicaIrtra: true, aplicaIntecap: true },
  parametros: { igssLaboralPct: '4.8300', igssPatronalPct: '10.6700', irtraPct: '1.0000', intecapPct: '1.0000' },
  conceptos: CATALOGO,
};

/** Los topes de ley y la política por omisión del finiquito, con lo que se cambie. */
export const datosDe = (
  descuentos: DescuentoDeCalculo[],
  cambios: Partial<DatosDeDescuentosDelFiniquito> = {},
): DatosDeDescuentosDelFiniquito => ({
  descuentos,
  fechaDeFin: '2026-03-15',
  conceptoPorId: new Map(CATALOGO.map((concepto) => [concepto.id, concepto])),
  parametros: {
    embargoAlimentosMaxPct: '50.0000',
    embargoComunMaxPct: '35.0000',
    embargoAdicionalConAlimentosPct: '10.0000',
    embargoTotalMaxConAlimentosPct: '50.0000',
  },
  reglas: { base: 'literal', combinacion: 'adicional', fueraDeLoPermitido: false },
  minimoDiario: 10_000,
  noSuperaElMinimo: false,
  politica: { saldoDeAnticipos: 'descontar', anticipoContraAguinaldoYBono14: false, limiteDeVoluntariosPct: null },
  ...cambios,
});

export const delSistema = (clave: string, monto: number): LineaCalculada =>
  lineaDe(conceptoDe(clave), { monto, origen: 'sistema' });

/** Una línea de indemnización (hoy ningún cómputo la genera; la regla debe estar lista). */
export const deIndemnizacion = (monto: number): LineaCalculada =>
  lineaDe(
    conceptoDe('vacaciones_compensadas', {
      naturaleza: 'indemnizacion',
      afectaciones: NATURALEZAS.indemnizacion.afectaciones,
    }),
    { monto, origen: 'sistema' },
  );

/** Un embargo común con su medida en la liquidación. */
export const comun = (id: string, cambios: Partial<DescuentoDeCalculo> = {}) =>
  descuento({ id, enLaLiquidacion: 'hasta_el_limite', ...cambios });

export const deAlimentos = (id: string, cambios: Partial<DescuentoDeCalculo> = {}) =>
  alimentos({ id, enLaLiquidacion: 'hasta_el_limite', ...cambios });

/** Un anticipo, deuda con el patrono, préstamo de tercero o cuota sindical con su saldo. */
export const deuda = (
  id: string,
  clase: 'anticipo' | 'deuda_con_el_patrono' | 'prestamo_de_tercero' | 'cuota_sindical',
  saldo: number,
) =>
  descuento({
    id,
    clase,
    conceptoId: clase === 'deuda_con_el_patrono' ? 'anticipo' : clase,
    forma: 'cuota',
    cuota: 10_000,
    saldo,
    enLaLiquidacion: null,
  });

/** El recibo de un finiquito con esas líneas y esos descuentos programados. */
export const reciboCon = (lineas: LineaCalculada[], datos: DatosDeDescuentosDelFiniquito): ReciboCalculado =>
  reciboDeFiniquito({ cuotas: CUOTAS, lineas, avisos: [], descuentos: datos });

export const deId = (recibo: ReciboCalculado, id: string) =>
  recibo.lineas.find((linea) => linea.descuentoProgramadoId === id);

export const codigos = (recibo: ReciboCalculado): string[] => recibo.avisos.map(({ codigo }) => codigo);
