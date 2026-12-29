import { describe, expect, it } from 'vitest';
import { avisoDeFacturas, type SituacionDelEnvioDeLaEmpresa } from './aviso.js';

const ahora = new Date('2026-12-28T15:00:00Z');
const hace = (minutos: number) => new Date(ahora.getTime() - minutos * 60_000);

const situacion = (cambios: Partial<SituacionDelEnvioDeLaEmpresa> = {}): SituacionDelEnvioDeLaEmpresa => ({
  conexiones: [{ detenidaEn: null, motivoDeDetencion: null }],
  sinCertificar: { cuantas: 0, desde: null },
  minutosPendiente: 30,
  ahora,
  ...cambios,
});

describe('aviso de facturas que no están saliendo', () => {
  it('sin nada atrasado ni detenido, no avisa', () => {
    expect(avisoDeFacturas(situacion())).toBeNull();
    expect(avisoDeFacturas(situacion({ sinCertificar: { cuantas: 2, desde: hace(29) } }))).toBeNull();
  });

  it('avisa cuando lo más viejo cumple el tiempo', () => {
    const aviso = avisoDeFacturas(situacion({ sinCertificar: { cuantas: 2, desde: hace(30) } }));

    expect(aviso).toEqual({ desde: hace(30), causa: 'demora', pendientes: 2 });
  });

  it('una conexión detenida avisa de una vez y dice por qué', () => {
    const conexiones = [{ detenidaEn: hace(1), motivoDeDetencion: 'credencial' }];

    expect(avisoDeFacturas(situacion({ conexiones }))).toEqual({ desde: hace(1), causa: 'credencial', pendientes: 0 });
  });
});
