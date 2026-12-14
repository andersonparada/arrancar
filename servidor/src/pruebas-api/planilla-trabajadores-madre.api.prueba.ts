import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  rastroDe,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;

const conPersonaNueva = async () => ({ ...escenario, terceroId: await nuevaPersona(cuenta) });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Madres trabajadoras',
    usuario: 'propietariomadrestrabajadoras',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
});

describe('madre trabajadora (§23.3)', () => {
  it('una trabajadora se da de alta como madre y queda marcada en la ficha', async () => {
    const alta = altaDeTrabajador(await conPersonaNueva(), { trabajador: { sexo: 'F', esMadre: true } });

    const creada = await cuenta.propietario.post(RUTA, alta);

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo.trabajador.esMadre).toBe(true);
  });

  it('por omisión no es madre', async () => {
    const creada = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));

    expect(creada.cuerpo.trabajador.esMadre).toBe(false);
  });

  it('un trabajador de sexo M no puede marcarse como madre (400)', async () => {
    const alta = altaDeTrabajador(await conPersonaNueva(), { trabajador: { sexo: 'M', esMadre: true } });

    const respuesta = await cuenta.propietario.post(RUTA, alta);

    expect(respuesta.estado).toBe(400);
  });

  it('cambiarla es una corrección auditada con el antes y el después', async () => {
    const creada = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(await conPersonaNueva(), { trabajador: { sexo: 'F' } }),
    );
    const { trabajador } = creada.cuerpo;
    const edicion = {
      terceroId: trabajador.terceroId,
      codigo: trabajador.codigo,
      sexo: 'F',
      fechaDeNacimiento: trabajador.fechaDeNacimiento,
      nacionalidad: 'GT',
      vecindadDepartamentoCodigo: '01',
      vecindadMunicipioCodigo: '01',
      formaDePago: 'efectivo',
      esMadre: true,
    };

    const editada = await cuenta.propietario.put(`${RUTA}/${trabajador.id}`, edicion);

    expect(editada.estado, JSON.stringify(editada.cuerpo)).toBe(200);
    expect(editada.cuerpo.trabajador.esMadre).toBe(true);
    const correccion = (await rastroDe('planilla.trabajadores', trabajador.id)).find(
      (fila) => fila.accion === 'corregir',
    );
    expect(correccion?.anterior.antes.esMadre).toBe(false);
    expect(correccion?.anterior.despues.esMadre).toBe(true);
  });

  it('editar sin la marca de madre no la borra (PL-6)', async () => {
    const creada = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(await conPersonaNueva(), { trabajador: { sexo: 'F', esMadre: true } }),
    );
    const { trabajador } = creada.cuerpo;
    const edicion = {
      terceroId: trabajador.terceroId,
      codigo: trabajador.codigo,
      sexo: 'F',
      fechaDeNacimiento: trabajador.fechaDeNacimiento,
      nacionalidad: 'GT',
      vecindadDepartamentoCodigo: '01',
      vecindadMunicipioCodigo: '01',
      formaDePago: 'efectivo',
    };

    const editada = await cuenta.propietario.put(`${RUTA}/${trabajador.id}`, edicion);

    expect(editada.estado, JSON.stringify(editada.cuerpo)).toBe(200);
    expect(editada.cuerpo.trabajador.esMadre).toBe(true);
  });
});
