import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { errorDelMotivoDeFesp, motivoDeFesp, pideConfirmarFesp } from './confirmacion-de-fesp';

describe('confirmación de la factura especial a persona jurídica', () => {
  it('reconoce el código que pide confirmar y ningún otro', () => {
    const pide = new ErrorApi(422, { codigo: 'fesp_a_persona_juridica', mensaje: 'Confirme' });
    const otro = new ErrorApi(422, { codigo: 'iva_de_la_nota_requerido', mensaje: 'IVA' });
    expect(pideConfirmarFesp(pide)).toBe(true);
    expect(pideConfirmarFesp(otro)).toBe(false);
    expect(pideConfirmarFesp(new Error('x'))).toBe(false);
  });

  it('acepta un motivo de 1 a 300 caracteres y lo recorta', () => {
    expect(motivoDeFesp('  Compra a un vendedor  ')).toBe('Compra a un vendedor');
    expect(motivoDeFesp('a'.repeat(300))).toBe('a'.repeat(300));
  });

  it('rechaza el motivo vacío o de más de 300 caracteres', () => {
    expect(motivoDeFesp('   ')).toBeNull();
    expect(motivoDeFesp('a'.repeat(301))).toBeNull();
    expect(errorDelMotivoDeFesp('')).toContain('motivo');
    expect(errorDelMotivoDeFesp('bueno')).toBeNull();
  });
});
