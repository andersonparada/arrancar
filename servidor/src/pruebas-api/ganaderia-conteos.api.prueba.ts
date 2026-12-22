import { beforeAll, describe, expect, it } from 'vitest';
import { auditadas } from './soporte/ayudantes-de-sanidad.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_CONTEOS as RUTA,
  abrirConteo,
  contarEnConteo,
  nuevoAnimalDeConteo,
  nuevoPotreroDeConteo,
  vacas,
} from './ganaderia-conteos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;
let otraFinca: string;
let tipoId: string;
let n = 0;

const nuevoAnimal = (cambios: Record<string, unknown> = {}) => nuevoAnimalDeConteo(cuenta, finca, cambios);
const abrir = (cambios: Record<string, unknown> = {}) => abrirConteo(cuenta, finca, cambios);
const nuevoPotrero = (localidadId: string) =>
  nuevoPotreroDeConteo(cuenta, { localidadId, tipoId, codigo: `CNT-${++n}` });
const contar = (id: string, lineas: unknown[], usuario: ClienteApi = cuenta.propietario) =>
  contarEnConteo(usuario, id, lineas);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Conteos', usuario: 'propietarioconteos', modulos });
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'CNT-1');
  otraFinca = await crearLocalidadDePrueba(cuenta.propietario, 'CNT-2');
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
});

