import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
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
const VER_TODO = ['empresas.localidades.ver-todas', 'planilla.grupos-de-pago.ver-todos'];
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;

const conPersonaNueva = async () => ({ ...escenario, terceroId: await nuevaPersona(cuenta) });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Seguridad de trabajadores',
    usuario: 'propietarioseguridadplanilla',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
});

describe('crear una condición o reingresar exige ver montos (§21.2)', () => {
  it('quien solo edita trabajadores no puede crear condición ni reingresar', async () => {
    const creado = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    const id = creado.cuerpo.trabajador.id;
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Edita',
      apellidos: 'SinMontos',
      permisos: [...VER_TODO, 'planilla.trabajadores.ver', 'planilla.trabajadores.editar'],
    });
    const nueva = { ...altaDeTrabajador(escenario).condicion, vigenteDesde: '2026-04-01' };

    const condicion = await sinMontos.post(`${RUTA}/${id}/condiciones`, nueva);
    const reingreso = await sinMontos.post(`${RUTA}/${id}/relaciones`, {
      relacion: altaDeTrabajador(escenario).relacion,
      condicion: altaDeTrabajador(escenario).condicion,
    });

    expect([condicion.estado, condicion.cuerpo.error.codigo]).toEqual([400, 'montos_sin_permiso']);
    expect(reingreso.cuerpo.error.codigo).toBe('montos_sin_permiso');
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.condiciones).toHaveLength(1);
  });
});

describe('la idempotencia es por usuario (S17)', () => {
  it('otro usuario con la misma clave recibe 409 y no la respuesta del primero', async () => {
    const otro = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Otro',
      apellidos: 'Usuario',
      permisos: [...VER_TODO, 'planilla.trabajadores.ver', 'planilla.trabajadores.crear'],
    });
    const clave = randomUUID();
    const lote = {
      claveDeIdempotencia: clave,
      localidadId: escenario.localidadId,
      puestoId: escenario.puestoId,
      grupoDePagoId: escenario.grupoDePagoId,
      fechaDeInicio: '2026-03-02',
      fechaDeFinEstimada: '2026-06-30',
      descripcionDelHecho: 'Fin de la cosecha de tabaco 2026',
      personas: [
        {
          nombres: `Clave${Date.now()}`,
          apellidos: 'Compartida',
          dpi: null,
          nit: null,
          sexo: 'M',
          vecindadDepartamentoCodigo: '01',
          vecindadMunicipioCodigo: '01',
          fechaDeNacimiento: null,
          declaraMayoriaDeEdad: true,
        },
      ],
    };

    const primera = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote);
    const ajena = await otro.post(`${RUTA}/alta-rapida`, lote);
    const propia = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote);

    expect(primera.estado).toBe(201);
    expect(ajena.estado).toBe(409);
    expect(propia.cuerpo).toEqual(primera.cuerpo);
  });
});

describe('la localidad de un grupo no cambia si hay condiciones de otra (§5.10)', () => {
  it('rechaza fijar una localidad distinta de la de sus condiciones y admite la misma', async () => {
    const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
    const otra = await cuenta.propietario.post('/api/empresas/localidades', {
      codigo: 'OTRA-1',
      nombre: 'Otra finca',
      tipoId: tipos[0]!.id,
      codigoEstablecimientoSat: null,
      nombreComercialSat: null,
      departamentoCodigo: '01',
      municipioCodigo: '01',
      direccion: 'Km 20',
      activo: true,
    });
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    const grupo = (await cuenta.propietario.get(`${GRUPOS}/${escenario.grupoDePagoId}`)).cuerpo;
    const cambio = (localidadId: string | null) => ({ ...grupo, id: undefined, localidadId });

    const distinta = await cuenta.propietario.put(`${GRUPOS}/${grupo.id}`, cambio(otra.cuerpo.id));
    const misma = await cuenta.propietario.put(`${GRUPOS}/${grupo.id}`, cambio(escenario.localidadId));

    expect([distinta.estado, distinta.cuerpo.error?.codigo ?? distinta.cuerpo]).toEqual([
      422,
      'planilla_grupo_con_condiciones_de_otra_localidad',
    ]);
    expect(misma.estado, JSON.stringify(misma.cuerpo)).toBe(200);
  });
});
