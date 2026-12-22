import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { AvisoDeReciboDto } from '../dto/recibo.dto.js';
import { armarConstancia } from './constancia-de-liquidacion.js';
import { recibosDeLaConstancia } from './embargos-en-la-constancia.js';

const DATOS = { fechaDeFin: '2026-03-06', ordinaria: null, computos: [] };

const saldo = (
  aviso: Partial<AvisoDeReciboDto>,
  concepto: string,
  { pendiente = '1234.50', tercero }: { pendiente?: string; tercero?: string } = {},
) => ({
  avisos: [{ codigo: 'saldo_de_deuda_sin_cubrir', detalle: 'd1', ...aviso }],
  lineas: [
    lineaDePrueba({
      tipo: 'descuento',
      naturaleza: 'anticipo',
      descuentoProgramadoId: 'd1',
      nombreDelConcepto: concepto,
      monto: '10.00',
      pendienteNoDescontado: pendiente,
      nombreDelTercero: tercero ?? null,
    }),
  ],
});

const notasDe = (cambios: ReturnType<typeof saldo>) =>
  armarConstancia(reciboDePrueba(cambios), { ...DATOS, version: 2 }).notas.join('\n');

describe('constancia v2: el saldo que la liquidación no descontó', () => {
  it('de un anticipo dice la cifra congelada de su línea y que no había más disponible', () => {
    const notas = notasDe(saldo({ clase: 'anticipo', causa: 'sin_disponible' }, 'Anticipo de salario'));

    expect(notas).toContain('Saldo de anticipo de salario no descontado en esta liquidación: Q 1,234.50.');
    expect(notas).toContain('No había más disponible');
  });

  it('de una deuda con el patrono dice el concepto y que la ley limita lo que se retiene', () => {
    const notas = notasDe(saldo({ clase: 'deuda_con_el_patrono', causa: 'limite_legal' }, 'Tienda de la finca'));

    expect(notas).toContain('Saldo de deuda con el patrono (Tienda de la finca) no descontado');
    expect(notas).toContain('la ley limita lo que se puede retener');
    expect(notas).not.toContain('no alcanzó');
  });

  it('de un préstamo de tercero aclara que es una obligación con ese tercero, no con el patrono', () => {
    const notas = notasDe(
      saldo({ clase: 'prestamo_de_tercero', causa: 'limite_legal' }, 'Préstamo', { tercero: 'Cooperativa Esperanza' }),
    );

    expect(notas).toContain('Saldo con Cooperativa Esperanza no descontado en esta liquidación: Q 1,234.50.');
    expect(notas).toContain('Es una obligación con ese tercero, no con el patrono.');
    expect(notas).not.toContain('anticipo o deuda con el patrono');
  });

  it('con «conservar» dice que se conserva para una relación posterior, nunca que no alcanzó', () => {
    const notas = notasDe(saldo({ clase: 'anticipo', causa: 'conservado_por_la_empresa' }, 'Anticipo de salario'));

    expect(notas).toContain('Se conserva para descontarse, en su caso, en una relación posterior conforme al art. 99');
    expect(notas).not.toContain('alcanzó');
  });

  it('nunca dice que nada se adeuda ni que queda solvente', () => {
    const notas = notasDe(saldo({ clase: 'anticipo', causa: 'sin_disponible' }, 'Anticipo de salario'));

    expect(notas.toLowerCase()).not.toMatch(/nada se adeuda|solvente/);
  });

  it('sin la clase o la línea, sigue diciendo un texto neutro y no inventa una cifra', () => {
    const recibo = reciboDePrueba({ avisos: [{ codigo: 'saldo_de_deuda_sin_cubrir', detalle: 'otro' }] });

    const notas = armarConstancia(recibo, { ...DATOS, version: 2 }).notas.join('\n');

    expect(notas).toContain('Queda un saldo pendiente que esta liquidación no descontó; se informa como dato.');
  });
});

describe('constancia v2: el expediente del embargo', () => {
  const embargo = lineaDePrueba({
    tipo: 'descuento',
    naturaleza: 'embargo_alimentos',
    nombreDelConcepto: 'Embargo de alimentos',
    descuentoProgramadoId: 'e1',
    expedienteDelEmbargo: 'Juzgado Primero de Familia, expediente 01234-2026',
    monto: '300.00',
  });
  const recibos = [reciboDePrueba({ lineas: [embargo] })];

  it('con permiso para ver embargos lleva el tribunal y el expediente junto al monto', () => {
    const [recibo] = recibosDeLaConstancia(recibos, { conDetalle: true });

    expect(recibo!.lineas[0]).toMatchObject({
      nombreDelConcepto: 'Embargo de alimentos (Juzgado Primero de Familia, expediente 01234-2026)',
      monto: '300.00',
    });
  });

  it('sin ese permiso o con el rótulo genérico sale «Embargo judicial» y el monto, sin expediente', () => {
    const [recibo] = recibosDeLaConstancia(recibos, { conDetalle: false });

    expect(recibo!.lineas[0]).toMatchObject({ nombreDelConcepto: 'Embargo judicial', monto: '300.00' });
    expect(JSON.stringify(recibo)).not.toContain('01234-2026');
  });
});

