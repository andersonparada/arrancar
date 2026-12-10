import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const LOTES = '/api/ganaderia/lotes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const nuevoLote = async (cambios: Record<string, unknown> = {}): Promise<string> => {
  const n = ++contador;
  const datos = {
    codigo: `PL-${n}`,
    nombre: `Lote ${n}`,
    localidadId,
    especie: 'bovino',
    finalidad: 'levante',
    fechaDeInicio: '2026-09-01',
    pesoMetaKg: '450',
    gdpMetaKg: '0.9',
    ...cambios,
  };
  const creado = await cuenta.propietario.post(LOTES, datos);
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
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
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'PesajesLote', usuario: 'propietariopesajeslote', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajenapl', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'PL-1');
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
    await cuenta.propietario.post(`${LOTES}/${loteId}/cierre`, { fecha: '2026-10-15' });
    expect((await enviar(pesaje({ fecha: '2026-10-16' }))).cuerpo.error.codigo).toBe('lote_cerrado');
  });

  it('un lote con pesajes no se elimina: se cierra', async () => {
    const loteId = await nuevoLote();
    await cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, pesaje());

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
