import { describe, expect, it } from 'vitest';
import type { DatosDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeDocumentoRegistrado } from './libro-de-compras-registrado.js';
import {
  CONTEXTO,
  con,
  documento,
  evento,
  linea,
  lineasDe,
  registrar,
  suma,
} from './pruebas-de-libro-de-compras.soporte.js';

describe('la fecha sale de la emisión y del inicio vigente de la empresa (CT-FI)', () => {
  const desdeFebrero = { ...CONTEXTO, fechaDeInicio: '2027-02-01', inicioDeLaEmpresa: '2027-02-01' };
  const fechaDe = (plan: PlanDeHecho) => (plan.tipo === 'partida' ? plan.partida.fechaDelHecho : null);
  const vieja = { fechaEmision: '2026-12-20', fechaDeEfecto: '2027-01-01' };

  it.each([2, 3])('la versión %i no usa la fecha de efecto que guardó el evento', (version) => {
    const sobre = evento(documento(vieja), 'libro-de-compras.documento_registrado', version);

    expect(fechaDe(new ReglaDeDocumentoRegistrado().planear(sobre, desdeFebrero))).toBe('2027-02-01');
  });

  it('sin crédito fiscal todo va al gasto y a Proveedores', () => {
    const datos = documento({ ...vieja, lineas: [linea({ ivaNoAcreditableCentavos: 12_000 })] });
    const lineas = lineasDe(registrar(datos, desdeFebrero));

    expect(con(lineas, 'iva_credito_fiscal')[0]).toMatchObject({ debe: 0 });
    expect(suma(lineas, 'debe')).toBe(112_000);
    expect(con(lineas, 'proveedores')[0]).toMatchObject({ haber: 112_000 });
  });

  it('con ISR retenido, Proveedores queda por el neto', () => {
    const datos = documento({
      ...vieja,
      totalCentavos: 1_120_000,
      lineas: [linea({ baseCentavos: 1_000_000, ivaCentavos: 120_000, totalCentavos: 1_120_000 })],
      retenciones: [{ regla: 'isr', montoCentavos: 50_000 }] as DatosDeDocumentoRegistrado['retenciones'],
    });
    const lineas = lineasDe(registrar(datos, desdeFebrero));

    expect(con(lineas, 'retencion_por_pagar')[0]).toMatchObject({ haber: 50_000 });
    expect(con(lineas, 'proveedores')[0]).toMatchObject({ haber: 1_070_000 });
  });

  const nota = (documentoId: string | null, fechaDeEfecto: string) =>
    documento({
      tipo: 'nota_de_credito',
      fechaEmision: '2027-02-05',
      documentoAfectado: { documentoId, fechaDeEfecto },
    });

  const aMitadDeAnio = { ...CONTEXTO, fechaDeInicio: '2027-02-01', inicioDeLaEmpresa: '2027-01-01' };

  it.each([
    { factura: 'del libro emitida antes del inicio', id: 'f', contexto: desdeFebrero, rol: 'gasto_por_concepto' },
    { factura: 'del sistema anterior', id: null, contexto: desdeFebrero, rol: 'otros_ingresos' },
    // Empezar a mitad de año no cierra el ejercicio: la apertura trae el gasto entre los resultados del año.
    {
      factura: 'del libro anterior al inicio contable del año',
      id: 'f',
      contexto: aMitadDeAnio,
      rol: 'gasto_por_concepto',
    },
  ])('la nota de una factura $factura va a $rol', ({ id, contexto, rol }) => {
    expect(con(lineasDe(registrar(nota(id, '2026-12-20'), contexto)), rol)).toHaveLength(1);
  });

  it('con el ejercicio en que se cargó ya cerrado, la nota va a otros ingresos', () => {
    const contexto = { ...desdeFebrero, ejerciciosCerrados: new Set([2027]) };

    expect(con(lineasDe(registrar(nota('f', '2026-12-20'), contexto)), 'otros_ingresos')).toHaveLength(1);
  });
});
