import { describe, expect, it } from 'vitest';
import { motivoDeSinPermiso, textoDeSinPermiso } from './motivo-sin-permiso';

describe('motivoDeSinPermiso', () => {
  it('solo acepta «modulo»; todo lo demás es «permiso»', () => {
    expect(motivoDeSinPermiso('modulo')).toBe('modulo');
    expect(motivoDeSinPermiso('<b>x</b>')).toBe('permiso');
    expect(motivoDeSinPermiso('<script>')).toBe('permiso');
    expect(motivoDeSinPermiso(['modulo'])).toBe('permiso');
    expect(motivoDeSinPermiso(undefined)).toBe('permiso');
  });
});

describe('textoDeSinPermiso', () => {
  it('módulo apagado: dice cómo activarlo y usa el contacto de la sesión', () => {
    const texto = textoDeSinPermiso('modulo', ' WhatsApp 5555-0000 ');
    expect(texto.descripcion).toBe(
      'Este módulo no está activo en su cuenta. Para activarlo comuníquese con soporte: WhatsApp 5555-0000',
    );
  });

  it('sin contacto configurado usa el texto de reserva', () => {
    expect(textoDeSinPermiso('modulo', undefined).descripcion).toContain('quien le vendió el servicio');
    expect(textoDeSinPermiso('modulo', 12).descripcion).toContain('quien le vendió el servicio');
  });

  it('función apagada: no culpa al permiso', () => {
    expect(motivoDeSinPermiso('funcion')).toBe('funcion');
    const texto = textoDeSinPermiso('funcion', 'x');
    expect(texto.titulo).toBe('Esta función está apagada');
    expect(texto.descripcion).not.toContain('permiso');
  });

  it('permiso: texto genérico, sin contacto', () => {
    expect(textoDeSinPermiso('permiso', 'x').descripcion).toContain('dueño de la cuenta');
  });
});
