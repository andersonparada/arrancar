import { describe, expect, it } from 'vitest';
import { CIFRAS_DE_EJEMPLO_DE_LA_OFICINA } from './cifras-de-ejemplo.soporte.js';
import { minutosDeLaOficina } from './oficina-minutos.js';

const texto = JSON.stringify(minutosDeLaOficina(CIFRAS_DE_EJEMPLO_DE_LA_OFICINA));

describe('los minutos de la oficina', () => {
  it('nombran cada empresa con su letra', () => {
    expect(texto).toContain('Mantenimientos Jocotal, S.A. (A), Servicios Llovizna, S.A. (B), Librería Madrugada (C)');
  });

  it('dan las cifras de B y C con sus fechas', () => {
    expect(texto).toContain('Servicios Llovizna, S.A. (B): banco al 04/01/2027 Q33,000.00');
    expect(texto).toContain('resultado del 01/09/2026 al 31/12/2026: Q12,000.00; patrimonio al 31/12/2026: Q37,000.00');
    expect(texto).toContain('Librería Madrugada (C): banco al 04/01/2027 Q33,100.00');
  });

  it('dicen cuál planilla elegir y que su partida se abre desde la ficha', () => {
    expect(texto).toContain('elija la ordinaria 4-2026, no la complementaria');
    expect(texto).toContain('en la misma ficha, «Ver partida»');
  });

  it('enseñan que las ventas se contabilizan solas y que quedan dos partidas al contador', () => {
    expect(texto).toContain('Las ventas se contabilizan solas; el contador liquida los impuestos');
    expect(texto).toContain('en «Buscar por glosa» escriba Venta con factura');
    expect(texto).toContain('con la palabra de adelante, así: de 2026-12');
    expect(texto).toContain('Liquidación del IVA de 2026-12; ISR de 2026-12');
    expect(texto).toContain('Clientes Q28,000.00 al debe, Ventas Q25,000.00 al haber');
    expect(texto).toContain('Hotel de ejemplo Q28,000.00 y Condominio de ejemplo Q16,800.00; total Q44,800.00');
    expect(texto).not.toContain('tres partidas');
  });

  it('usan los nombres de las pantallas', () => {
    expect(texto).toContain('«DTE de la SAT»');
    expect(texto).toContain('«Abrir en el formulario»');
    expect(texto).toContain('«Revisar y cerrar»');
    expect(texto).toContain('menú «Libro de ventas» › «Operación» › «Datos para el ISR mensual»');
  });
});
