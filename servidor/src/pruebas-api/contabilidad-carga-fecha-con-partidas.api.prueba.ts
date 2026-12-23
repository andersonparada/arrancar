/**
 * CT-ORI-f, P-8: con partidas contabilizadas la fecha del inicio de la contabilidad ya no se cambia; la salida que dicen
 * los mensajes es devolverle a la carga inicial la fecha que tenía.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { iniciarContabilidadDeApertura, RUTA_DE_INICIO } from './soporte/escenario-de-apertura-api.js';
import * as carga from './soporte/escenario-de-carga-y-modulos.js';
import { RUTA_DE_PARTIDAS } from './soporte/escenario-de-partidas-api.js';

const entorno = usarEntornoApi();
let e: carga.EmpresaConApertura;

beforeAll(async () => {
  e = await carga.empresaConApertura(entorno, 'ctcargaconpartidas');
  const lineas = [
    { cuentaId: e.cuentas.banco, debe: '100.00', haber: '0' },
    { cuentaId: e.cuentas.capital, debe: '0', haber: '100.00' },
  ];
  const partida = { tipo: 'diario', fecha: '2026-02-10', glosa: 'Aporte', lineas };
  const creada = carga.esperar(await e.propietario.post(RUTA_DE_PARTIDAS, partida), 201);
  carga.esperar(await e.propietario.post(`${RUTA_DE_PARTIDAS}/${creada.id}/contabilizar`, {}));
});

describe('la carga cambió de fecha y ya hay partidas contabilizadas', () => {
  it('el inicio no se cambia; con la fecha de antes la carga se cierra y la apertura se arma', async () => {
    carga.esperar(await carga.reabrir(e));
    carga.esperar(
      await e.propietario.delete(`/api/bancos/saldos-iniciales/${e.pagos.cuentaBancariaId}`, { motivo: 'Fecha' }),
      204,
    );
    carga.esperar(await carga.fecharLaCarga(e, '2026-02-01'));

    const cierre = carga.esperar(await carga.cerrar(e), 400);
    expect(cierre.error.mensaje).toContain('devuelva a la carga inicial la fecha que tenía.');
    const cambio = carga.esperar(await iniciarContabilidadDeApertura(e, { fecha: '2026-02-01' }), 422);
    expect(cambio.error.codigo).toBe('inicio_con_partidas');
    carga.esperar(await carga.fecharLaCarga(e, '2026-01-01'));
    carga.esperar(await carga.cerrar(e));

    expect((await e.propietario.get(RUTA_DE_INICIO)).cuerpo.iniciadaEn).not.toBeNull();
  });
});
