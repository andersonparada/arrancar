import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { nuevaPersona, rastroDe } from './planilla-trabajadores.soporte.js';
import { anotarJornada, crearCuadrilla, cuadrillaPropia, RUTA_DE_CUADRILLAS } from './planilla-cuadrillas.soporte.js';

/** El catálogo de cuadrillas (PL-CU): reglas, estados, montos, Excel y aislamiento entre empresas. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
const modulos = ['terceros', 'planilla'];

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Cuadrillas', usuario: 'propietariocuadrillas', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Cuadrillas ajena', usuario: 'propietariocuadrillasaj', modulos });
  escenario = await prepararPlanilla(cuenta);
});

async function contratista() {
  const terceroId = await nuevaPersona(cuenta, { esProveedor: true });
  return {
    nombre: `Contratista ${terceroId.slice(0, 6)}`,
    clase: 'contratista',
    localidadId: escenario.localidadId,
    contratistaTerceroId: terceroId,
    contratoEscrito: false,
    mediosPropios: false,
    empresaDirigeElTrabajo: true,
    documentoDeCobro: 'factura',
    tarifaDiaria: '143.21',
    vigenteDesde: '2026-03-02',
  };
}

describe('cuadrillas por API', () => {
  it('una propia se crea, se edita, se cierra, se reabre y se elimina con su rastro', async () => {
    const datos = cuadrillaPropia(escenario);
    const id = await crearCuadrilla(cuenta, datos);
    const ruta = `${RUTA_DE_CUADRILLAS}/${id}`;

    const editada = await cuenta.propietario.put(ruta, { ...datos, observaciones: 'De madrugada' });
    const cerrada = await cuenta.propietario.post(`${ruta}/cerrar`, { vigenteHasta: '2026-04-30' });
    const reabierta = await cuenta.propietario.post(`${ruta}/reabrir`, { vigenteHasta: null });
    const eliminada = await cuenta.propietario.delete(ruta);

    expect([editada.estado, cerrada.estado, reabierta.estado, eliminada.estado]).toEqual([200, 200, 200, 204]);
    expect((await rastroDe('planilla.cuadrillas', id)).map((e) => e.accion)).toEqual(
      expect.arrayContaining(['cerrar', 'eliminar']),
    );
  });

  it('rechaza una propia sin grupo y no deja eliminar la que tiene jornadas', async () => {
    const sinGrupo = await cuenta.propietario.post(
      RUTA_DE_CUADRILLAS,
      cuadrillaPropia(escenario, { grupoDePagoId: null }),
    );
    const id = await crearCuadrilla(cuenta, cuadrillaPropia(escenario));
    await anotarJornada(cuenta, { cuadrillaId: id, localidadId: escenario.localidadId, fecha: '2026-03-03' });

    const eliminada = await cuenta.propietario.delete(`${RUTA_DE_CUADRILLAS}/${id}`);

    expect(sinGrupo.cuerpo.error.codigo).toBe('cuadrilla_invalida');
    expect(eliminada.estado).toBe(409);
  });

  it('la de contratista dice por qué puede ser intermediario y sus tarifas solo las ve quien ve montos', async () => {
    const id = await crearCuadrilla(cuenta, await contratista());
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos cuadrillas',
      permisos: ['planilla.cuadrillas.ver', 'planilla.cuadrillas.exportar', 'empresas.localidades.ver-todas'],
    });

    const conTodo = await cuenta.propietario.get(`${RUTA_DE_CUADRILLAS}/${id}`);
    const sinCifras = await sinMontos.get(`${RUTA_DE_CUADRILLAS}/${id}`);

    expect(conTodo.cuerpo.tarifaDiaria).toBe('143.21');
    expect(conTodo.cuerpo.motivosDeIntermediario.length).toBeGreaterThan(0);
    expect(JSON.stringify(sinCifras.cuerpo)).not.toContain('143.21');
    expect((await sinMontos.get(`${RUTA_DE_CUADRILLAS}/exportar`)).estado).toBe(403);
    expect((await cuenta.propietario.get(`${RUTA_DE_CUADRILLAS}/exportar`)).estado).toBe(200);
  });

  it('otra empresa no la ve', async () => {
    const id = await crearCuadrilla(cuenta, cuadrillaPropia(escenario));

    expect((await ajena.propietario.get(`${RUTA_DE_CUADRILLAS}/${id}`)).estado).toBe(404);
    expect((await ajena.propietario.get(RUTA_DE_CUADRILLAS)).cuerpo).toEqual([]);
  });
});