describe('constancia v2: causas nuevas del saldo y préstamos sin saldo conocido', () => {
  it('lo frenado por la regla del aguinaldo y el Bono 14 lo dice así', () => {
    const notas = notasDe(saldo({ clase: 'anticipo', causa: 'sin_autorizacion_aguinaldo_bono14' }, 'Anticipo'));

    expect(notas).toContain('No se descontó del aguinaldo ni del Bono 14.');
    expect(notas).not.toContain('No había más disponible');
  });

  it('un préstamo sin monto total no imprime ninguna cifra y pide informar al tercero', () => {
    const recibo = reciboDePrueba({
      avisos: [
        {
          codigo: 'saldo_de_deuda_sin_cubrir',
          detalle: 'p1',
          clase: 'prestamo_de_tercero',
          causa: 'monto_desconocido',
        },
      ],
    });

    const notas = armarConstancia(recibo, { ...DATOS, version: 2 }).notas.join('\n');

    expect(notas).toContain('cuyo saldo no se conoce');
    expect(notas).toContain('se informa al tercero que la relación terminó');
    expect(notas).not.toMatch(/Q \d/);
  });
});

describe('constancia v2: lo que tomó cada embargo de cada fuente', () => {
  const embargo = (reparto: Record<string, string>) =>
    lineaDePrueba({
      tipo: 'descuento',
      naturaleza: 'embargo_alimentos',
      nombreDelConcepto: 'Embargo de alimentos',
      descuentoProgramadoId: 'e1',
      monto: '300.00',
      repartoPorFuente: { salarial: '0.00', indemnizacion: '0.00', aguinaldo: '0.00', bono14: '0.00', ...reparto },
    });
  const filas = (reparto: Record<string, string>) =>
    armarConstancia(reciboDePrueba({ lineas: [embargo(reparto)] }), { ...DATOS, version: 2 }).descuentos;

  it('con más de una fuente, una fila debajo dice de dónde salió cada parte', () => {
    const descuentos = filas({ indemnizacion: '200.00', salarial: '100.00' });

    expect(descuentos.map(({ descripcion }) => descripcion)).toEqual([
      'Embargo de alimentos',
      'de ellos: del salario Q 100.00; de la indemnización Q 200.00',
    ]);
  });

  it('con una sola fuente no hay fila de más', () => {
    expect(filas({ salarial: '300.00' })).toHaveLength(1);
  });

  it('una constancia emitida con la versión 1 se reimprime sin las reglas nuevas ni la fila del reparto', () => {
    const recibo = reciboDePrueba({ lineas: [embargo({ indemnizacion: '200.00', salarial: '100.00' })] });
    const [reimpreso] = recibosDeLaConstancia([recibo], {
      conDetalle: false,
      emisiones: { [recibo.id]: { version: 1 } },
    });
    const v1 = armarConstancia(reimpreso!, { ...DATOS, version: 1 });

    expect(reimpreso).toBe(recibo);
    expect(v1.descuentos.map(({ descripcion }) => descripcion)).toEqual(['Embargo de alimentos']);
  });
});

describe('constancia v2: dos relaciones de la misma persona en un finiquito', () => {
  const conAnticipo = (cambios: { periodoDesde: string; monto: string; pendiente: string }) =>
    reciboDePrueba({
      periodoDesde: cambios.periodoDesde,
      avisos: [],
      lineas: [
        lineaDePrueba({
          tipo: 'descuento',
          naturaleza: 'anticipo',
          descuentoProgramadoId: 'd1',
          nombreDelConcepto: 'Anticipo de salario',
          monto: cambios.monto,
          pendienteNoDescontado: cambios.pendiente,
        }),
      ],
    });

  it('la del primero dice cuánto del saldo que declara cobró la liquidación de la relación siguiente', () => {
    const primero = conAnticipo({ periodoDesde: '2026-01-31', monto: '300.00', pendiente: '200.00' });
    const segundo = conAnticipo({ periodoDesde: '2026-02-28', monto: '200.00', pendiente: '0.00' });

    const notas = armarConstancia(primero, { ...DATOS, version: 2, posteriores: [segundo] }).notas.join('\n');

    expect(notas).toContain('no descontado en esta liquidación: Q 200.00.');
    expect(notas).toContain(
      'De ese saldo, Q 200.00 se descontó en la liquidación de la relación terminada el 28-02-2026, del mismo finiquito.',
    );
  });
});
