import { describe, expect, it } from 'vitest';
import { motivosDe, resumenDeLaLista, textoDeLaDiferencia } from './etiquetas-por-revisar';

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

describe('textoDeLaDiferencia', () => {
  const monto = (valor: number): string => `Q ${valor.toFixed(2)}`;
  it('no habla de ganancia ni de pérdida', () => {
    const texto = textoDeLaDiferencia(5000, monto);
    expect(texto).toBe('+Q 50.00 más en quetzales');
    expect(texto).not.toMatch(/ganancia|pérdida/);
  });
  it('dice menos si baja y sin diferencia si es cero', () => {
    expect(textoDeLaDiferencia(-5000, monto)).toBe('−Q 50.00 menos en quetzales');
    expect(textoDeLaDiferencia(0, monto)).toBe('Sin diferencia en quetzales');
  });
});
