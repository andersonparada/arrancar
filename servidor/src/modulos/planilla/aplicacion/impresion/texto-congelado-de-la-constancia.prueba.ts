import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import {
  armarConstancia,
  leyendaDeLaVersion,
  LEYENDA_DE_LA_CONSTANCIA,
  VERSION_ACTUAL_DEL_TEXTO,
} from './constancia-de-liquidacion.js';
import { esProyectoDeImpreso, MARCA_DE_PROYECTO, rotuloDeReimpresion } from './marcas-del-impreso.js';

const DATOS = { computos: [], fechaDeFin: '2026-03-06', ordinaria: null };

describe('versión congelada del texto de la constancia (§26.7 punto 7)', () => {
  it('la versión vigente existe y sin versión se usa la vigente', () => {
    const vigente = armarConstancia(reciboDePrueba(), { ...DATOS, version: VERSION_ACTUAL_DEL_TEXTO });
    const sinVersion = armarConstancia(reciboDePrueba(), DATOS);

    expect(sinVersion).toEqual(vigente);
    expect(leyendaDeLaVersion(VERSION_ACTUAL_DEL_TEXTO)).toBe(LEYENDA_DE_LA_CONSTANCIA);
  });

  it('una versión que no existe se rechaza en vez de imprimir otro texto', () => {
    expect(() => armarConstancia(reciboDePrueba(), { ...DATOS, version: 99 })).toThrow(/versión 99/);
    expect(() => leyendaDeLaVersion(0)).toThrow(/versión 0/);
  });
});

/** Un cómputo por cada forma que toma el texto: normal, de saldo inicial, cerrado al corte, saldado y de vacaciones. */
const base = {
  reciboId: 'recibo-1',
  prestacion: 'aguinaldo',
  periodoDePrestacion: '2025-12-01',
  computoDesde: '2026-02-02',
  computoHasta: '2026-06-14',
  diasComputados: '133.00',
  metodo: 'doceava',
  salarioUsado: '1330.00',
  divisorAnual: 365,
  calculado: '1330.00',
  yaPagado: '10.00',
  yaPagadoPorCondicion: '60.00',
  saldoInicialAl: null,
  yaPagadoPorSaldoInicial: '0.00',
  pendienteDelSaldoInicial: '0.00',
  diasDelSaldoInicial: null,
  cerradoAlCorte: false,
  monto: '1320.00',
};
const COMPUTOS = [
  base,
  {
    ...base,
    prestacion: 'bono_14',
    periodoDePrestacion: '2025-07-01',
    saldoInicialAl: '2026-01-31',
    yaPagadoPorSaldoInicial: '5.00',
    pendienteDelSaldoInicial: '7.00',
    diasDelSaldoInicial: '3.00',
  },
  {
    ...base,
    prestacion: 'vacaciones',
    metodo: 'salario_vigente',
    diasDeDerecho: '7.50',
    diasGozados: '2.00',
    diasPendientesIniciales: '1.00',
  },
  { ...base, cerradoAlCorte: true, saldoInicialAl: '2026-01-31', calculado: '100.00', yaPagado: '40.00' },
  {
    ...base,
    prestacion: 'vacaciones',
    cerradoAlCorte: true,
    saldoInicialAl: '2026-01-31',
    calculado: '0.00',
    yaPagado: '0.00',
  },
] as unknown as ComputoDeFiniquitoDto[];

const AVISOS = [
  'prestaciones_fuera_de_este_documento',
  'indemnizacion_fuera_del_sistema',
  'prestacion_post_mortem_fuera_del_sistema',
  'vacaciones_de_anios_anteriores_por_revisar',
  'periodo_anterior_sin_historial',
  'prestacion_por_condicion_por_revisar',
  'pago_mayor_que_el_pendiente_del_saldo',
  'sin_historial_completo',
].map((codigo) => ({ codigo, detalle: '' }));

/** Todo lo que la versión 1 dice con datos fijos: leyenda, notas de cada aviso y prestación, embargo y notas del IGSS. */
function textoCompletoDeLaV1(): string {
  const recibo = (cambios: Parameters<typeof reciboDePrueba>[0]) =>
    reciboDePrueba({ lineas: [lineaDePrueba()], ...cambios });
  const datos = { computos: COMPUTOS, fechaDeFin: '2026-06-14', ordinaria: { numero: 7, anio: 2026 }, version: 1 };
  const variantes = [{ avisos: AVISOS }, { afiliadoIgss: false }, { afiliadoIgss: true, cotizaIgss: false }].map(
    (cambios) => armarConstancia(recibo(cambios), datos),
  );
  return JSON.stringify({
    leyenda: leyendaDeLaVersion(1),
    variantes,
    sinOrdinaria: armarConstancia(recibo({}), { ...datos, ordinaria: null }),
  });
}

describe('la versión 1 del texto es inmutable (§26.2, condición c)', () => {
  it('el texto completo con datos fijos conserva su huella: una edición de redacción debe crear la versión 2', () => {
    const huella = createHash('sha256').update(textoCompletoDeLaV1()).digest('hex');

    expect(huella).toBe('f8a7caccb30be7dd114356582492c61177f1b34e9db456b588b39e96dde4a6cb');
  });

  it('las constancias nuevas no se afectan: la versión vigente es la única que puede cambiar de texto', () => {
    expect(VERSION_ACTUAL_DEL_TEXTO).toBeGreaterThanOrEqual(1);
  });

  it('una emisión de la versión 1 se reimprime con su línea de embargo y sin las notas nuevas', () => {
    const avisos = [{ codigo: 'saldo_de_deuda_sin_cubrir', detalle: '' }];
    const v1 = armarConstancia(reciboDePrueba({ avisos }), { ...DATOS, version: 1 }).notas.join('\n');
    const v2 = armarConstancia(reciboDePrueba({ avisos }), { ...DATOS, version: 2 }).notas.join('\n');

    expect(v1).toContain('retenga lo que ordena el juzgado');
    expect(v1).not.toContain('saldo pendiente');
    expect(v2).not.toContain('retenga lo que ordena el juzgado');
    expect(v2).toContain('saldo pendiente');
    expect(v2).not.toMatch(/nada se adeuda/i);
  });
});

describe('marcas del impreso', () => {
  it('solo es proyecto lo que no está aprobado ni pagado', () => {
    expect(['borrador', 'calculada'].map(esProyectoDeImpreso)).toEqual([true, true]);
    expect(['aprobada', 'pagada'].map(esProyectoDeImpreso)).toEqual([false, false]);
  });

  it('la marca y el rótulo de reimpresión dicen lo que el abogado pidió', () => {
    expect(MARCA_DE_PROYECTO).toBe('PROYECTO – no válido como constancia de pago, no firmar');
    expect(rotuloDeReimpresion('2026-12-10')).toBe('Reimpresión, copia de la constancia emitida el 10-12-2026');
  });
});
