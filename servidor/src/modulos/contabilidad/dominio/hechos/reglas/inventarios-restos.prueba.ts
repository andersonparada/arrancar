import { describe, expect, it } from 'vitest';
import type { DatosDeRestoDeCompra, LineaDeResto } from '../../../../core/contratos/inventarios-restos.contratos.js';
import { catalogoDeReglasDeContabilizacion } from '../reglas-de-contabilizacion.js';
import type { ContextoDeReglas, PlanDeHecho } from '../plan-de-hecho.js';
import { evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: '2026-01-01',
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set([2025]),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

const linea = (cambios: Partial<LineaDeResto> = {}): LineaDeResto => ({
  documentoId: 'factura',
  lineaId: 'l1',
  conceptoId: 'k',
  esNotaDeCredito: false,
  enPuente: true,
  ivaNoAcreditableCentavos: 0,
  documentoAfectadoId: null,
  emisionDeLaFacturaAfectada: null,
  ...cambios,
});

const NOTA = linea({
  documentoId: 'nota',
  lineaId: 'l2',
  conceptoId: 'kn',
  esNotaDeCredito: true,
  documentoAfectadoId: 'factura',
  emisionDeLaFacturaAfectada: '2026-02-01',
});

function planDe(cambios: Partial<DatosDeRestoDeCompra>, nombre = 'descartado'): PlanDeHecho {
  const datos: DatosDeRestoDeCompra = {
    empresaId: 'e',
    descarteId: 'r1',
    causa: 'gasto',
    montoCentavos: 20_000,
    fecha: '2026-03-01',
    documentoId: 'factura',
    enPuente: true,
    lineas: [linea()],
    ...cambios,
  };
  const hecho = evento(`inventarios.resto_de_compra_${nombre}`, datos);
  return catalogoDeReglasDeContabilizacion().de(hecho.nombre)!.planear(hecho, contexto);
}

/** «rol:llave debe/haber» de cada línea con monto. */
const texto = (plan: PlanDeHecho) =>
  lineasDe(plan)
    .filter((l) => l.debe || l.haber)
    .map((l) => `${l.rol}:${l.llave ?? ''} ${l.debe}/${l.haber}`);

const PUENTE = 'puente_compras_de_inventario';
const partidaDe = (plan: PlanDeHecho) => {
  if (plan.tipo !== 'partida') throw new Error(`Sin partida: ${plan.tipo}`);
  return plan.partida;
};

describe('resto de compra: cada causa con la línea en el puente (P) o en el gasto (G)', () => {
  it.each([
    ['gasto', true, ['gasto_por_concepto:k 20000/0', `${PUENTE}: 0/20000`]],
    ['saldos_iniciales', true, ['apertura_por_regularizar: 20000/0', `${PUENTE}: 0/20000`]],
    ['saldos_iniciales', false, ['apertura_por_regularizar: 20000/0', 'gasto_por_concepto:k 0/20000']],
    ['sin_soporte', true, ['faltantes_de_inventario:sin_soporte 20000/0', `${PUENTE}: 0/20000`]],
    ['sin_soporte', false, ['faltantes_de_inventario:sin_soporte 20000/0', 'gasto_por_concepto:k 0/20000']],
  ] as const)('%s, en el puente: %s', (causa, enPuente, esperado) => {
    expect(texto(planDe({ causa, lineas: [linea({ enPuente })] }))).toEqual(esperado);
  });

  it('«Era un gasto» en una línea que ya estaba en el gasto no lleva partida', () => {
    expect(planDe({ lineas: [linea({ enPuente: false })] }).tipo).toBe('sin_partida');
  });

  it('el IVA no acreditable va aparte en el gasto y entero a faltantes y a la transitoria', () => {
    const conIva = [linea({ ivaNoAcreditableCentavos: 2_400 })];

    expect(texto(planDe({ lineas: conIva }))).toEqual([
      'gasto_por_concepto:k 17600/0',
      'iva_no_acreditable: 2400/0',
      `${PUENTE}: 0/20000`,
    ]);
    expect(texto(planDe({ causa: 'sin_soporte', lineas: conIva }))).toEqual([
      'faltantes_de_inventario:sin_soporte 20000/0',
      `${PUENTE}: 0/20000`,
    ]);
  });

  it('en una nota de crédito los lados van al revés', () => {
    const nota = { documentoId: 'nota', lineas: [NOTA] };

    expect(texto(planDe(nota))).toEqual(['gasto_por_concepto:kn 0/20000', `${PUENTE}: 20000/0`]);
    expect(texto(planDe({ ...nota, causa: 'saldos_iniciales' }))).toEqual([
      'apertura_por_regularizar: 0/20000',
      `${PUENTE}: 20000/0`,
    ]);
  });
});

describe('resto cubierto por la nota de crédito', () => {
  const compensar = (factura: boolean, nota: boolean) =>
    planDe({ causa: 'nota_de_credito', lineas: [linea({ enPuente: factura }), { ...NOTA, enPuente: nota }] });

  it('las dos líneas en la misma cuenta no llevan partida', () => {
    expect([compensar(true, true).tipo, compensar(false, false).tipo]).toEqual(['sin_partida', 'sin_partida']);
  });

  it('factura en el puente y nota en el gasto: se carga lo que la nota abonó, con origen en la nota', () => {
    const plan = compensar(true, false);

    expect(texto(plan)).toEqual(['gasto_por_concepto:kn 20000/0', `${PUENTE}: 0/20000`]);
    expect(partidaDe(plan).origen.documentoId).toBe('nota');
    expect(partidaDe(plan).segunElOrigen?.origen.documentoId).toBe('nota');
  });

  it('factura en el gasto y nota en el puente: se abona el gasto de la factura, con origen en la compra', () => {
    const plan = compensar(false, true);

    expect(texto(plan)).toEqual([`${PUENTE}: 20000/0`, 'gasto_por_concepto:k 0/20000']);
    expect(partidaDe(plan).origen.documentoId).toBe('factura');
  });
});

describe('devolver el resto', () => {
  it('deshace la partida del descarte; sin puente en ella, mira los dos lados', () => {
    const conPuente = partidaDe(planDe({}, 'devuelto'));
    const sinPuente = partidaDe(planDe({ causa: 'sin_soporte', lineas: [linea({ enPuente: false })] }, 'devuelto'));

    expect(conPuente.accesoria).toBe(true);
    expect(conPuente.inversaDe).toMatchObject({ clave: 'r1', lado: 'debe' });
    expect(conPuente.inversaDe?.salida).toEqual({
      evento: 'inventarios.resto_de_compra_descartado',
      llave: 'descarteId',
      valor: 'r1',
    });
    expect(sinPuente.inversaDe).toMatchObject({ lado: 'ambos', sinPartida: null });
  });

  it('lo que no tuvo partida al descartar tampoco la tiene al devolver', () => {
    expect(planDe({ lineas: [linea({ enPuente: false })] }, 'devuelto').tipo).toBe('sin_partida');
  });
});
