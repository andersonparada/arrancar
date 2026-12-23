import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Mejora } from '../../servicios/mejoras.api';
import { notasDeAyuda } from './ayuda-de-notas-de-credito';
import { detallesDeMejora } from './detalles-de-mejora';
import { mensajeDeAnulacionDeMejora } from './edicion-de-mejora';

beforeEach(() => setActivePinia(createPinia()));

const mejora = (datos: Partial<Mejora>): Mejora => ({
  ...{ id: 'm1', activoId: 'a1', numero: 1, anioDeNumero: 2026, clase: 'costo_posterior', fecha: '2026-04-10' },
  ...{ descripcion: 'Rebaja', vidaUtilRestanteContableMeses: null, noEsEdificacion: false, estado: 'vigente' },
  ...{ anuladaEn: null, motivoDeAnulacion: null, monto: '-11500.00', excesoContable: '2500.00', cantidadDeCostos: 1 },
  ...datos,
});

const etiquetas = (datos: Partial<Mejora>): string[] => detallesDeMejora(mejora(datos)).map((fila) => fila.etiqueta);

describe('exceso sobre el valor en libros', () => {
  it('sale con su monto', () => {
    const fila = detallesDeMejora(mejora({})).find((d) => d.etiqueta === 'Exceso sobre el valor en libros');
    expect(fila?.valor).toContain('2,500.00');
  });

  it('no sale en cero', () => {
    expect(etiquetas({ excesoContable: '0.00' })).not.toContain('Exceso sobre el valor en libros');
  });
});

describe('aviso al anular', () => {
  it('sale al anular una nota de crédito', () => {
    const texto = mensajeDeAnulacionDeMejora(mejora({}));
    expect(texto).toContain('Si ya cerró meses en los que el activo no se depreció por esta nota');
    expect(texto).toContain('Revisar estimación');
  });

  it('no sale al anular una mejora que suma', () => {
    const texto = mensajeDeAnulacionDeMejora(mejora({ clase: 'mejora', monto: '900.00', excesoContable: '0.00' }));
    expect(texto).not.toContain('Si ya cerró meses');
  });
});

describe('notas de ayuda', () => {
  it('con contabilidad salen todas; sin ella, ninguna habla de partidas ni de balance', () => {
    expect(notasDeAyuda(true)).toHaveLength(5);
    const sin = notasDeAyuda(false);
    expect(sin).toHaveLength(2);
    expect(JSON.stringify(sin)).not.toMatch(/partida|apertura/);
  });
});
