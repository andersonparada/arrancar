import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { hayQpdf } from '../modulos/core/archivos/pruebas/soporte-de-qpdf.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { partida, prepararEscenarioDeEstados, type EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

/** Se cierran los meses de 2026: el reloj va a enero de 2027 para que todos hayan terminado. */
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
const RUTA = '/api/contabilidad/impresiones';
const RUTA_FOLIOS = '/api/contabilidad/folios';
let escenario: EscenarioDeEstados;

const propietario = () => escenario.cuenta.propietario;
const cuerpoDe = (libro: string, [desdeMes, hastaMes]: [number, number], modo = 'detallado') => ({
  libro,
  ejercicio: 2026,
  desdeMes,
  hastaMes,
  modo,
});
const query = (cuerpo: Record<string, unknown>) =>
  Object.entries(cuerpo)
    .map(([clave, valor]) => `${clave}=${valor}`)
    .join('&');
const folios = async (libro: string) => (await propietario().get(`${RUTA_FOLIOS}/${libro}`)).cuerpo;
const imprimir = (cuerpo: Record<string, unknown>) => propietario().post(RUTA, cuerpo);
const esPdf = (cuerpo: unknown) => (cuerpo as Buffer).subarray(0, 5).toString() === '%PDF-';

async function cerrarDesde(desde: number, hasta: number) {
  for (let mes = desde; mes <= hasta; mes++) {
    const cierre = await cerrarMes(propietario(), mes, { motivo: 'Cierre de la prueba de impresión' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }
}

beforeAll(async () => {
  escenario = await prepararEscenarioDeEstados(entorno, 'impresiondelibros');
  const puente = await propietario().post('/api/contabilidad/cuentas', {
    codigo: '1.9',
    nombre: 'Puente de apertura',
    esDeDetalle: true,
    naturaleza: 'deudora',
    tipo: 'balance',
    rubro: 'otros_activos',
    claseDeFlujo: 'operacion',
    corriente: true,
  });
  expect(puente.estado, JSON.stringify(puente.cuerpo)).toBe(201);
  escenario.cuentas['1.9'] = puente.cuerpo.id;
  const enlace = await propietario().put('/api/contabilidad/enlaces/puente_de_apertura', {
    llave: null,
    cuentaId: puente.cuerpo.id,
  });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  await partida(escenario, { tipo: 'diario', fecha: '2026-01-10', debe: '1.9', haber: '3.1', monto: '500.00' });
  // Al cerrar la carga se arma la apertura (aquí sin saldos que llevar): sin ella no se imprime en definitivo.
  const carga = await propietario().post(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial/cerrar`, {
    motivo: 'Lista',
  });
  expect(carga.estado, JSON.stringify(carga.cuerpo)).toBe(200);
  await cerrarDesde(1, 3);
});

describe('la puente de apertura con saldo (P-4)', () => {
  it('Estados Financieros no se imprime en definitivo, pero la copia sí', async () => {
    const intento = await imprimir(cuerpoDe('estados_financieros', [1, 3]));
    const copia = await propietario().get(`${RUTA}/copia?${query(cuerpoDe('estados_financieros', [1, 3]))}`);

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error).toMatchObject({ codigo: 'puente_de_apertura_sin_cuadrar' });
    expect(copia.estado, JSON.stringify(copia.cuerpo)).toBe(200);
    expect(esPdf(copia.cuerpo)).toBe(true);
    expect(await consultar('select 1 from contabilidad.impresiones')).toHaveLength(0);
  });

  it('se regulariza la puente en abril y se cierran los demás meses; el 13 no se cierra como un mes', async () => {
    await partida(escenario, { tipo: 'diario', fecha: '2026-04-02', debe: '3.1', haber: '1.9', monto: '500.00' });

    await cerrarDesde(4, 12);
    const trece = await cerrarMes(propietario(), 13, { motivo: 'El 13 no es un mes' });

    expect(trece.estado).toBe(422);
    expect(trece.cuerpo.error).toMatchObject({ codigo: 'use_cerrar_ejercicio' });

    const periodos = await consultar<{ estado: string }>(
      'select estado from contabilidad.periodos where ejercicio = 2026 order by mes',
    );
    expect(periodos).toHaveLength(12);
    expect(new Set(periodos.map((p) => p.estado))).toEqual(new Set(['cerrado']));
  });
});

describe('copias y validaciones', () => {
  it('la copia es un PDF que no gasta folios ni deja impresión', async () => {
    const copia = await propietario().get(`${RUTA}/copia?${query(cuerpoDe('diario', [1, 3]))}`);

    expect(copia.estado).toBe(200);
    expect(esPdf(copia.cuerpo)).toBe(true);
    expect((await folios('diario')).ultimoFolio).toBe(0);
    expect((await propietario().get(RUTA)).cuerpo.impresiones).toHaveLength(
      Number((await consultar<{ n: string }>('select count(*) as n from contabilidad.impresiones'))[0]!.n),
    );
  });

  it('solo el Diario admite el modo resumido, y el Libro de Inventarios es de todo el ejercicio', async () => {
    const resumido = await propietario().get(`${RUTA}/copia?${query(cuerpoDe('mayor', [1, 3], 'resumido'))}`);
    const parcial = await propietario().get(`${RUTA}/copia?${query(cuerpoDe('inventarios', [1, 6]))}`);

    expect(resumido.cuerpo.error.codigo).toBe('impresion_invalida');
    expect(parcial.cuerpo.error.codigo).toBe('impresion_invalida');
    expect((await propietario().get(`${RUTA}/copia?libro=diario&ejercicio=2026&desdeMes=5&hastaMes=2`)).estado).toBe(
      400,
    );
  });

  it('un ejercicio sin períodos cerrados no se imprime en definitivo', async () => {
    const intento = await imprimir({ ...cuerpoDe('diario', [1, 3]), ejercicio: 2027 });

    expect(intento.cuerpo.error.codigo).toBe('periodo_sin_cerrar_para_imprimir');
    expect((await imprimir({ ...cuerpoDe('diario', [1, 14]) })).estado).toBe(400);
  });

  it('avisa del atraso del Diario mientras no esté impreso en definitivo (solo avisa)', async () => {
    const lista = (await propietario().get(RUTA)).cuerpo;

    expect(lista.avisos).toHaveLength(1);
    expect(lista.avisos[0]).toContain('Libro Diario no está impreso en definitivo desde 2026-01');
    expect(lista.folios.map((f: { libro: string }) => f.libro)).toEqual([
      'diario',
      'mayor',
      'inventarios',
      'estados_financieros',
    ]);
  });
});

describe.skipIf(!hayQpdf)('imprimir con folios', () => {
  it('el Libro Diario gasta un folio por hoja, queda definitivo y su PDF tiene esas páginas', async () => {
    const respuesta = await imprimir(cuerpoDe('diario', [1, 3]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const { impresion } = respuesta.cuerpo;
    expect(impresion).toMatchObject({ libro: 'diario', folioDesde: 1, tieneAnexo: false, anulada: false });
    expect(impresion.folioHasta).toBe(impresion.paginas);
    expect((await folios('diario')).ultimoFolio).toBe(impresion.paginas);
    const archivos = await consultar<{ paginas: number }>(
      "select paginas from core.archivos where recurso_dueno = 'contabilidad.impresiones'",
    );
    expect(archivos).toEqual([{ paginas: impresion.paginas }]);
    const periodos = await consultar<{ mes: number; estado: string; definitivo_por: string; impresion_id: string }>(
      'select mes, estado, definitivo_por, impresion_id from contabilidad.periodos where mes <= 4 order by mes',
    );
    expect(periodos.map((p) => [p.mes, p.estado, p.definitivo_por])).toEqual([
      [1, 'definitivo', 'impresion'],
      [2, 'definitivo', 'impresion'],
      [3, 'definitivo', 'impresion'],
      [4, 'cerrado', null],
    ]);
    const pdf = await propietario().get(`${RUTA}/${impresion.id}/pdf`);
    expect(pdf.estado).toBe(200);
    expect(esPdf(pdf.cuerpo)).toBe(true);
  });

  it('un período definitivo ya no se reabre ni recibe partidas', async () => {
    const reabrir = await propietario().post('/api/contabilidad/periodos/2026/3/reabrir', { motivo: 'Probar' });

    expect(reabrir.cuerpo.error.codigo).toBe('periodo_definitivo');
  });

  it('los mismos meses no se imprimen dos veces', async () => {
    const otra = await imprimir(cuerpoDe('diario', [2, 2]));
    expect(otra.cuerpo.error.codigo).toBe('meses_ya_impresos');
  });

  it('P-7: lo que pasa del rango habilitado se rechaza y no gasta folios', async () => {
    const antes = (await folios('diario')).ultimoFolio;
    await propietario().put(`${RUTA_FOLIOS}/diario`, {
      habilitacion: { resolucion: 'SAT-2026-1', folioDesde: antes, folioHasta: antes },
      ultimoFolio: antes,
    });

    const intento = await imprimir(cuerpoDe('diario', [4, 5]));

    expect(intento.cuerpo.error).toMatchObject({ codigo: 'folios_habilitados_insuficientes' });
    expect((await folios('diario')).ultimoFolio).toBe(antes);
  });

  it('el Diario resumido imprime también el anexo con el detalle, y la hoja lleva la resolución', async () => {
    const antes = (await folios('diario')).ultimoFolio;
    await propietario().put(`${RUTA_FOLIOS}/diario`, {
      habilitacion: { resolucion: 'SAT-2026-2', folioDesde: antes + 1, folioHasta: antes + 100 },
    });

    const respuesta = await imprimir(cuerpoDe('diario', [4, 12], 'resumido'));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const { impresion } = respuesta.cuerpo;
    expect(impresion).toMatchObject({ modo: 'resumido', tieneAnexo: true, folioDesde: antes + 1 });
    expect(impresion.resolucionDeHabilitacion).toBe('SAT-2026-2');
    const anexo = await propietario().get(`${RUTA}/${impresion.id}/anexo`);
    expect(anexo.estado).toBe(200);
    expect(esPdf(anexo.cuerpo)).toBe(true);
    expect((await propietario().get(`${RUTA}/${impresion.id}/constancia`)).estado).toBe(404);
  });

  it('con el período 13 nada se imprime en definitivo mientras no haya cierre del año, pero la copia sí', async () => {
    const intento = await imprimir(cuerpoDe('inventarios', [1, 13]));
    const copia = await propietario().get(`${RUTA}/copia?${query(cuerpoDe('inventarios', [1, 13]))}`);

    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error).toMatchObject({ codigo: 'cierre_anual_no_disponible' });
    expect(esPdf(copia.cuerpo)).toBe(true);
    expect((await folios('inventarios')).ultimoFolio).toBe(0);
  });

  it('el Libro Mayor y el de Estados Financieros se imprimen; el segundo guarda los firmantes', async () => {
    const mayor = await imprimir(cuerpoDe('mayor', [1, 12]));
    const estados = await imprimir(cuerpoDe('estados_financieros', [1, 12]));

    for (const respuesta of [mayor, estados]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    }
    const firmantes = await consultar<{ libro: string; firmantes: { contador: string } | null }>(
      'select libro, firmantes from contabilidad.impresiones where libro <> $1 order by libro',
      ['diario'],
    );
    expect(firmantes.map((f) => [f.libro, f.firmantes?.contador ?? null])).toEqual([
      ['estados_financieros', 'Luis Gómez'],
      ['mayor', null],
    ]);
  });

  it('anular una impresión guarda su constancia, deja la auditoría y no reusa los folios', async () => {
    const lista = (await propietario().get(RUTA)).cuerpo;
    const mayor = lista.impresiones.find((i: { libro: string }) => i.libro === 'mayor');

    const sinMotivo = await propietario().post(`${RUTA}/${mayor.id}/anular`, {});
    const anulada = await propietario().post(`${RUTA}/${mayor.id}/anular`, { motivo: 'Hoja manchada de tinta' });
    const otra = await propietario().post(`${RUTA}/${mayor.id}/anular`, { motivo: 'Otra vez' });

    expect(sinMotivo.estado).toBe(400);
    expect(anulada.cuerpo).toMatchObject({ anulada: true, tieneConstancia: true, motivo: 'Hoja manchada de tinta' });
    expect(otra.cuerpo.error.codigo).toBe('impresion_ya_anulada');
    const constancia = await propietario().get(`${RUTA}/${mayor.id}/constancia`);
    expect(constancia.estado).toBe(200);
    expect(esPdf(constancia.cuerpo)).toBe(true);
    const auditoria = await consultar<{ accion: string; motivo: string }>(
      `select accion, motivo from core.auditoria where recurso = 'contabilidad.impresiones' and registro_id = $1`,
      [mayor.id],
    );
    expect(auditoria).toEqual([{ accion: 'anular', motivo: 'Hoja manchada de tinta' }]);
    const reimpresa = await imprimir(cuerpoDe('mayor', [1, 12]));
    expect(reimpresa.cuerpo.impresion.folioDesde).toBe(mayor.folioHasta + 1);
  });
});

describe('permisos', () => {
  it('cada acción pide su permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Impresiones',
      permisos: ['contabilidad.impresiones.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.get(`${RUTA_FOLIOS}/diario`)).estado).toBe(200);
    expect((await lector.get(`${RUTA}/copia?${query(cuerpoDe('diario', [1, 3]))}`)).estado).toBe(200);
    expect((await lector.post(RUTA, cuerpoDe('diario', [1, 3]))).estado).toBe(403);
    expect((await lector.put(`${RUTA_FOLIOS}/diario`, { habilitacion: null })).estado).toBe(403);
    expect((await lector.post(`${RUTA}/${crypto.randomUUID()}/anular`, { motivo: 'x' })).estado).toBe(403);
    expect((await propietario().get(`${RUTA}/${crypto.randomUUID()}/pdf`)).estado).toBe(404);
  });
});
