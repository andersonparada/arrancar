import { beforeEach, describe, expect, it } from 'vitest';
import { MovimientoPosteriorAlCierre } from '../../../dominio/errores-de-cierres.js';
import {
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ProponerCierre } from './proponer-cierre.js';

let a: ReturnType<typeof armarCierres>;

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
});

const cerrar = (solicitud: SolicitudDeCierre = {}) =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });
const proponer = (solicitud: SolicitudDeCierre = {}) =>
  new ProponerCierre(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });

const depreciacion = { tipo: 'cargo' as const, id: 'cargo-1', fecha: '2026-10-31' };
const renta = { tipo: 'asignacion' as const, id: 'renta-1', fecha: '2026-10-31' };

describe('el corte del período al cerrar', () => {
  it('una depreciación o una renta con fecha posterior rechazan el cierre y traen la lista', async () => {
    a.costos.posteriores = [depreciacion, renta];

    const intento = cerrar({ fecha: '2026-10-15' });

    await expect(intento).rejects.toBeInstanceOf(MovimientoPosteriorAlCierre);
    await expect(intento).rejects.toMatchObject({
      codigo: 'costos_posteriores_al_cierre',
      detalles: { fecha: '2026-10-15', movimientos: [depreciacion, renta] },
    });
    expect(a.cierres.cierres).toEqual([]);
    expect(a.auxiliar.filas).toEqual([]);
  });

  it('en la fecha de la última cosecha también se rechaza si hay costos posteriores', async () => {
    a.costos.posteriores = [renta];

    await expect(cerrar({ enLaFechaDeLaUltimaCosecha: true })).rejects.toBeInstanceOf(MovimientoPosteriorAlCierre);
  });

  it('en la fecha del último movimiento cierra justo cuando ya no queda nada después', async () => {
    a.costos.movimiento = '2026-10-05';
    a.costos.posteriores = [{ ...depreciacion, fecha: '2026-10-05' }];

    const { cierre } = await cerrar({ enLaFechaDelUltimoMovimiento: true });

    expect(cierre.fecha).toBe('2026-10-05');
  });

  it('un movimiento en la misma fecha del cierre no lo bloquea', async () => {
    a.costos.posteriores = [{ ...depreciacion, fecha: '2026-10-20' }];

    expect((await cerrar({ fecha: '2026-10-20' })).cierre.fecha).toBe('2026-10-20');
  });
});

describe('la fecha sugerida de la propuesta', () => {
  it('por omisión es la más tardía entre la última cosecha y el último movimiento', async () => {
    a.costos.movimiento = '2026-10-05';

    expect((await proponer()).fechaSugerida).toBe('2026-10-05');
  });

  it('sin movimientos propone la fecha de la última cosecha', async () => {
    expect((await proponer()).fechaSugerida).toBe('2026-09-15');
  });

  it('con la configuración en hoy propone hoy', async () => {
    a.configuracion.fecha = 'hoy';
    a.costos.movimiento = '2026-10-05';

    expect((await proponer()).fechaSugerida).toBe('2026-10-20');
  });

  it('si su período está cerrado no propone nada', async () => {
    a.dependencias.fechas = { primerDiaAbierto: async (_o, fecha) => (fecha <= '2026-10-10' ? '2026-10-11' : null) };
    a.costos.movimiento = '2026-10-05';

    expect((await proponer()).fechaSugerida).toBeNull();
  });
});
