import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_PARTIDAS,
  cuerpoDePartida,
  empresaConCuentas,
  type EmpresaConCuentas,
} from './soporte/escenario-de-partidas-api.js';

const RUTA = '/api/contabilidad/cuentas';
const entorno = usarEntornoApi();
let e: EmpresaConCuentas;

const detalle = (cambios: Record<string, unknown> = {}) => ({
  codigo: '1.1',
  nombre: 'Caja',
  esDeDetalle: true,
  naturaleza: 'deudora',
  tipo: 'balance',
  rubro: 'efectivo',
  claseDeFlujo: 'efectivo',
  ...cambios,
});

beforeAll(async () => {
  e = await empresaConCuentas(entorno, 'propietariomovimientos');
  const creada = await e.cuenta.propietario.post(RUTA_DE_PARTIDAS, cuerpoDePartida(e));
  const hecha = await e.cuenta.propietario.post(`${RUTA_DE_PARTIDAS}/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado).toBe(200);
});

describe('cuentas e inicio con partidas contabilizadas por API', () => {
  it('la cuenta con líneas no cambia de tipo ni de detalle, y con saldo no se inactiva', async () => {
    const cambios = [
      { tipo: 'resultados', rubro: 'gastos_de_administracion' },
      { esDeDetalle: false },
      { activo: false },
    ];

    for (const cambio of cambios) {
      const respuesta = await e.cuenta.propietario.put(`${RUTA}/${e.caja}`, detalle(cambio));
      expect(respuesta.estado).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('cuenta_con_movimientos');
    }
  });

  it('la fecha de inicio no cambia con partidas contabilizadas', async () => {
    const respuesta = await e.cuenta.propietario.put('/api/contabilidad/inicio', {
      fecha: '2026-01-02',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('inicio_con_partidas');
  });
});
