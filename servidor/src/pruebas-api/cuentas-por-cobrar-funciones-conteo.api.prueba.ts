import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { auditoriaDe, cambio, RUTA_DE_FUNCIONES } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearReferencias } from './inventarios.soporte.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

const conteos = (empresaId: string) =>
  comoPropietario<{ estado: string; valor: string; motivo_de_anulacion: string | null }>(
    `select estado, valor::text, motivo_de_anulacion from cuentas_por_cobrar.inventarios_periodicos
     where empresa_id = $1 order by creado_en`,
    [empresaId],
  );

describe('un segundo conteo del mismo día reemplaza al anterior', () => {
  it('el anterior queda anulado con su rastro en la auditoría y vale el nuevo', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Doble conteo',
      usuario: 'dobleconteo',
      modulos: ['terceros', 'libro-de-compras', 'inventarios', 'cuentas-por-cobrar'],
    });
    const articuloId = await crearArticulo(cuenta.propietario, await crearReferencias(cuenta.propietario));
    await comoPropietario(
      `insert into inventarios.saldos_de_articulos (empresa_id, articulo_id, cantidad, valor, costo_promedio)
       values ($1, $2, 10, 50.00, 5)`,
      [cuenta.empresaId, articuloId],
    );
    const apagar = (valor: string) =>
      cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ controlDeExistencias: false, conteo: { valor } }));

    expect((await apagar('100.00')).estado).toBe(200);
    expect((await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio())).estado).toBe(200);
    const segundo = await apagar('120.50');

    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(200);
    const filas = await conteos(cuenta.empresaId);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({ estado: 'anulada', valor: '100.00' });
    expect(filas[0]!.motivo_de_anulacion).toContain('Reemplazado');
    expect(filas[1]).toMatchObject({ estado: 'vigente', valor: '120.50' });
    const anulaciones = (await auditoriaDe('cuentas-por-cobrar.inventarios-periodicos', cuenta.empresaId)).filter(
      (fila) => fila.accion === 'anular',
    );
    expect(anulaciones).toHaveLength(1);
    expect(anulaciones[0]!.anterior).toMatchObject({ valorCentavos: 10_000 });
  });
});
