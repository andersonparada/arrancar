import { describe, expect, it } from 'vitest';
import { ROLES_DE_CUENTA } from '../../../core/contratos/contabilidad.contratos.js';
import type { DatosDeDocumentoRegistrado } from '../../../core/contratos/libro-de-compras.contratos.js';
import { informanteDe, RolSinClaseEnLaApertura } from './auxiliares-de-la-apertura.js';
import { laAperturaLoTrae, partidaContraria } from './partida-contraria.js';
import { estabaEnLaPuente } from './puente-al-corte.js';
import { candidatasDeLaCompra } from './reglas/libro-de-compras-recogida.js';

const TODOS = new Set(['cuentas-por-pagar', 'activos-fijos', 'inventarios', 'caja-chica']);

const compra = (cambios: Partial<Record<string, unknown>> = {}): DatosDeDocumentoRegistrado =>
  ({
    documentoId: 'doc-1',
    tipo: 'factura',
    proveedorId: 'prov-1',
    destino: 'cuentas-por-pagar',
    serie: 'A',
    numero: '1',
    totalCentavos: 1_120_000,
    retenciones: [],
    lineas: [{ totalCentavos: 1_120_000, ivaCentavos: 120_000, ivaNoAcreditableCentavos: 0 }],
    ...cambios,
  }) as unknown as DatosDeDocumentoRegistrado;

const sinCredito = { lineas: [{ totalCentavos: 1_120_000, ivaCentavos: 120_000, ivaNoAcreditableCentavos: 120_000 }] };
const isr = { retenciones: [{ impuesto: 'isr', regla: 'isr_general', montoCentavos: 50_000, fecha: '2027-01-10' }] };

/** Las líneas como «rol debe/haber», en el orden en que salen. */
function contraria(
  datos: DatosDeDocumentoRegistrado,
  { modulos = TODOS, enPuente = false, declarado = false } = {},
): string[] | 'por_revisar' {
  const candidatas = candidatasDeLaCompra(datos, {
    periodoDeclarado: declarado,
    puenteDe: () => (enPuente ? { rol: 'puente_compras_de_activos', dentro: true } : null),
  });
  const resultado = partidaContraria(candidatas, { modulos, destino: datos.destino });
  if (resultado.tipo === 'por_revisar') return 'por_revisar';
  return resultado.lineas.map(({ rol, debe, haber }) => `${rol} ${debe / 100}/${haber / 100}`);
}

describe('partida contraria de una compra recogida por la apertura', () => {
  it('gasto con crédito, con y sin el período declarado', () => {
    const base = ['proveedores 11200/0', 'apertura_por_regularizar 0/10000'];
    expect(contraria(compra())).toEqual([...base, 'iva_credito_fiscal 0/1200']);
    expect(contraria(compra(), { declarado: true })).toEqual([...base, 'iva_por_rectificar 0/1200']);
  });

  it('la compra ya pagada se quita de Proveedores si el Libro de compras informó en la apertura', () => {
    const datos = compra({ destino: 'libro-de-compras' });
    expect(contraria(datos, { modulos: new Set(['libro-de-compras']) })[0]).toBe('proveedores 11200/0');
  });

  it('sin crédito el costo lleva el IVA; en la puente, a la puente', () => {
    expect(contraria(compra(sinCredito))).toEqual(['proveedores 11200/0', 'apertura_por_regularizar 0/11200']);
    expect(contraria(compra(sinCredito), { enPuente: true })).toEqual([
      'proveedores 11200/0',
      'puente_compras_de_activos 0/11200',
    ]);
  });

  it('la retención va aparte y nunca se junta con el costo', () => {
    expect(contraria(compra(isr))).toEqual([
      'proveedores 10700/0',
      'apertura_por_regularizar 500/0',
      'apertura_por_regularizar 0/10000',
      'iva_credito_fiscal 0/1200',
    ]);
  });

  it('una nota de crédito va al revés', () => {
    const nota = compra({ tipo: 'nota_de_credito' });
    expect(contraria(nota, { enPuente: true })).toEqual([
      'proveedores 0/11200',
      'puente_compras_de_activos 10000/0',
      'iva_credito_fiscal 1200/0',
    ]);
  });

  it('con el módulo apagado al armar la deuda va a la transitoria y, si no queda ninguna cuenta, por revisar', () => {
    const modulos = new Set<string>();
    expect(contraria(compra(), { modulos })).toEqual([
      'apertura_por_regularizar 11200/0',
      'apertura_por_regularizar 0/10000',
      'iva_credito_fiscal 0/1200',
    ]);
    expect(contraria(compra(sinCredito), { modulos })).toBe('por_revisar');
  });

  it('un saldo que ningún paso sabe corregir deja toda la partida por revisar', () => {
    const linea = (rol: 'inventario' | 'construcciones_en_curso', debe: number) => ({
      linea: { rol, debe, haber: 100 - debe },
      porRegularizar: { concepto: rol, descripcion: rol },
    });
    const candidatas = [linea('inventario', 100), linea('construcciones_en_curso', 0)];

    expect(partidaContraria(candidatas, { modulos: TODOS, destino: 'inventarios' })).toEqual({ tipo: 'por_revisar' });
  });

  it('la apertura solo trae todavía lo anulado desde el inicio (por fecha) o después de armar', () => {
    const antes = { desdeElInicio: false, despuesDeArmar: false };
    expect(laAperturaLoTrae('por_fecha', antes)).toBe(false);
    expect(laAperturaLoTrae('por_fecha', { ...antes, desdeElInicio: true })).toBe(true);
    expect(laAperturaLoTrae('retroactiva', { ...antes, desdeElInicio: true })).toBe(false);
    expect(laAperturaLoTrae('retroactiva', { ...antes, despuesDeArmar: true })).toBe(true);
  });
});

describe('quién informa cada rol en la apertura', () => {
  it('todos los roles del catálogo lo dicen; uno desconocido da error', () => {
    for (const rol of ROLES_DE_CUENTA) expect(() => informanteDe(rol)).not.toThrow();
    expect(() => informanteDe('rol_inventado' as never)).toThrow(RolSinClaseEnLaApertura);
  });
});

describe('si la apertura trajo la línea en su puente', () => {
  const sacar = { sacaDeLaPuente: true, recogido: false };
  const meter = { sacaDeLaPuente: false, recogido: false };

  it('sin cambios, la marca del registro; con recogidos, el último', () => {
    expect(estabaEnLaPuente(true, [])).toBe(true);
    expect(estabaEnLaPuente(true, [{ ...sacar, recogido: true }])).toBe(false);
    expect(estabaEnLaPuente(false, [{ ...meter, recogido: true }])).toBe(true);
  });

  it('manda el primer cambio que la apertura no recogió', () => {
    expect(estabaEnLaPuente(true, [sacar, meter])).toBe(true);
    expect(estabaEnLaPuente(true, [{ ...sacar, recogido: true }, meter])).toBe(false);
    expect(estabaEnLaPuente(true, [{ ...sacar, estabaEnElPuente: false }])).toBe(false);
  });
});
