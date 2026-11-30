import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { RUTA_DE_CONTRATOS, crearTerceroDePrueba, cuerpoDeContrato } from './soporte/escenario-de-contratos.js';

const REPORTES = '/api/parcelas/reportes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let parcelaConDatos: { id: string; codigo: string };
let inmuebleId: string;

const leer = async (ruta: string) => {
  const respuesta = await cuenta.propietario.get(`${REPORTES}/${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

async function prepararInmueble(): Promise<string> {
  const creado = await cuenta.propietario.post('/api/empresas/inmuebles', {
    nombre: 'Finca de reportes',
    situacionRegistral: 'inscrito',
    registro: 'general',
    numeroDeFinca: '77',
    folio: '8',
    libro: '9A',
    departamentoRegistral: '01',
    titularidad: 'propia',
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const valores = `/api/empresas/inmuebles/${creado.cuerpo.id}/valores`;
  const matricula = { fuente: 'matricula_fiscal', origen: 'avaluo_dicabi', categoriaIusi: 'comercial' };
  await cuenta.propietario.post(valores, { ...matricula, vigenteDesde: '2026-01-01', valorTotal: '1000000.00' });
  await cuenta.propietario.post(valores, {
    fuente: 'catastro_municipal',
    origen: 'avaluo_municipal',
    vigenteDesde: '2025-06-01',
    valorTotal: '1200000.00',
  });
  return creado.cuerpo.id as string;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con reportes',
    usuario: 'propietarioreportes',
    modulos: ['terceros', 'parcelas'],
  });
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'REP-1');
  inmuebleId = await prepararInmueble();
  const base = { localidadId, tipoId };
  const completa = await cuenta.propietario.post(
    RUTA_DE_PARCELAS,
    cuerpoDeParcela(base, {
      codigo: 'REP-A',
      nombre: 'Completa',
      medicion: cuerpoDeMedicion({ cantidadUtil: '1.5' }),
      inmuebles: [{ inmuebleId, superficieM2: '500.00' }],
    }),
  );
  expect(completa.estado, JSON.stringify(completa.cuerpo)).toBe(201);
  parcelaConDatos = { id: completa.cuerpo.id, codigo: 'REP-A' };
  await cuenta.propietario.post(`${RUTA_DE_PARCELAS}/${parcelaConDatos.id}/usos`, {
    uso: 'pastoreo',
    desde: '2026-01-01',
  });
  await cuenta.propietario.post(RUTA_DE_PARCELAS, cuerpoDeParcela(base, { codigo: 'REP-B', nombre: 'Incompleta' }));
  const contraparteId = await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de Reportes');
  const contrato = await cuenta.propietario.post(
    RUTA_DE_CONTRATOS,
    cuerpoDeContrato(
      { localidadId, contraparteId, parcelaIds: [parcelaConDatos.id] },
      { iusiACargoDe: 'arrendatario' },
    ),
  );
  expect(contrato.estado, JSON.stringify(contrato.cuerpo)).toBe(201);
});

describe('reportes de parcelas por API', () => {
  it('la superficie se agrupa por localidad y uso, sin contar dos veces, y cierra con el total', async () => {
    const reporte = await leer(`superficie-por-localidad-y-uso?fecha=2026-06-01&localidadId=${localidadId}`);

    expect(reporte.soloLocalidadesAsignadas).toBe(false);
    expect(reporte.filas.map((f: { uso: string | null; parcelas: number }) => [f.uso, f.parcelas])).toEqual([
      ['pastoreo', 1],
      ['sin_uso', 1],
      [null, 2],
    ]);
    expect(reporte.filas[0]).toMatchObject({ totalM2: '13974.74', utilM2: '10481.06', totalMz: '2.0000' });
    expect(reporte.filas[2]).toMatchObject({ esTotal: true, totalM2: '13974.74' });
  });

  it('antes de la medición la parcela no suma superficie y el filtro de uso la deja fuera', async () => {
    const antes = await leer(`superficie-por-localidad-y-uso?fecha=2025-06-01&localidadId=${localidadId}`);
    const soloBosque = await leer(`superficie-por-localidad-y-uso?uso=bosque&localidadId=${localidadId}`);

    expect(antes.filas.at(-1)).toMatchObject({ esTotal: true, totalM2: '0.00' });
    expect(soloBosque.filas).toEqual([]);
  });

  it('el filtro «sin_uso» coincide con el grupo sin filtro e incluye parcelas sin ningún uso cargado', async () => {
    const todo = await leer(`superficie-por-localidad-y-uso?fecha=2026-06-01&localidadId=${localidadId}`);
    const sinUso = await leer(`superficie-por-localidad-y-uso?fecha=2026-06-01&localidadId=${localidadId}&uso=sin_uso`);
    const grupo = todo.filas.find((f: { uso: string | null }) => f.uso === 'sin_uso');

    expect(grupo.parcelas).toBe(1);
    expect(sinUso.filas[0]).toMatchObject({ uso: 'sin_uso', parcelas: grupo.parcelas, totalM2: grupo.totalM2 });
  });

  it('el historial de usos trae los períodos que tocan el intervalo y rechaza uno invertido', async () => {
    const todo = await leer(`historial-de-usos?localidadId=${localidadId}`);
    const lejano = await leer('historial-de-usos?hasta=2020-01-01');
    const invertido = await cuenta.propietario.get(`${REPORTES}/historial-de-usos?desde=2026-02-01&hasta=2026-01-01`);

    expect(todo.filas).toMatchObject([{ parcelaCodigo: 'REP-A', uso: 'pastoreo', desde: '2026-01-01', hasta: null }]);
    expect(lejano.filas).toEqual([]);
    expect(invertido.estado).toBe(400);
    expect(invertido.cuerpo.error.codigo).toBe('periodo_de_reporte_invertido');
  });

  it('los contratos vigentes a la fecha traen parcelas, superficie y renta; fuera de plazo no salen', async () => {
    const vigente = await leer('contratos-de-tenencia?fecha=2026-06-01');
    const vencido = await leer('contratos-de-tenencia?fecha=2027-06-01');
    const otorgados = await leer('contratos-de-tenencia?fecha=2026-06-01&lado=otorgado');

    expect(vigente.filas).toMatchObject([
      { parcelas: 'REP-A', superficieM2: '13974.74', montoPorPeriodo: '1500.00', debeInscribirse: false },
    ]);
    expect(vencido.filas).toEqual([]);
    expect(otorgados.filas).toEqual([]);
  });

  it('el calendario de rentas suma por moneda en centavos y respeta el intervalo', async () => {
    const reporte = await leer('calendario-de-rentas?desde=2026-01-01&hasta=2026-12-31&estado=pendiente');

    expect(reporte.filas).toHaveLength(12);
    expect(reporte.totales).toEqual([
      {
        tipo: 'moneda',
        lado: 'recibido',
        etiqueta: 'GTQ',
        pendiente: '18000.00',
        documentada: '0.00',
        omitida: '0.00',
      },
    ]);
    expect((await leer('calendario-de-rentas?desde=2027-01-01')).filas).toEqual([]);
  });

  it('el calendario no mezcla lo que la empresa paga con lo que cobra', async () => {
    const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
    const lugar = await crearLocalidadDePrueba(cuenta.propietario, 'REP-LADOS');
    const contraparteId = await crearTerceroDePrueba(cuenta.propietario, 'Contraparte de lados');
    const crear = async (codigo: string, lado: string, monto: string) => {
      const parcela = await cuenta.propietario.post(
        RUTA_DE_PARCELAS,
        cuerpoDeParcela({ localidadId: lugar, tipoId }, { codigo, nombre: codigo }),
      );
      const cuerpo = cuerpoDeContrato(
        { localidadId: lugar, contraparteId, parcelaIds: [parcela.cuerpo.id] },
        { lado, periodicidad: 'anual', montoPorPeriodo: monto, diaDeVencimiento: null },
      );
      expect((await cuenta.propietario.post(RUTA_DE_CONTRATOS, cuerpo)).estado).toBe(201);
    };
    await crear('LADO-R', 'recibido', '1500');
    await crear('LADO-O', 'otorgado', '1000');
    const reporte = await leer(`calendario-de-rentas?localidadId=${lugar}&estado=pendiente`);

    expect(reporte.totales).toMatchObject([
      { lado: 'otorgado', etiqueta: 'GTQ', pendiente: '1000.00' },
      { lado: 'recibido', etiqueta: 'GTQ', pendiente: '1500.00' },
    ]);
  });

  it('inmuebles y valores trae las dos series con su antigüedad, la categoría y quién paga el IUSI', async () => {
    const reporte = await leer('inmuebles-y-valores?fecha=2026-07-01');

    const fila = reporte.filas.find((f: { inmuebleId: string }) => f.inmuebleId === inmuebleId);
    expect(fila).toMatchObject({
      matricula: 'Registro General, finca 77, folio 8, libro 9A',
      categoriaIusi: 'comercial',
      valorDeMatriculaFiscal: { valorTotal: '1000000.00', antiguedadEnMeses: 6 },
      valorDeCatastroMunicipal: { valorTotal: '1200000.00', antiguedadEnMeses: 13 },
      pagadoresDelIusi: [{ iusiACargoDe: 'arrendatario', contraparte: 'Arrendador de Reportes' }],
    });
    const sinValores = await leer('inmuebles-y-valores?fecha=2025-01-01');
    expect(sinValores.filas[0]).toMatchObject({ valorDeMatriculaFiscal: null, valorDeCatastroMunicipal: null });
    expect(sinValores.filas[0].pagadoresDelIusi).toEqual([]);
  });

  it('sin permiso de ver contratos, inmuebles y valores no trae quién paga el IUSI, ni en pantalla ni en el Excel', async () => {
    const sinContratos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Contratos',
      permisos: ['parcelas.reportes.ver', 'parcelas.reportes.exportar', 'empresas.inmuebles.ver'],
    });

    const pantalla = await sinContratos.get(`${REPORTES}/inmuebles-y-valores?fecha=2026-07-01`);
    const excel = await sinContratos.get(`${REPORTES}/inmuebles-y-valores/exportar?fecha=2026-07-01`);

    expect(pantalla.estado).toBe(200);
    const fila = pantalla.cuerpo.filas.find((f: { inmuebleId: string }) => f.inmuebleId === inmuebleId);
    expect(fila.pagadoresDelIusi).toEqual([]);
    const texto = JSON.stringify(await filasDeExcel(excel.cuerpo as Buffer));
    expect(texto).toContain('Finca de reportes');
    expect(texto).not.toContain('Arrendador de Reportes');
  });

  it('las parcelas sin inmueble o sin medición salen en el control de datos incompletos', async () => {
    const reporte = await leer(`parcelas-incompletas?localidadId=${localidadId}`);

    expect(reporte.filas).toMatchObject([{ codigo: 'REP-B', sinInmueble: true, sinMedicion: true }]);
  });

  it('cada reporte se exporta a Excel con el mismo filtro', async () => {
    const superficie = await cuenta.propietario.get(
      `${REPORTES}/superficie-por-localidad-y-uso/exportar?localidadId=${localidadId}`,
    );
    const inmuebles = await cuenta.propietario.get(`${REPORTES}/inmuebles-y-valores/exportar?fecha=2026-07-01`);
    const calendario = await cuenta.propietario.get(`${REPORTES}/calendario-de-rentas/exportar?hasta=2026-12-31`);

    expect(JSON.stringify(await filasDeExcel(superficie.cuerpo as Buffer))).toContain('Total de la localidad');
    expect(JSON.stringify(await filasDeExcel(inmuebles.cuerpo as Buffer))).toContain('Finca de reportes');
    expect(JSON.stringify(await filasDeExcel(calendario.cuerpo as Buffer))).toContain('Total');
  });
});
