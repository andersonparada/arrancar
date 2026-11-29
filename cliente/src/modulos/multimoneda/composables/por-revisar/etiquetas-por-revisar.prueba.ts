import { describe, expect, it } from 'vitest';
import { motivosDe, resumenDeLaLista } from './etiquetas-por-revisar';

describe('motivosDe', () => {
  it('redacta cada motivo', () => {
    const textos = motivosDe({ motivos: ['tipo_anterior', 'tipo_distinto_del_vigente'] });
    expect(textos).toHaveLength(2);
    expect(textos[0]).toContain('anterior a su fecha');
    expect(textos[1]).toContain('soporte lo corrigió');
  });
});

describe('resumenDeLaLista', () => {
  it('dice que todo está en orden si no hay nada', () => {
    expect(resumenDeLaLista(0)).toContain('Ninguna');
  });
  it('cuenta en singular y en plural', () => {
    expect(resumenDeLaLista(1)).toMatch(/^1 operación con/);
    expect(resumenDeLaLista(4)).toMatch(/^4 operaciones con/);
  });
});
