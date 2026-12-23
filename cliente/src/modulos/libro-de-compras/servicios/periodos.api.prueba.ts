import { describe, expect, it } from 'vitest';
import type { ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { ApiPeriodos } from './periodos.api';

function apiConRegistro() {
  const enviados: [string, unknown][] = [];
  const http = {
    crear: (ruta: string, cuerpo: unknown) => Promise.resolve(void enviados.push([ruta, cuerpo])),
  } as unknown as ClienteHttp;
  return { api: new ApiPeriodos(http), enviados };
}

describe('bloqueo de períodos declarados', () => {
  it('encender y apagar envían el motivo', async () => {
    const { api, enviados } = apiConRegistro();

    await api.encenderControl('Ya se declaró');
    await api.apagarControl('Falta una factura');

    expect(enviados).toEqual([
      ['/libro-de-compras/periodos/control/encender', { motivo: 'Ya se declaró' }],
      ['/libro-de-compras/periodos/control/apagar', { motivo: 'Falta una factura' }],
    ]);
  });
});
