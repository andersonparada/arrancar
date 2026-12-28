import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

/** Un lote por cabezas con 150 (o las que se digan) desde su inicio: alcanza para todo lo que se pesa aquí. */
const nuevoLote = async (cambios: Record<string, unknown> = {}, cabezas = 150): Promise<string> => {
  const metas = { pesoMetaKg: '450', gdpMetaKg: '0.9' };
  const id = await e.lote({ fechaDeInicio: '2026-09-01', ...metas, ...cambios });
  const entrada = await e.entrada(id, { fecha: '2026-09-01', cabezas });
  expect(entrada.estado, JSON.stringify(entrada.cuerpo)).toBe(201);
  return id;
};

const pesaje = (cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-10-01',
  cabezasPesadas: 40,
  pesoTotalKg: '12000',
  observaciones: null,
  ...cambios,
});

const auditadas = (accion: string, registroId: string) =>
  comoPropietario(
    `select 1 from core.auditoria where recurso = 'ganaderia.pesajes' and accion = $1 and registro_id = $2::text`,
    [accion, registroId],
  );

beforeAll(async () => {
  await e.preparar('PesajesLote', 'propietariopesajeslote');
  e.publicarPermisos();
  cuenta = e.cuenta;
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajenapl', modulos });
});

describe('pesajes de lote por API', () => {
  it('guardan las cabezas pesadas (todas o una muestra) y el promedio sale de ellas', async () => {
    const loteId = await nuevoLote();

    const todas = await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje());
    const muestra = await cuenta.propietario.post(
      `${LOTES}/${loteId}/pesajes`,
      pesaje({ fecha: '2026-10-08', cabezasPesadas: 100, pesoTotalKg: '200' }),
    );

    expect(todas.estado).toBe(201);
    expect(todas.cuerpo).toMatchObject({ cabezasPesadas: 40, pesoTotalKg: '12000.00', pesoPromedioKg: 300 });
    expect(muestra.cuerpo).toMatchObject({ cabezasPesadas: 100, pesoPromedioKg: 2 });
  });

  it('el historial trae la ganancia y la proyección a la meta del plan de levante', async () => {
    const loteId = await nuevoLote();
    await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje({ fecha: '2026-10-01', pesoTotalKg: '12000' }));
    await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje({ fecha: '2026-10-31', pesoTotalKg: '13200' }));

    const { cuerpo } = await cuenta.propietario.get(`${LOTES}/${loteId}/pesajes`);

    expect(cuerpo.pesajes.map((p: { gananciaDiariaKg: number | null }) => p.gananciaDiariaKg)).toEqual([null, 1]);
    expect(cuerpo).toMatchObject({ gananciaRecienteKg: 1, pesoMetaKg: '450.00', gdpMetaKg: '0.900' });
    expect(cuerpo.proyeccion).toEqual({ dias: 120, fecha: '2027-02-28' });
  });

  it('rechaza datos inválidos, fechas imposibles, un día repetido, un lote cerrado y campos de más', async () => {
    const loteId = await nuevoLote();
    await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje());
    const enviar = (cuerpo: Record<string, unknown>) => cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, cuerpo);

    expect((await enviar(pesaje({ fecha: '2026-10-02', cabezasPesadas: 0 }))).cuerpo.error.codigo).toBe(
      'pesaje_de_lote_invalido',
    );
    expect((await enviar(pesaje({ fecha: '2999-01-01' }))).cuerpo.error.codigo).toBe('fecha_futura');
    expect((await enviar(pesaje({ fecha: '2026-08-01' }))).cuerpo.error.codigo).toBe('pesaje_de_lote_invalido');
    const repetido = await enviar(pesaje({ pesoTotalKg: '1' }));
    expect(repetido.estado).toBe(409);
    expect(repetido.cuerpo.error.codigo).toBe('pesaje_de_lote_ya_registrado');
    expect((await enviar({ ...pesaje({ fecha: '2026-10-03' }), extra: 1 })).estado).toBe(400);
    const vacio = await nuevoLote({}, 1);
    const muerte = { fecha: '2026-10-10', muertes: 1, causa: 'rayo', claveDeCaptura: randomUUID() };
    await cuenta.propietario.post(`${LOTES}/${vacio}/muertes`, muerte);
    await cuenta.propietario.post(`${LOTES}/${vacio}/cierre`, { fecha: '2026-10-15' });
    const tarde = pesaje({ fecha: '2026-10-16', cabezasPesadas: 1 });
    const enCerrado = await cuenta.propietario.post(`${LOTES}/${vacio}/pesajes`, tarde);
    expect(enCerrado.cuerpo.error.codigo).toBe('lote_cerrado');
  });

  it('un lote con pesajes no se elimina: se cierra', async () => {
    // Un lote sin animales ni movimientos, con un pesaje anotado antes de que se revisaran las cabezas.
    const loteId = await e.lote({ manejo: 'por_animal', especie: 'bovino' });
    await comoPropietario(
      `insert into ganaderia.pesajes_de_lote (empresa_id, lote_id, fecha, cabezas_pesadas, peso_total_kg)
       values ($1, $2, '2026-10-01', 40, 12000)`,
      [cuenta.empresaId, loteId],
    );

    const respuesta = await cuenta.propietario.delete(`${LOTES}/${loteId}`);

    expect(respuesta.estado).toBe(409);
    expect(respuesta.cuerpo.error.mensaje).toContain('pesajes');
  });

  it('la otra cuenta no ve el lote ni sus pesajes', async () => {
    const loteId = await nuevoLote();
    const id = (await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje())).cuerpo.id as string;

    expect((await otraCuenta.propietario.get(`${LOTES}/${loteId}/pesajes`)).estado).toBe(404);
    expect((await otraCuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje())).estado).toBe(404);
    expect((await otraCuenta.propietario.put(`/api/ganaderia/pesajes-de-lote/${id}`, pesaje())).estado).toBe(404);
    expect((await otraCuenta.propietario.delete(`/api/ganaderia/pesajes-de-lote/${id}`)).estado).toBe(404);
  });
});

