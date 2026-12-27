/**
 * Lo que la API y la base garantizan de los restos de compra (INV-5f): la bandeja, «Descartadas», las opciones, el aviso
 * de la rebaja, el reporte «En tránsito», los candados y los privilegios de la tabla.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { LecturasDeLibroYSemestralDrizzle } from '../modulos/inventarios/infraestructura/persistencia/lecturas-de-libro-y-semestral.drizzle.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import {
  porRecibir,
  prepararRecepciones,
  recibir,
  renglonDeRecepcion,
  RUTA_POR_RECIBIR,
  RUTA_REBAJAS,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { comprarYRecibir, descartarResto, devolverResto, notaDe, pedirResto } from './soporte/escenario-de-restos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'restos');
});

const get = async (ruta: string) => (await e.cuenta.propietario.get(ruta)).cuerpo;
const enLaBandeja = async (lineaId: string) => (await porRecibir(e)).find((linea) => linea.lineaId === lineaId);
const descartadas = async (lineaId: string) =>
  (await get(`${RUTA_POR_RECIBIR}/descartadas?limite=200`)).lineas.filter((l: any) => l.lineaId === lineaId);

describe('la bandeja y «Descartadas»', () => {
  it('el resto sale de lo pendiente, se lista con su monto y vuelve al devolverlo', async () => {
    const { lineaId } = await comprarYRecibir(e);

    const { restoId } = await descartarResto(e, lineaId, { causa: 'gasto', monto: '150.00' });

    expect(await enLaBandeja(lineaId)).toMatchObject({ descartado: '150.00', pendiente: '50.00' });
    expect(await descartadas(lineaId)).toMatchObject([{ restoId, monto: '150.00', causa: 'gasto' }]);
    await devolverResto(e, restoId);
    expect(await enLaBandeja(lineaId)).toMatchObject({ descartado: '0.00', pendiente: '200.00' });
    expect(await descartadas(lineaId)).toEqual([]);
  });

  it('la nota sin marca de una factura con nada recibido sale, y sus opciones ofrecen cubrirla', async () => {
    const { lineaId } = await comprarYRecibir(e, null);
    const nota = await notaDe(e, lineaId, { marcada: false });

    expect(await enLaBandeja(nota.lineaId)).toMatchObject({ pendiente: '200.00' });
    const opciones = await get(`${RUTA_POR_RECIBIR}/${nota.lineaId}/opciones`);

    expect(opciones).toMatchObject({ conEntradas: false, resto: null });
    expect(opciones.compensables).toMatchObject([{ lineaId, pendiente: '1000.00', propuesta: '200.00' }]);
  });

  it('con la compensación la nota deja la bandeja y «Descartadas» la nombra', async () => {
    const { lineaId } = await comprarYRecibir(e);
    const nota = await notaDe(e, lineaId);

    await descartarResto(e, lineaId, { causa: 'nota_de_credito', lineaCompensadaId: nota.lineaId });

    expect(await enLaBandeja(nota.lineaId)).toBeUndefined();
    expect(await enLaBandeja(lineaId)).toBeUndefined();
    const [resto] = await descartadas(lineaId);
    expect(resto.notaCompensada).toContain('N-');
  });
});

describe('lo que se rechaza y lo que se avisa', () => {
  it('sin nada aplicado no hay resto, y con un resto la línea entera no se descarta', async () => {
    const entera = await comprarYRecibir(e, null);
    const parcial = await comprarYRecibir(e);
    await descartarResto(e, parcial.lineaId, { causa: 'gasto' });

    expect((await pedirResto(e, entera.lineaId, { causa: 'gasto' })).cuerpo.error.codigo).toBe('resto_no_descartable');
    const completa = await e.cuenta.propietario.post(`${RUTA_POR_RECIBIR}/${parcial.lineaId}/descartar`, {
      motivo: 'Prueba',
    });
    expect(completa.cuerpo.error.codigo).toBe('linea_con_recepciones');
  });

  it('con una parte compensada por la nota y nada recibido, la línea entera no se descarta', async () => {
    const { lineaId } = await comprarYRecibir(e, null);
    const nota = await notaDe(e, lineaId);
    await descartarResto(e, lineaId, { causa: 'nota_de_credito', lineaCompensadaId: nota.lineaId });

    const entera = await e.cuenta.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, { motivo: 'Prueba' });

    expect(entera.cuerpo.error.codigo).toBe('linea_con_restos');
  });

  it('rebajar el costo con mercadería por recibir avisa de «Nunca llegó»', async () => {
    const { lineaId } = await comprarYRecibir(e);
    const nota = await notaDe(e, lineaId);

    const rebaja = await e.cuenta.propietario.post(RUTA_REBAJAS, {
      fecha: new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' }),
      ...{ lineaId: nota.lineaId, monto: '200.00', base: 'valor' },
    });

    expect(rebaja.estado, JSON.stringify(rebaja.cuerpo)).toBe(201);
    expect(rebaja.cuerpo.avisos.join(' ')).toContain('«Nunca llegó»');
  });

  it('dos usuarios descartan a la vez el mismo resto: solo pasa uno', async () => {
    const { lineaId } = await comprarYRecibir(e);

    const respuestas = await Promise.all([1, 2].map(() => pedirResto(e, lineaId, { causa: 'gasto' })));

    expect(respuestas.filter((r) => r.estado < 300)).toHaveLength(1);
    expect(await descartadas(lineaId)).toHaveLength(1);
  });

  it('dos usuarios descartan y reciben a la vez: nunca pasa del costo', async () => {
    const { lineaId } = await comprarYRecibir(e);

    const respuestas = await Promise.all([
      pedirResto(e, lineaId, { causa: 'gasto' }),
      recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '2', monto: '200.00' })]),
    ]);

    expect(respuestas.filter((r) => r.estado < 300)).toHaveLength(1);
    expect(await enLaBandeja(lineaId)).toBeUndefined();
  });
});

describe('el reporte y la base', () => {
  it('«En tránsito» resta el resto descartado a la fecha de corte', async () => {
    const { lineaId } = await comprarYRecibir(e);
    const operador = await operadorDeLaCuenta(e.cuenta);
    const hoy = new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' });
    const enTransito = async () => {
      const lineas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
        new LecturasDeLibroYSemestralDrizzle().comprasEnTransito(hoy),
      );
      return lineas.reduce((suma, linea) => suma + linea.costo, 0n);
    };
    const antes = await enTransito();

    await descartarResto(e, lineaId, { causa: 'gasto' });

    expect(antes - (await enTransito())).toBe(20_000n);
  });

  it('la aplicación no puede borrar un resto ni cambiarle el monto', async () => {
    const [permisos] = await comoPropietario<{ borra: boolean; monto: boolean; vigente: boolean }>(
      `select has_table_privilege('arrancar_app', 'inventarios.restos_descartados', 'delete') as borra,
              has_column_privilege('arrancar_app', 'inventarios.restos_descartados', 'monto', 'update') as monto,
              has_column_privilege('arrancar_app', 'inventarios.restos_descartados', 'vigente', 'update') as vigente`,
      [],
    );

    expect(permisos).toEqual({ borra: false, monto: false, vigente: true });
  });
});
