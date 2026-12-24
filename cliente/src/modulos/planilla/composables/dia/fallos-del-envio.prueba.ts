import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { avisoDeSesionVencida, falloDelEnvio } from './fallos-del-envio';

const error = (estado: number, codigo = 'x') => new ErrorApi(estado, { codigo, mensaje: 'Lo que dijo el servidor' });

describe('cuando no se guardó', () => {
  it.each([0, 500, 503])('sin señal o con el servidor caído (%i) se puede reintentar', (estado) => {
    expect(falloDelEnvio(error(estado))).toMatchObject({ tipo: 'reintentar' });
    expect(falloDelEnvio(error(estado)).mensaje).toContain('Todavía no se ha guardado');
  });

  it.each(['dia_ya_anotado', 'clave_con_otro_contenido', 'dia_cambiado'])('con %s se ofrece comparar', (codigo) => {
    expect(falloDelEnvio(error(409, codigo))).toEqual({ tipo: 'comparar', mensaje: 'Lo que dijo el servidor' });
  });

  it('el motivo se pide cuando el servidor lo pide', () => {
    expect(falloDelEnvio(error(409, 'motivo_de_correccion_requerido')).tipo).toBe('motivo');
  });

  it('la sesión vencida dice de cuándo es lo último guardado', () => {
    expect(falloDelEnvio(error(401)).tipo).toBe('sesion');
    expect(avisoDeSesionVencida('2027-01-12T17:40:00')).toMatch(/borrador es de las 5:40/);
    expect(avisoDeSesionVencida(null)).toContain('todavía no se había guardado');
  });
});