describe('las cabezas pesadas contra las que había ese día', () => {
  it('por cabezas: cuenta las del día, también las que salieron en él, y señala el campo', async () => {
    const loteId = await e.lote({ fechaDeInicio: '2026-09-01' });
    await e.entrada(loteId, { fecha: '2026-09-01', cabezas: 9 });
    await e.entrada(loteId, { fecha: '2026-10-05', tipo: 'recibido_de_tercero', cabezas: 3 });
    const muertes = { fecha: '2026-10-08', muertes: 2, causa: 'rayo', claveDeCaptura: randomUUID() };
    expect((await cuenta.propietario.post(`${LOTES}/${loteId}/muertes`, muertes)).estado).toBe(201);
    const enviar = (cambios: Record<string, unknown>) =>
      cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje({ pesoTotalKg: '600', ...cambios }));

    const demas = await enviar({ fecha: '2026-10-01', cabezasPesadas: 12 });

    expect(demas.estado).toBe(400);
    expect(demas.cuerpo.error.detalles).toEqual({ campo: 'cabezasPesadas' });
    expect(demas.cuerpo.error.mensaje).toContain('tenía 9 cabezas: no se pueden pesar 12');
    expect((await enviar({ fecha: '2026-10-08', cabezasPesadas: 12 })).estado).toBe(201);
    expect((await enviar({ fecha: '2026-10-09', cabezasPesadas: 11 })).estado).toBe(400);
  });

  it('por animal: cuenta los que estaban en el lote ese día', async () => {
    const datos = { manejo: 'por_animal', especie: 'bovino', finalidad: 'levante', fechaDeInicio: '2026-09-01' };
    const loteId = await e.lote(datos);
    const animal = {
      arete: 'PL1',
      especie: 'bovino',
      sexo: 'hembra',
      proposito: 'cria',
      categoria: 'vaca',
      fechaDeNacimiento: '2022-03-01',
      fechaDeAlta: '2026-09-10',
      localidadId: e.finca,
      fierroAjeno: 'Fierro X',
      loteId,
    };
    const alta = await cuenta.propietario.post('/api/ganaderia/animales', animal);
    expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    const enviar = (fecha: string, cabezasPesadas: number) =>
      cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje({ fecha, cabezasPesadas }));

    expect((await enviar('2026-09-09', 1)).cuerpo.error.mensaje).toContain('tenía 0 cabezas');
    expect((await enviar('2026-09-10', 2)).estado).toBe(400);
    expect((await enviar('2026-09-10', 1)).estado).toBe(201);
  });
});

describe('corregir y eliminar pesajes de lote por API', () => {
  it('corrigen y eliminan con su auditoría', async () => {
    const loteId = await nuevoLote();
    const id = (await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje())).cuerpo.id as string;
    const ruta = `/api/ganaderia/pesajes-de-lote/${id}`;

    const corregido = await cuenta.propietario.put(ruta, pesaje({ cabezasPesadas: 38 }));
    const sinCambio = await cuenta.propietario.put(ruta, pesaje({ cabezasPesadas: 38 }));

    expect(corregido.cuerpo).toMatchObject({ cabezasPesadas: 38 });
    expect(sinCambio.cuerpo.error.codigo).toBe('cambio_sin_efecto');
    expect(await auditadas('corregir', id)).toHaveLength(1);
    expect((await cuenta.propietario.delete(ruta)).estado).toBe(204);
    expect(await auditadas('eliminar', id)).toHaveLength(1);
    expect((await cuenta.propietario.get(`${LOTES}/${loteId}/pesajes`)).cuerpo.pesajes).toHaveLength(0);
  });

  it('cada acción pide su permiso de pesajes', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'LectorPesos',
      apellidos: 'Lote',
      permisos: [
        'ganaderia.pesajes.ver',
        'ganaderia.lotes.ver',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const loteId = await nuevoLote({ localidadId: await crearLocalidadDePrueba(lector, 'PL-L') });
    const id = (await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje())).cuerpo.id as string;

    expect((await lector.get(`${LOTES}/${loteId}/pesajes`)).estado).toBe(200);
    expect((await lector.post(`${LOTES}/${loteId}/pesajes`, pesaje({ fecha: '2026-10-02' }))).estado).toBe(403);
    expect((await lector.put(`/api/ganaderia/pesajes-de-lote/${id}`, pesaje({ cabezasPesadas: 3 }))).estado).toBe(403);
    expect((await lector.delete(`/api/ganaderia/pesajes-de-lote/${id}`)).estado).toBe(403);
  });
});