describe('el conteo físico por API', () => {
  it('cuenta por arete, cierra con la foto del sistema, lista al faltante y lo da de baja', async () => {
    const [a1, a2, a3] = [await nuevoAnimal(), await nuevoAnimal(), await nuevoAnimal()];
    const id = await abrir();
    await contar(id, [vacas(2)]);
    expect((await cuenta.propietario.put(`${RUTA}/${id}/animales`, { animalIds: [a1, a2] })).estado).toBe(200);

    const cerrado = await cuenta.propietario.post(`${RUTA}/${id}/cierre`);

    expect(cerrado.cuerpo).toMatchObject({
      estado: 'cerrado',
      totalContadas: 2,
      totalEnSistema: 3,
      animalesContados: 2,
    });
    expect(cerrado.cuerpo.lineas[0]).toMatchObject({ cabezasEnSistema: 3, diferencia: -1, clase: 'faltante' });
    const faltantes = await cuenta.propietario.get(`${RUTA}/${id}/faltantes`);
    expect(faltantes.cuerpo).toHaveLength(1);
    expect(faltantes.cuerpo[0]).toMatchObject({ animalId: a3, categoria: 'vaca', propiedad: 'propio' });

    const baja = await cuenta.propietario.post(`${RUTA}/${id}/faltantes`, { animalId: a3, tipo: 'extravio' });

    expect(baja.estado).toBe(201);
    expect(baja.cuerpo.baja).toMatchObject({ animalId: a3, tipo: 'extravio', fecha: '2026-12-10' });
    expect((await cuenta.propietario.get(`${RUTA}/${id}/faltantes`)).cuerpo).toEqual([]);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.lineas[0].cabezasEnSistema).toBe(3);
  });

  it('la foto del sistema respeta la fecha: un animal dado de alta después o dado de baja antes no cuenta', async () => {
    const dentro = await nuevoAnimal({ localidadId: otraFinca, fechaDeAlta: '2026-10-01' });
    await nuevoAnimal({ localidadId: otraFinca, fechaDeAlta: '2026-11-15' });
    const salido = await nuevoAnimal({ localidadId: otraFinca, fechaDeAlta: '2026-10-01' });
    const baja = { animalId: salido, fecha: '2026-10-20', tipo: 'muerte', causa: 'enfermedad' };
    expect((await cuenta.propietario.post('/api/ganaderia/bajas', baja)).estado).toBe(201);
    const id = await abrir({ localidadId: otraFinca, fecha: '2026-11-01' });
    await cuenta.propietario.put(`${RUTA}/${id}/animales`, { animalIds: [dentro] });
    await contar(id, [vacas(1)]);

    const cerrado = await cuenta.propietario.post(`${RUTA}/${id}/cierre`);

    expect(cerrado.cuerpo.lineas[0]).toMatchObject({ cabezasEnSistema: 1, diferencia: 0, clase: 'cuadra' });
  });

  it('el conteo cerrado muestra también los cortes del sistema que nadie contó', async () => {
    const fincaDeToros = await crearLocalidadDePrueba(cuenta.propietario, 'CNT-3');
    await nuevoAnimalDeConteo(cuenta, fincaDeToros);
    await nuevoAnimalDeConteo(cuenta, fincaDeToros, { sexo: 'macho', categoria: 'toro', proposito: 'cria' });
    await nuevoAnimalDeConteo(cuenta, fincaDeToros, { sexo: 'macho', categoria: 'toro', proposito: 'cria' });
    const id = await abrirConteo(cuenta, fincaDeToros, { fecha: '2026-12-11' });
    await contar(id, [vacas(1)]);

    const cerrado = await cuenta.propietario.post(`${RUTA}/${id}/cierre`);

    expect(cerrado.cuerpo).toMatchObject({ totalContadas: 1, totalEnSistema: 3 });
    const toros = cerrado.cuerpo.lineas.find((l: { categoria: string }) => l.categoria === 'toro');
    expect(toros).toMatchObject({ cabezasContadas: 0, cabezasEnSistema: 2, diferencia: -2, clase: 'faltante' });
  });

  it('cuenta por potrero y rechaza uno de otra finca o un potrero en un conteo por finca', async () => {
    const potrero = await nuevoPotrero(finca);
    const ajeno = await nuevoPotrero(otraFinca);
    await nuevoAnimal({ parcelaId: potrero });
    const id = await abrir({ fecha: '2026-12-11', alcance: 'potrero' });
    const porFinca = await abrir({ fecha: '2026-12-11' });

    const enFinca = await contar(porFinca, [vacas(1, { parcelaId: potrero })]);
    const deOtraFinca = await contar(id, [vacas(1, { parcelaId: ajeno })]);
    const bien = await contar(id, [vacas(1, { parcelaId: potrero })]);

    expect([enFinca.estado, enFinca.cuerpo.error.codigo]).toEqual([400, 'conteo_invalido']);
    expect([deOtraFinca.estado, deOtraFinca.cuerpo.error.codigo]).toEqual([400, 'conteo_invalido']);
    expect(bien.estado).toBe(200);
    const cerrado = await cuenta.propietario.post(`${RUTA}/${id}/cierre`);
    expect(cerrado.cuerpo.lineas[0]).toMatchObject({ parcelaId: potrero, cabezasEnSistema: 1, clase: 'cuadra' });
  });

  it('por potrero, «Sin potrero» es un corte: se cuenta, cierra y sus faltantes se dan de baja', async () => {
    const fincaMixta = await crearLocalidadDePrueba(cuenta.propietario, 'CNT-4');
    const potrero = await nuevoPotrero(fincaMixta);
    const enPotrero = await nuevoAnimalDeConteo(cuenta, fincaMixta, { parcelaId: potrero });
    const sinPotrero = await nuevoAnimalDeConteo(cuenta, fincaMixta);
    const id = await abrirConteo(cuenta, fincaMixta);
    const contado = await cuenta.propietario.put(`${RUTA}/${id}/lineas`, {
      alcance: 'potrero',
      lineas: [vacas(1, { parcelaId: potrero })],
    });
    await cuenta.propietario.put(`${RUTA}/${id}/animales`, { animalIds: [enPotrero] });

    const cerrado = await cuenta.propietario.post(`${RUTA}/${id}/cierre`);

    expect(contado.cuerpo.alcance).toBe('potrero');
    expect(cerrado.cuerpo).toMatchObject({ alcance: 'potrero', totalContadas: 1, totalEnSistema: 2 });
    expect(cerrado.cuerpo.lineas[1]).toMatchObject({ parcelaId: null, cabezasEnSistema: 1, clase: 'faltante' });
    const reporte = await cuenta.propietario.get(`/api/ganaderia/reportes/conteo-contra-el-sistema?conteoId=${id}`);
    expect(reporte.cuerpo.cortes.map((c: { potrero: string }) => c.potrero)).toEqual(['CNT-' + n, 'Sin potrero']);
    const baja = await cuenta.propietario.post(`${RUTA}/${id}/faltantes`, { animalId: sinPotrero, tipo: 'robo' });
    expect(baja.estado).toBe(201);
  });

  it('abre con el alcance que la empresa configuró', async () => {
    const clave = 'ganaderia.conteos.alcance_predeterminado';
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const cambiada = await entorno.soporte.put(`/api/configuracion/${clave}`, { nivel: 'empresa', valor: 'potrero' });
    expect(cambiada.estado).toBeLessThan(300);

    const id = await abrir({ fecha: '2026-12-07' });

    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.alcance).toBe('potrero');
    await entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa`);
  });

  it('cerrado ya no se edita; rechaza fecha futura, cerrar vacío, categorías ajenas y cortes repetidos', async () => {
    const id = await abrir({ fecha: '2026-12-12' });
    const vacio = await cuenta.propietario.post(`${RUTA}/${id}/cierre`);
    const ajena = await contar(id, [vacas(1, { categoria: 'cerda' })]);
    const repetido = await contar(id, [vacas(1), vacas(2)]);
    await contar(id, [vacas(1)]);
    await cuenta.propietario.post(`${RUTA}/${id}/cierre`);
    const editado = await contar(id, [vacas(5)]);
    const futuro = await cuenta.propietario.post(RUTA, {
      localidadId: finca,
      fecha: '2999-01-01',
      responsable: 'Pedro',
    });

    expect(vacio.cuerpo.error.codigo).toBe('conteo_invalido');
    expect(ajena.cuerpo.error.codigo).toBe('conteo_invalido');
    expect(repetido.cuerpo.error.codigo).toBe('conteo_invalido');
    expect(editado.cuerpo.error.codigo).toBe('conteo_cerrado');
    expect(futuro.estado).toBe(400);
  });

  it('rechaza como faltante al animal que sí se vio y no deja pedir faltantes de un conteo abierto', async () => {
    const [visto, perdido] = [await nuevoAnimal(), await nuevoAnimal()];
    const id = await abrir({ fecha: '2026-12-13' });
    await contar(id, [vacas(1)]);
    await cuenta.propietario.put(`${RUTA}/${id}/animales`, { animalIds: [visto] });
    const abierto = await cuenta.propietario.get(`${RUTA}/${id}/faltantes`);
    await cuenta.propietario.post(`${RUTA}/${id}/cierre`);

    const delVisto = await cuenta.propietario.post(`${RUTA}/${id}/faltantes`, { animalId: visto, tipo: 'robo' });
    const delPerdido = await cuenta.propietario.post(`${RUTA}/${id}/faltantes`, { animalId: perdido, tipo: 'robo' });

    expect(abierto.cuerpo.error.codigo).toBe('conteo_sin_cerrar');
    expect(delVisto.cuerpo.error.codigo).toBe('faltante_no_corresponde');
    expect(delPerdido.estado).toBe(201);
  });
});

describe('anular, jornadas y animales vistos', () => {
  it('anula con motivo, deja el rastro con sus líneas y ya no se puede anular otra vez', async () => {
    const id = await abrir({ fecha: '2026-12-09' });
    await contar(id, [vacas(4)]);

    const anulado = await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, {
      motivo: 'Se contó la finca equivocada',
    });
    const otraVez = await cuenta.propietario.post(`${RUTA}/${id}/anulacion`, {
      motivo: 'Se contó la finca equivocada',
    });

    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se contó la finca equivocada' });
    expect(otraVez.estado).toBeGreaterThanOrEqual(400);
    expect(await auditadas('ganaderia.conteos', 'anular', id)).toHaveLength(1);
    const rastro = await comoPropietario<{ anterior: { lineas: unknown[] } }>(
      `select anterior from core.auditoria where recurso = 'ganaderia.conteos' and registro_id = $1`,
      [id],
    );
    expect(rastro[0]?.anterior.lineas).toHaveLength(1);
  });

  it('una jornada con conteos no se elimina y el conteo exige una jornada de su finca y de conteo', async () => {
    const jornada = (cambios: Record<string, unknown>) =>
      cuenta.propietario.post('/api/ganaderia/jornadas', {
        fecha: '2026-12-10',
        localidadId: finca,
        loteId: null,
        actividad: 'conteo',
        responsable: 'Pedro',
        ...cambios,
      });
    const buena = (await jornada({})).cuerpo.id as string;
    const deOtraActividad = (await jornada({ actividad: 'pesaje' })).cuerpo.id as string;
    const deOtraFinca = (await jornada({ localidadId: otraFinca })).cuerpo.id as string;

    const mala = await cuenta.propietario.post(RUTA, {
      localidadId: finca,
      fecha: '2026-12-10',
      responsable: 'Pedro',
      jornadaId: deOtraActividad,
    });
    const ajena = await cuenta.propietario.post(RUTA, {
      localidadId: finca,
      fecha: '2026-12-10',
      responsable: 'Pedro',
      jornadaId: deOtraFinca,
    });
    await abrir({ jornadaId: buena });
    const eliminada = await cuenta.propietario.delete(`/api/ganaderia/jornadas/${buena}`);

    expect(mala.cuerpo.error.codigo).toBe('conteo_invalido');
    expect(ajena.cuerpo.error.codigo).toBe('conteo_invalido');
    expect(eliminada.cuerpo.error.codigo).toBe('jornada_con_conteos');
    expect((await cuenta.propietario.get(`/api/ganaderia/jornadas/${buena}`)).estado).toBe(200);
  });

  it('no abre un conteo en una jornada cerrada', async () => {
    const jornada = await cuenta.propietario.post('/api/ganaderia/jornadas', {
      fecha: '2026-12-10',
      localidadId: finca,
      loteId: null,
      actividad: 'conteo',
      responsable: 'Pedro',
    });
    const id = jornada.cuerpo.id as string;
    await cuenta.propietario.post(`/api/ganaderia/jornadas/${id}/cierre`, {});
    const respuesta = await cuenta.propietario.post(RUTA, {
      localidadId: finca,
      fecha: '2026-12-10',
      responsable: 'Pedro',
      jornadaId: id,
    });
    expect(respuesta.cuerpo.error.codigo).toBe('jornada_cerrada');
  });

  it('un animal visto en un conteo ya tiene historia: no se elimina', async () => {
    const animalId = await nuevoAnimal();
    const id = await abrir({ fecha: '2026-12-08' });
    await cuenta.propietario.put(`${RUTA}/${id}/animales`, { animalIds: [animalId] });

    const eliminado = await cuenta.propietario.delete(`/api/ganaderia/animales/${animalId}`);

    expect(eliminado.cuerpo.error.codigo).toBe('animal_con_historia');
  });

  it('las tablas del conteo no se borran y solo cambian las columnas de su cierre y anulación', async () => {
    const [filas] = await comoPropietario<{ borrar: boolean; cabezas: boolean; estado: boolean; cerrado: boolean }>(
      `select has_table_privilege('arrancar_app', 'ganaderia.conteos', 'delete') as borrar,
              has_column_privilege('arrancar_app', 'ganaderia.conteos', 'responsable', 'update') as cabezas,
              has_column_privilege('arrancar_app', 'ganaderia.conteos', 'estado', 'update') as estado,
              has_column_privilege('arrancar_app', 'ganaderia.conteos', 'cerrado_en', 'update') as cerrado`,
      [],
    );
    expect(filas).toEqual({ borrar: false, cabezas: false, estado: true, cerrado: true });
    const [alcance] = await comoPropietario<{ cambia: boolean }>(
      `select has_column_privilege('arrancar_app', 'ganaderia.conteos', 'alcance', 'update') as cambia`,
      [],
    );
    expect(alcance?.cambia).toBe(true);
  });
});
