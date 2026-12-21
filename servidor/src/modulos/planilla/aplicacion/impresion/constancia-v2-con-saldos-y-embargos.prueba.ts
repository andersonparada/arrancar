import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { AvisoDeReciboDto } from '../dto/recibo.dto.js';
import { armarConstancia } from './constancia-de-liquidacion.js';
import { recibosDeLaConstancia } from './embargos-en-la-constancia.js';

const DATOS = { fechaDeFin: '2026-03-06', ordinaria: null, computos: [] };

const saldo = (aviso: Partial<AvisoDeReciboDto>, concepto: string, pendiente = '1234.50') => ({
  avisos: [{ codigo: 'saldo_de_deuda_sin_cubrir', detalle: 'd1', ...aviso }],
  lineas: [
    lineaDePrueba({
      tipo: 'descuento',
      naturaleza: 'anticipo',
      descuentoProgramadoId: 'd1',
      nombreDelConcepto: concepto,
      monto: '10.00',
      pendienteNoDescontado: pendiente,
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
    const notas = notasDe(saldo({ clase: 'prestamo_de_tercero', causa: 'limite_legal' }, 'Cooperativa'));

    expect(notas).toContain('Saldo con Cooperativa no descontado en esta liquidación: Q 1,234.50.');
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
    const [recibo] = recibosDeLaConstancia(recibos, true);

    expect(recibo!.lineas[0]).toMatchObject({
      nombreDelConcepto: 'Embargo de alimentos (Juzgado Primero de Familia, expediente 01234-2026)',
      monto: '300.00',
    });
  });

  it('sin ese permiso o con el rótulo genérico sale «Embargo judicial» y el monto, sin expediente', () => {
    const [recibo] = recibosDeLaConstancia(recibos, false);

    expect(recibo!.lineas[0]).toMatchObject({ nombreDelConcepto: 'Embargo judicial', monto: '300.00' });
    expect(JSON.stringify(recibo)).not.toContain('01234-2026');
  });
});
