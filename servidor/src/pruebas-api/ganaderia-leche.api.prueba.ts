import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditadas } from './soporte/ayudantes-de-sanidad.js';

const RUTA = '/api/ganaderia/ordenos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let dia = 0;

/** Un ordeño de 100 litros que cuadra, en un día distinto cada vez (a menos que la prueba lo fije). */
const ordeno = (cambios: Record<string, unknown> = {}) => ({
  localidadId,
  fecha: `2026-09-${String(10 + ++dia).padStart(2, '0')}`,
  turno: 'manana',
  hembrasOrdenadas: 12,
  litrosTotales: '100',
  litrosEntregados: '80',
  litrosATerneros: '10',
  litrosConsumoInterno: '5',
  litrosDescartados: '3',
  litrosMerma: '2',
  entregas: [{ comprador: 'Lácteos del Sur', litros: '80', referencia: 'B-100' }],
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Leche', usuario: 'propietarioleche', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'LEC-1');
});

describe('ordeños por API', () => {
  it('se registran con sus destinos y entregas, se listan, se traen y quedan sin aviso de IVA si no hay Libro de compras', async () => {
    const datos = ordeno({ fecha: '2026-09-01' });

    const creado = await cuenta.propietario.post(RUTA, datos);
    const id = creado.cuerpo.ordeno.id as string;
    const traido = await cuenta.propietario.get(`${RUTA}/${id}`);
    const lista = await cuenta.propietario.get(`${RUTA}?localidadId=${localidadId}&desde=2026-09-01&hasta=2026-09-01`);

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo.avisos).toEqual([]);
    expect(traido.cuerpo).toMatchObject({
      localidadId,
      especie: 'bovino',
      turno: 'manana',
      litrosTotales: '100.00',
      litrosMerma: '2.00',
      entregas: [{ comprador: 'Lácteos del Sur', litros: '80.00', referencia: 'B-100', compradorId: null }],
    });
    expect(lista.cuerpo.map((o: { id: string }) => o.id)).toEqual([id]);
  });

  it('con la misma clave de captura repetir devuelve el ordeño ya creado, con 200', async () => {
    const datos = ordeno({ claveDeCaptura: randomUUID() });

    const primero = await cuenta.propietario.post(RUTA, datos);
    const segundo = await cuenta.propietario.post(RUTA, datos);
    const otro = await cuenta.propietario.post(RUTA, { ...datos, litrosMerma: '3', litrosDescartados: '2' });
    const sinClave = await cuenta.propietario.post(RUTA, { ...datos, claveDeCaptura: undefined });

    expect(primero.estado).toBe(201);
    expect(primero.cuerpo.repetido).toBe(false);
    expect(segundo.estado).toBe(200);
    expect(segundo.cuerpo).toMatchObject({ repetido: true, ordeno: { id: primero.cuerpo.ordeno.id } });
    expect(otro.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
    expect(sinClave.estado).toBe(409);
  });

  it('rechaza destinos que no suman, entregas que no suman, fechas futuras y especies sin habilitar', async () => {
    const sinMerma = await cuenta.propietario.post(RUTA, ordeno({ litrosMerma: '0' }));
    const pocas = await cuenta.propietario.post(RUTA, ordeno({ entregas: [{ comprador: 'Rosa', litros: '5' }] }));
    const futuro = await cuenta.propietario.post(RUTA, ordeno({ fecha: '2099-01-01' }));
    const cerdos = await cuenta.propietario.post(RUTA, ordeno({ especie: 'porcino' }));
    const forma = await cuenta.propietario.post(RUTA, ordeno({ litrosTotales: '10.555' }));

    expect(sinMerma.cuerpo.error.codigo).toBe('destinos_de_leche_no_cuadran');
    expect(pocas.cuerpo.error.codigo).toBe('entregas_no_cuadran');
    expect(futuro.cuerpo.error.codigo).toBe('fecha_futura');
    expect(cerdos.cuerpo.error.codigo).toBe('especie_no_habilitada');
    expect(forma.estado).toBe(400);
  });

  it('un turno no se repite por finca, día y especie, pero la leche de búfala va aparte', async () => {
    const datos = ordeno({ fecha: '2026-09-02' });
    await cuenta.propietario.post(RUTA, datos);

    const repetido = await cuenta.propietario.post(RUTA, datos);
    const bufalas = await cuenta.propietario.post(RUTA, { ...datos, especie: 'bubalino' });

    expect(repetido.estado).toBe(409);
    expect(bufalas.estado).toBe(201);
  });

  it('el comprador con tercero toma su nombre del tercero, nunca de la solicitud', async () => {
    const tercero = await cuenta.propietario.post('/api/terceros', {
      tipo: 'individual',
      nombres: 'Rosa',
      apellidos: 'Díaz',
    });
    const compradorId = tercero.cuerpo.id as string;
    const entrega = { compradorId, comprador: 'Nombre inventado', litros: '80' };

    const creado = await cuenta.propietario.post(RUTA, ordeno({ entregas: [entrega] }));

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo.ordeno.entregas[0].compradorId).toBe(compradorId);
    expect(creado.cuerpo.ordeno.entregas[0].comprador).toContain('Rosa');
    expect(creado.cuerpo.ordeno.entregas[0].comprador).not.toContain('inventado');
  });

  it('corregir reemplaza las entregas y deja la auditoría con cómo estaba', async () => {
    const creado = await cuenta.propietario.post(RUTA, ordeno());
    const id = creado.cuerpo.ordeno.id as string;
    const {
      localidadId: _finca,
      fecha,
      ...cambios
    } = ordeno({
      litrosEntregados: '70',
      litrosMerma: '12',
      entregas: [{ comprador: 'Doña Rosa', litros: '70' }],
    });

    const corregido = await cuenta.propietario.put(`${RUTA}/${id}`, { ...cambios, fecha: creado.cuerpo.ordeno.fecha });
    const igual = await cuenta.propietario.put(`${RUTA}/${id}`, { ...cambios, fecha: creado.cuerpo.ordeno.fecha });
    const otraFinca = await cuenta.propietario.put(`${RUTA}/${id}`, { ...cambios, fecha, localidadId });

    expect(corregido.estado).toBe(200);
    expect(corregido.cuerpo.ordeno.entregas).toMatchObject([{ comprador: 'Doña Rosa', litros: '70.00' }]);
    expect(igual.cuerpo.error.codigo).toBe('cambio_sin_efecto');
    expect(otraFinca.estado).toBe(400);
    expect(await auditadas('ganaderia.leche', 'corregir', id)).toHaveLength(1);
  });

  it('eliminar quita el ordeño con sus entregas y deja la auditoría', async () => {
    const creado = await cuenta.propietario.post(RUTA, ordeno());
    const id = creado.cuerpo.ordeno.id as string;

    const eliminado = await cuenta.propietario.delete(`${RUTA}/${id}`);
    const entregas = await comoPropietario('select 1 from ganaderia.entregas_de_leche where ordeno_id = $1', [id]);

    expect(eliminado.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect(entregas).toHaveLength(0);
    expect(await auditadas('ganaderia.leche', 'eliminar', id)).toHaveLength(1);
  });
});

