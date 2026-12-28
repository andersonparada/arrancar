/**
 * PL-EMB-2d (§43.19): a quien fue recontratado no se le trata como extrabajador porque la fecha del reintegro caiga entre
 * sus dos relaciones. El reloj de la aplicación va un día adelante del de la base: así esa fecha es válida.
 */
import { describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';
import {
  autorizarDevolver,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
} from './planilla-embargos-reintegro.soporte.js';

const UN_DIA = 86_400_000;
vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + UN_DIA });

const entorno = usarEntornoApi();
const enGuatemala = (instante: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date(instante));

describe('a quien fue recontratado', () => {
  it('no se le paga en efectivo con una fecha entre sus dos relaciones', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Recontratado');
    const terminado = await base.cuenta.propietario.post(
      `/api/planilla/trabajadores/${base.escenario.trabajadorId}/terminar`,
      {
        confirmoSinInamovilidad: true,
        confirmoRenunciaEscritaYVoluntaria: true,
        fechaDeFin: '2026-03-13',
        causaDeFin: 'fin_de_plazo_u_obra',
      },
    );
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
    const alta = altaDeTrabajador(base.escenario);
    const reingreso = await base.cuenta.propietario.post(
      `/api/planilla/trabajadores/${base.escenario.trabajadorId}/relaciones`,
      {
        relacion: {
          ...alta.relacion,
          fechaDeInicio: enGuatemala(Date.now()),
          fechaDeFinEstimada: enGuatemala(Date.now() + 100 * UN_DIA),
        },
        condicion: alta.condicion,
      },
    );
    expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
    await autorizarDevolver(base, '40.00');
    // Sin finiquito que lo lleve, lo único que separa los dos casos es si hoy trabaja aquí.
    await base.configurar('planilla.finiquito.habilitado', false);
    await comoPropietario(`delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'`, [
      base.cuenta.cuentaId,
    ]);

    const resumen = await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`);
    expect(resumen.cuerpo.trabajaAqui).toBe(true);
    const enEfectivo = await reintegrarEmbargo(base, {
      forma: 'efectivo',
      recibidoPor: 'Juan Pérez',
      fecha: enGuatemala(Date.now() - UN_DIA),
    });
    expect(codigoDe(enEfectivo)).toBe('reintegro_sin_medio');
  });
});
