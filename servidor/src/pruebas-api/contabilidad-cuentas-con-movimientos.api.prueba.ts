import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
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

const otroRubro = () => e.cuenta.propietario.put(`${RUTA}/${e.caja}`, detalle({ rubro: 'otros_activos' }));

describe('cuentas e inicio con partidas contabilizadas por API', () => {
  it('el rubro cambia con el mes abierto y queda en la auditoría, que no se depura', async () => {
    const respuesta = await otroRubro();
    const permanentes = await comoPropietario(
      `select recurso from core.recursos_de_auditoria_permanente where recurso = 'contabilidad.cuentas'`,
      [],
    );
    const entradas = await comoPropietario(
      `select accion, anterior->>'rubro' as rubro from core.auditoria where recurso = 'contabilidad.cuentas'`,
      [],
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(permanentes).toHaveLength(1);
    expect(entradas).toContainEqual({ accion: 'corregir', rubro: 'efectivo' });
  });

  it('con el mes cerrado el rubro ya no cambia', async () => {
    // La partida es de febrero: los meses se cierran en orden.
    for (const mes of [1, 2]) {
      const cierre = await cerrarMes(e.cuenta.propietario, mes, { motivo: 'Prueba' });
      expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    }

    const respuesta = await e.cuenta.propietario.put(`${RUTA}/${e.caja}`, detalle());

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('cuenta_con_rubro_fijo');
  });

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