describe('permisos y fincas', () => {
  it('cada acción pide su permiso: ver no basta para registrar, corregir ni eliminar (se revisa antes que la finca)', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Leche',
      permisos: ['ganaderia.leche.ver'],
    });
    const id = (await cuenta.propietario.post(RUTA, ordeno())).cuerpo.ordeno.id as string;
    const { localidadId: _finca, ...cambios } = ordeno();

    expect((await lector.post(RUTA, ordeno())).estado).toBe(403);
    expect((await lector.put(`${RUTA}/${id}`, cambios)).estado).toBe(403);
    expect((await lector.delete(`${RUTA}/${id}`)).estado).toBe(403);
  });

  it('quien no ve una finca no ve sus ordeños ni puede registrar en ella', async () => {
    const encargado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Enc',
      apellidos: 'Leche',
      permisos: [
        'ganaderia.leche.ver',
        'ganaderia.leche.crear',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(encargado, 'LEC-2');
    const ajeno = (await cuenta.propietario.post(RUTA, ordeno())).cuerpo.ordeno.id as string;

    const propio = await encargado.post(RUTA, ordeno({ localidadId: suya }));
    const enLaAjena = await encargado.post(RUTA, ordeno());
    const lista = await encargado.get(RUTA);

    expect(propio.estado).toBe(201);
    expect(enLaAjena.estado).toBe(404);
    expect((await encargado.get(`${RUTA}/${ajeno}`)).estado).toBe(404);
    expect(lista.cuerpo.every((o: { localidadId: string }) => o.localidadId === suya)).toBe(true);
  });
});

describe('el balance de leche por API', () => {
  it('suma por mes, da las entregas por comprador y quincena y rechaza rangos de más de un año', async () => {
    const otraFinca = await crearLocalidadDePrueba(cuenta.propietario, 'LEC-3');
    const entrega = (comprador: string, litros: string) => ({ comprador, litros });
    const alta = (fecha: string, litros: string) =>
      cuenta.propietario.post(
        RUTA,
        ordeno({
          localidadId: otraFinca,
          fecha,
          litrosTotales: litros,
          litrosEntregados: litros,
          litrosATerneros: '0',
          litrosConsumoInterno: '0',
          litrosDescartados: '0',
          litrosMerma: '0',
          entregas: [entrega('Planta', litros)],
        }),
      );
    await alta('2026-07-03', '100');
    await alta('2026-07-20', '50.5');

    const balance = await cuenta.propietario.get(
      `/api/ganaderia/leche/balance?desde=2026-07-01&hasta=2026-07-31&localidadId=${otraFinca}&periodo=quincena`,
    );
    const largo = await cuenta.propietario.get('/api/ganaderia/leche/balance?desde=2020-01-01&hasta=2026-07-31');

    expect(balance.estado).toBe(200);
    expect(balance.cuerpo.resumen).toMatchObject([
      {
        ...{ mes: '2026-07', localidadId: otraFinca, localidadNombre: expect.stringContaining('LEC-3') },
        ...{ producida: '150.50', entregada: '150.50', mermaPorcentaje: 0 },
      },
    ]);
    expect(balance.cuerpo.resumen[0].localidadNombre).not.toBe('Otra finca');
    expect(balance.cuerpo.entregasPorComprador).toMatchObject([
      { periodo: '2026-07-Q1', comprador: 'Planta', litros: '100.00' },
      { periodo: '2026-07-Q2', comprador: 'Planta', litros: '50.50' },
    ]);
    expect(largo.cuerpo.error.codigo).toBe('leche_invalida');
  });
});
