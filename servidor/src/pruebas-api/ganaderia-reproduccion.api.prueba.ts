import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const SERVICIOS = '/api/ganaderia/servicios';
const DIAGNOSTICOS = '/api/ganaderia/diagnosticos';
const PARTOS = '/api/ganaderia/partos';
const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const alta = (cambios: Record<string, unknown> = {}) => ({
  arete: `RE${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'leche',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  fierroAjeno: 'Fierro X',
  ...cambios,
});

const nuevoAnimal = async (cambios: Record<string, unknown> = {}): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, alta(cambios));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const servicio = (hembraId: string, cambios: Record<string, unknown> = {}) => ({
  hembraId,
  fecha: '2026-09-05',
  tipo: 'monta_natural',
  toroExterno: 'Toro del vecino',
  ...cambios,
});

const diagnostico = (hembraId: string, cambios: Record<string, unknown> = {}) => ({
  hembraId,
  fecha: '2026-10-05',
  metodo: 'palpacion',
  resultado: 'prenada',
  diasDeGestacion: 30,
  ...cambios,
});

const cria = (cambios: Record<string, unknown> = {}) => ({ sexo: 'hembra', arete: `CR${++contador}`, ...cambios });

const parto = (madreId: string, cambios: Record<string, unknown> = {}) => ({
  madreId,
  fecha: '2026-10-10',
  tipo: 'normal',
  crias: [cria({ pesoAlNacerKg: '32' })],
  ...cambios,
});

const reproduccionDe = async (animalId: string) =>
  (await cuenta.propietario.get(`${ANIMALES}/${animalId}/reproduccion`)).cuerpo;

const auditadas = (recurso: string, accion: string, registroId?: string) =>
  comoPropietario(
    `select 1 from core.auditoria where recurso = $1 and accion = $2 and ($3::text is null or registro_id = $3::text)`,
    [recurso, accion, registroId ?? null],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Reproducción', usuario: 'propietarioreprod', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajenarep', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'REP-1');
});

describe('el ciclo reproductivo por API', () => {
  it('del servicio al parto: el estado cambia, la cría nace en el hato y la lactancia se abre', async () => {
    const vacaId = await nuevoAnimal();
    expect((await reproduccionDe(vacaId)).estado).toBe('vacia');

    const dado = await cuenta.propietario.post(SERVICIOS, servicio(vacaId));
    expect(dado.estado).toBe(201);
    expect((await reproduccionDe(vacaId)).estado).toBe('servida');

    const diag = await cuenta.propietario.post(DIAGNOSTICOS, diagnostico(vacaId));
    expect(diag.cuerpo.diagnostico.fechaProbableDeParto).toBe('2027-06-15');
    const preñada = await reproduccionDe(vacaId);
    expect(preñada).toMatchObject({ estado: 'prenada', fechaProbableDeParto: '2027-06-15' });

    const nacido = await cuenta.propietario.post(PARTOS, parto(vacaId));
    expect(nacido.estado).toBe(201);
    expect(nacido.cuerpo).toMatchObject({ lactanciaAbierta: true, parto: { criasVivas: 1, estado: 'vigente' } });
    const criaId = nacido.cuerpo.crias[0].id as string;
    const ficha = await cuenta.propietario.get(`${ANIMALES}/${criaId}`);
    expect(ficha.cuerpo).toMatchObject({ origen: 'nacimiento', especie: 'bovino', madreId: vacaId, localidadId });

    const despues = await reproduccionDe(vacaId);
    expect(despues.estado).toBe('parida');
    expect(despues.lactanciaVigente).toMatchObject({ desde: '2026-10-10', hasta: null });
  });

  it('secar cierra la lactancia y la cría se desteta con su peso', async () => {
    const vacaId = await nuevoAnimal();
    const nacido = await cuenta.propietario.post(PARTOS, parto(vacaId));
    const criaId = nacido.cuerpo.crias[0].id as string;

    const secada = await cuenta.propietario.post(`${ANIMALES}/${vacaId}/secado`, { fecha: '2026-11-20' });
    const sinLactancia = await cuenta.propietario.post(`${ANIMALES}/${vacaId}/secado`, { fecha: '2026-11-21' });
    const destetada = await cuenta.propietario.post(`${ANIMALES}/${criaId}/destete`, {
      fecha: '2026-11-25',
      pesoKg: '180',
    });

    expect(secada.cuerpo).toMatchObject({ hasta: '2026-11-20', motivoDeCierre: 'secado' });
    expect(sinLactancia.cuerpo.error.codigo).toBe('lactancia_no_abierta');
    expect(destetada.cuerpo.categoria).toBe('destete_hembra');
    expect((await reproduccionDe(vacaId)).estado).toBe('seca');
  });
});

describe('validaciones por API', () => {
  it('rechaza machos, fecha futura, fecha anterior al alta, crías de más y campos extra', async () => {
    const vacaId = await nuevoAnimal();
    const toroId = await nuevoAnimal({ sexo: 'macho', categoria: 'toro', proposito: 'reproductor' });
    const muchas = Array.from({ length: 5 }, () => cria());

    const macho = await cuenta.propietario.post(SERVICIOS, servicio(toroId));
    const futuro = await cuenta.propietario.post(SERVICIOS, servicio(vacaId, { fecha: '2999-01-01' }));
    const antes = await cuenta.propietario.post(SERVICIOS, servicio(vacaId, { fecha: '2026-08-01' }));
    const exceso = await cuenta.propietario.post(PARTOS, parto(vacaId, { crias: muchas }));
    const extra = await cuenta.propietario.post(SERVICIOS, { ...servicio(vacaId), extra: 1 });
    const sinDias = await cuenta.propietario.post(DIAGNOSTICOS, diagnostico(vacaId, { diasDeGestacion: null }));

    expect(macho.cuerpo.error.codigo).toBe('evento_solo_para_hembras');
    expect(futuro.cuerpo.error.codigo).toBe('fecha_futura');
    expect(antes.cuerpo.error.codigo).toBe('evento_fuera_de_la_vida');
    expect(exceso.cuerpo.error.codigo).toBe('crias_por_parto_fuera_de_rango');
    expect(extra.estado).toBe(400);
    expect(sinDias.estado).toBe(400);
    expect((await cuenta.propietario.get(`${ANIMALES}?busqueda=CR`)).cuerpo).not.toContainEqual(
      expect.objectContaining({ madreId: vacaId }),
    );
  });

  it('un solo parto vigente por madre y día', async () => {
    const vacaId = await nuevoAnimal();
    await cuenta.propietario.post(PARTOS, parto(vacaId));

    const otro = await cuenta.propietario.post(PARTOS, parto(vacaId, { crias: [cria()] }));

    expect(otro.estado).toBe(409);
    expect(otro.cuerpo.error.codigo).toBe('parto_ya_registrado');
  });

  it('el servicio ligado al parto debe ser de la misma hembra', async () => {
    const vacaId = await nuevoAnimal();
    const otraId = await nuevoAnimal();
    const ajeno = (await cuenta.propietario.post(SERVICIOS, servicio(otraId))).cuerpo.servicio.id;

    const respuesta = await cuenta.propietario.post(PARTOS, parto(vacaId, { servicioId: ajeno }));

    expect(respuesta.cuerpo.error.codigo).toBe('servicio_no_corresponde');
  });
});

describe('la clave de captura por API', () => {
  it('el reintento devuelve el mismo servicio (200) y otra fecha con la misma clave es un conflicto', async () => {
    const vacaId = await nuevoAnimal();
    const claveDeCaptura = crypto.randomUUID();
    const cuerpo = servicio(vacaId, { claveDeCaptura });

    const primero = await cuenta.propietario.post(SERVICIOS, cuerpo);
    const reintento = await cuenta.propietario.post(SERVICIOS, cuerpo);
    const distinto = await cuenta.propietario.post(SERVICIOS, { ...cuerpo, fecha: '2026-09-06' });

    expect(primero.estado).toBe(201);
    expect(reintento.estado).toBe(200);
    expect(reintento.cuerpo).toMatchObject({ repetido: true, servicio: { id: primero.cuerpo.servicio.id } });
    expect(distinto.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
    expect((await cuenta.propietario.get(`${SERVICIOS}?hembraId=${vacaId}`)).cuerpo).toHaveLength(1);
  });
});

describe('aislamiento y permisos por API', () => {
  it('la otra cuenta no ve la hembra ni sus eventos', async () => {
    const vacaId = await nuevoAnimal();
    const id = (await cuenta.propietario.post(SERVICIOS, servicio(vacaId))).cuerpo.servicio.id as string;

    expect((await otraCuenta.propietario.post(SERVICIOS, servicio(vacaId))).estado).toBe(404);
    expect((await otraCuenta.propietario.get(`${SERVICIOS}/${id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.delete(`${SERVICIOS}/${id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(`${ANIMALES}/${vacaId}/reproduccion`)).estado).toBe(404);
  });

  it('cada acción pide su permiso', async () => {
    const vacaId = await nuevoAnimal();
    const servicioId = (await cuenta.propietario.post(SERVICIOS, servicio(vacaId))).cuerpo.servicio.id as string;
    const partoId = (await cuenta.propietario.post(PARTOS, parto(vacaId))).cuerpo.parto.id as string;
    const soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'SoloVer',
      apellidos: 'Reproduccion',
      permisos: ['ganaderia.reproduccion.ver', 'ganaderia.animales.ver'],
    });

    expect((await soloVer.get(SERVICIOS)).estado).toBe(200);
    expect((await soloVer.post(SERVICIOS, servicio(vacaId, { fecha: '2026-09-06' }))).estado).toBe(403);
    expect((await soloVer.delete(`${SERVICIOS}/${servicioId}`)).estado).toBe(403);
    expect((await soloVer.post(`${PARTOS}/${partoId}/anulacion`, { motivo: 'No corresponde' })).estado).toBe(403);
  });
});

describe('anular un parto por API', () => {
  it('elimina a las crías y la lactancia, y deja el rastro permanente', async () => {
    const vacaId = await nuevoAnimal();
    const nacido = await cuenta.propietario.post(PARTOS, parto(vacaId));
    const partoId = nacido.cuerpo.parto.id as string;
    const criaId = nacido.cuerpo.crias[0].id as string;

    const directa = await cuenta.propietario.delete(`${ANIMALES}/${criaId}`);
    const anulado = await cuenta.propietario.post(`${PARTOS}/${partoId}/anulacion`, { motivo: 'Vaca equivocada' });
    const otraVez = await cuenta.propietario.post(`${PARTOS}/${partoId}/anulacion`, { motivo: 'Vaca equivocada' });

    expect(directa.estado).toBe(422);
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Vaca equivocada' });
    expect(otraVez.cuerpo.error.codigo).toBe('cambio_sin_efecto');
    expect((await cuenta.propietario.get(`${ANIMALES}/${criaId}`)).estado).toBe(404);
    expect((await reproduccionDe(vacaId)).lactanciaVigente).toBeNull();
    expect(await auditadas('ganaderia.reproduccion', 'anular', partoId)).toHaveLength(1);
    expect(await auditadas('ganaderia.animales', 'eliminar', criaId)).toHaveLength(1);
    const permanente = await comoPropietario(
      `select 1 from core.recursos_de_auditoria_permanente where recurso = 'ganaderia.reproduccion'`,
      [],
    );
    expect(permanente).toHaveLength(1);
  });

  it('no se anula si una cría ya tiene historia, y el motivo es obligatorio', async () => {
    const vacaId = await nuevoAnimal();
    const nacido = await cuenta.propietario.post(PARTOS, parto(vacaId));
    const partoId = nacido.cuerpo.parto.id as string;
    const criaId = nacido.cuerpo.crias[0].id as string;
    await cuenta.propietario.post('/api/ganaderia/pesajes', {
      animalId: criaId,
      fecha: '2026-10-20',
      pesoKg: '45',
      metodo: 'bascula',
    });

    const conHistoria = await cuenta.propietario.post(`${PARTOS}/${partoId}/anulacion`, { motivo: 'Vaca equivocada' });
    const sinMotivo = await cuenta.propietario.post(`${PARTOS}/${partoId}/anulacion`, { motivo: '' });

    expect(conHistoria.cuerpo.error.codigo).toBe('parto_con_crias_con_historia');
    expect(sinMotivo.estado).toBe(400);
    expect((await cuenta.propietario.get(`${PARTOS}/${partoId}`)).cuerpo.estado).toBe('vigente');
  });
});

describe('eliminar eventos de reproducción por API', () => {
  it('eliminar un servicio o un diagnóstico deja la auditoría', async () => {
    const vacaId = await nuevoAnimal();
    const servicioId = (await cuenta.propietario.post(SERVICIOS, servicio(vacaId))).cuerpo.servicio.id as string;
    const diagnosticoId = (await cuenta.propietario.post(DIAGNOSTICOS, diagnostico(vacaId))).cuerpo.diagnostico
      .id as string;

    expect((await cuenta.propietario.delete(`${SERVICIOS}/${servicioId}`)).estado).toBe(204);
    expect((await cuenta.propietario.delete(`${DIAGNOSTICOS}/${diagnosticoId}`)).estado).toBe(204);

    expect((await cuenta.propietario.get(`${SERVICIOS}/${servicioId}`)).estado).toBe(404);
    expect(await auditadas('ganaderia.reproduccion', 'eliminar', servicioId)).toHaveLength(1);
    expect(await auditadas('ganaderia.reproduccion', 'eliminar', diagnosticoId)).toHaveLength(1);
    expect((await reproduccionDe(vacaId)).estado).toBe('vacia');
  });

  it('eliminar una jornada lleva sus servicios y diagnósticos con su auditoría', async () => {
    const vacaId = await nuevoAnimal();
    const datos = { fecha: '2026-10-05', localidadId, actividad: 'palpacion', responsable: 'Doctor Juan' };
    const jornadaId = (await cuenta.propietario.post('/api/ganaderia/jornadas', datos)).cuerpo.id as string;
    const servicioId = (await cuenta.propietario.post(SERVICIOS, servicio(vacaId, { jornadaId }))).cuerpo.servicio
      .id as string;
    const diagnosticoId = (await cuenta.propietario.post(DIAGNOSTICOS, diagnostico(vacaId, { jornadaId }))).cuerpo
      .diagnostico.id as string;

    expect((await cuenta.propietario.delete(`/api/ganaderia/jornadas/${jornadaId}`)).estado).toBe(204);

    expect((await cuenta.propietario.get(`${SERVICIOS}/${servicioId}`)).estado).toBe(404);
    expect((await cuenta.propietario.get(`${DIAGNOSTICOS}/${diagnosticoId}`)).estado).toBe(404);
    expect(await auditadas('ganaderia.reproduccion', 'eliminar', servicioId)).toHaveLength(1);
    expect(await auditadas('ganaderia.reproduccion', 'eliminar', diagnosticoId)).toHaveLength(1);
  });
});
