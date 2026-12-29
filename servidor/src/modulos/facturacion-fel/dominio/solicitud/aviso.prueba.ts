import { describe, expect, it } from 'vitest';
import { avisoDeFacturas, type SituacionDelEnvioDeLaEmpresa } from './aviso.js';

const ahora = new Date('2026-12-28T15:00:00Z');
const hace = (minutos: number) => new Date(ahora.getTime() - minutos * 60_000);

const conexion = (cambios: Partial<SituacionDelEnvioDeLaEmpresa['conexiones'][number]> = {}) => ({
  uso: 'operacion' as const,
  estado: 'activa' as const,
  detenidaEn: null,
  motivoDeDetencion: null,
  ...cambios,
});

const situacion = (cambios: Partial<SituacionDelEnvioDeLaEmpresa> = {}): SituacionDelEnvioDeLaEmpresa => ({
  conexiones: [conexion()],
  sinCertificar: { cuantas: 0, desde: null },
  enRevision: { cuantas: 0, desde: null },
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

    expect(aviso).toEqual({ desde: hace(30), causa: 'demora', pendientes: 2, porRevisar: 0 });
  });

  it('una conexión detenida avisa de una vez y dice por qué', () => {
    const conexiones = [conexion({ detenidaEn: hace(1), motivoDeDetencion: 'credencial' })];

    expect(avisoDeFacturas(situacion({ conexiones }))).toEqual({
      desde: hace(1),
      causa: 'credencial',
      pendientes: 0,
      porRevisar: 0,
    });
  });

  it('lo que está en revisión avisa de una vez, y se suma a otra causa sin taparla', () => {
    const enRevision = { cuantas: 1, desde: hace(2) };
    const tarde = { cuantas: 2, desde: hace(40) };

    expect(avisoDeFacturas(situacion({ enRevision }))).toEqual({
      desde: hace(2),
      causa: 'revision',
      pendientes: 0,
      porRevisar: 1,
    });
    expect(avisoDeFacturas(situacion({ enRevision, sinCertificar: tarde }))).toMatchObject({
      causa: 'demora',
      porRevisar: 1,
    });
  });

  it('la conexión de pruebas detenida, o una que ya no está activa, no avisa', () => {
    const detenida = { detenidaEn: hace(1), motivoDeDetencion: 'credencial' };
    const conexiones = [
      conexion(),
      conexion({ ...detenida, uso: 'pruebas' }),
      conexion({ ...detenida, estado: 'solo_consulta' }),
    ];

    expect(avisoDeFacturas(situacion({ conexiones }))).toBeNull();
  });
});
