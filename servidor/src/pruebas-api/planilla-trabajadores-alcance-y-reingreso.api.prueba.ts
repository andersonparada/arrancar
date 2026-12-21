import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const GRUPOS = '/api/planilla/grupos-de-pago';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let otro: EscenarioDeTrabajadores;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance y reingreso',
    usuario: 'propietarioalcancereingreso',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  otro = await prepararEscenario(cuenta);
});

describe('eliminar una condición de una relación que ya terminó', () => {
  it('reabre la anterior hasta el fin de su relación y no mueve al trabajador de la relación vigente', async () => {
    const terceroId = await nuevaPersona(cuenta);
    const alta = await cuenta.propietario.post(RUTA, altaDeTrabajador({ ...escenario, terceroId }));
    const id = alta.cuerpo.trabajador.id;
    const segunda = { ...altaDeTrabajador(otro).condicion, vigenteDesde: '2026-04-01' };
    await cuenta.propietario.post(`${RUTA}/${id}/condiciones`, segunda);
    await cuenta.propietario.post(`${RUTA}/${id}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: '2026-04-30',
      causaDeFin: 'renuncia',
      constaPorEscrito: true,
    });
    const reingreso = await cuenta.propietario.post(`${RUTA}/${id}/relaciones`, {
      relacion: {
        ...altaDeTrabajador(escenario).relacion,
        fechaDeInicio: '2026-09-01',
        fechaDeFinEstimada: '2026-12-15',
      },
      condicion: altaDeTrabajador(escenario).condicion,
    });
    expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
    const intermedia = reingreso.cuerpo.condiciones.find(
      (c: { vigenteDesde: string }) => c.vigenteDesde === '2026-04-01',
    );

    const eliminada = await cuenta.propietario.delete(`/api/planilla/condiciones/${intermedia.id}`);

    expect(eliminada.estado, JSON.stringify(eliminada.cuerpo)).toBe(200);
    const vieja = eliminada.cuerpo.condiciones.find((c: { vigenteDesde: string }) => c.vigenteDesde === '2026-03-02');
    expect(vieja.vigenteHasta).toBe('2026-04-30');
    const [fila] = await comoPropietario<{ localidad_id: string }>(
      'select localidad_id from planilla.trabajadores where id = $1',
      [id],
    );
    expect(fila!.localidad_id).toBe(escenario.localidadId);
    const relaciones = await comoPropietario<{ localidad_id: string }>(
      'select localidad_id from planilla.relaciones_laborales where trabajador_id = $1',
      [id],
    );
    expect(new Set(relaciones.map((r) => r.localidad_id))).toEqual(new Set([escenario.localidadId]));
  });
});

describe('la localidad de un grupo con quien solo ve una localidad (§5.10)', () => {
  it('no se fija si hay condiciones de otra localidad que quien edita no ve', async () => {
    const propia = escenario.localidadId;
    await cuenta.propietario.post(RUTA, altaDeTrabajador({ ...otro, terceroId: await nuevaPersona(cuenta) }));
    const grupo = (await cuenta.propietario.get(`${GRUPOS}/${otro.grupoDePagoId}`)).cuerpo;
    const editor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Editor',
      apellidos: 'Parcial',
      permisos: [
        'empresas.localidades.ver',
        'planilla.grupos-de-pago.ver-todos',
        'planilla.grupos-de-pago.ver',
        'planilla.grupos-de-pago.editar',
      ],
    });
    const usuarioId = (await editor.get('/api/sesion')).cuerpo.usuario.id as string;
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [propia] });

    const respuesta = await editor.put(`${GRUPOS}/${grupo.id}`, { ...grupo, id: undefined, localidadId: propia });

    expect([respuesta.estado, respuesta.cuerpo.error?.codigo]).toEqual([
      422,
      'planilla_grupo_con_condiciones_de_otra_localidad',
    ]);
    expect((await cuenta.propietario.get(`${GRUPOS}/${grupo.id}`)).cuerpo.localidadId).toBeNull();
  });
});
