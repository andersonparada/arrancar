/**
 * Reportes de Activos fijos (AF-10 y AFI-7): lo que cada uno dice sobre activos con dos meses cerrados, el corte que
 * exigen, el Excel, el hallazgo de bodega en la revisión del cierre, los permisos y el aislamiento entre cuentas.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, crearUbicaciones, datosDeActivo } from './soporte/escenario-de-activos.js';
import { cerrarMes, grupoEnUso } from './soporte/escenario-de-divisiones.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ACTIVOS = '/api/activos-fijos/activos';
const REPORTES = '/api/activos-fijos/reportes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let soloVer: ClienteApi;
let ubicacion: { localidadId: string; departamentoId: string };
let vehiculosId: string;
let pickUpId: string;
let sillasId: string;

/** Un vehículo de Q250,000.00 en uso desde el 10 de septiembre de 2026 (contable 60 meses y fiscal 20 %, sin residual). */
async function pickUpEnUso(): Promise<string> {
  const creado = await cuenta.propietario.post(
    ACTIVOS,
    datosDeActivo(vehiculosId, { descripcion: 'Pick-up', fechaDeAdquisicion: '2026-09-01' }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-09-05',
    monto: '250000.00',
    documentoDeSoporte: 'Factura 7',
  };
  expect((await cuenta.propietario.post(`${ACTIVOS}/${id}/costos`, costo)).estado).toBe(201);
  const uso = {
    fechaDeInicioDeUso: '2026-09-10',
    porcentajeFiscal: '20.00',
    vidaUtilContableMeses: 60,
    valorResidual: '0.00',
  };
  expect((await cuenta.propietario.post(`${ACTIVOS}/${id}/poner-en-uso`, uso)).estado).toBe(200);
  return id;
}

const trasladar = (activoId: string, cambios: Record<string, unknown>) =>
  cuenta.propietario.post('/api/activos-fijos/traslados', {
    ...{ fecha: '2026-10-05', recibidoPor: 'Marta López', motivo: 'Entrega para su uso' },
    ...{ localidadId: ubicacion.localidadId, departamentoId: ubicacion.departamentoId },
    ...{ responsable: 'Marta López', renglones: [{ activoId }], ...cambios },
  });

const reporte = (nombre: string, consulta = '', cliente: ClienteApi = cuenta.propietario) =>
  cliente.get(`${REPORTES}/${nombre}${consulta}`);

async function hojaDe(cliente: ClienteApi, ruta: string): Promise<ExcelJS.Worksheet> {
  const respuesta = await cliente.get(ruta);
  expect(respuesta.estado).toBe(200);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(respuesta.cuerpo);
  return libro.worksheets[0]!;
}

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'activos-fijos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Reportes AF', usuario: 'propietarioreportesaf', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Reportes AF ajena', usuario: 'reportesafajeno', modulos });
  soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Consultor',
    apellidos: 'Reportes',
    permisos: ['activos-fijos.reportes.ver'],
  });
  ubicacion = await crearUbicaciones(cuenta);
  vehiculosId = await claseDe(cuenta, 'Vehículos');
  pickUpId = await pickUpEnUso();
  sillasId = await grupoEnUso(cuenta, vehiculosId, { cantidad: 50, monto: '5000.00' });
  expect((await trasladar(pickUpId, {})).estado).toBe(201);
  const aBodega = await trasladar(sillasId, { fecha: '2026-09-20', aBodega: true, responsable: null });
  expect(aBodega.estado, JSON.stringify(aBodega.cuerpo)).toBe(201);
});

describe('antes de cerrar ningún mes', () => {
  it('los reportes con fecha de corte lo piden: no hay cuotas de dónde sacarlos', async () => {
    for (const nombre of ['registro-de-activos', 'cuadro-fiscal-y-contable', 'obras-en-construccion']) {
      const respuesta = await reporte(nombre);
      expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([422, 'reporte_sin_mes_cerrado']);
    }
  });

  it('los de hoy (existencias, bodega, responsiva, por ubicación) ya se ven', async () => {
    const existencias = await reporte('existencias-de-bienes-de-uso');

    expect(existencias.estado).toBe(200);
    expect(existencias.cuerpo.total).toEqual({ unidadesTotales: 51, enBodega: 50, entregadas: 1, enConstruccion: 0 });
  });
});

describe('con septiembre y octubre cerrados', () => {
  beforeAll(async () => {
    await cerrarMes(cuenta, '2026-09-01');
    await cerrarMes(cuenta, '2026-10-01');
  });

  it('el registro de activos da las cifras de los dos libros al último mes cerrado y cuadra por clase', async () => {
    const respuesta = await reporte('registro-de-activos');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.corte).toBe('2026-10-01');
    const pickUp = respuesta.cuerpo.filas.find((f: { descripcion: string }) => f.descripcion === 'Pick-up');
    expect(pickUp).toMatchObject({
      ...{ costo: '250000.00', depreciacionAcumuladaContable: '8333.34', valorEnLibros: '241666.66' },
      ...{ baseFiscal: '250000.00', depreciacionAcumuladaFiscal: '8333.34', valorFiscalPorDepreciar: '241666.66' },
      ...{ localidadNombre: 'Finca La Esperanza', responsable: 'Marta López' },
    });
    expect(respuesta.cuerpo.totalesPorClase).toEqual([
      expect.objectContaining({ clase: 'Vehículos', costo: '255000.00' }),
    ]);
    expect(respuesta.cuerpo.total.costo).toBe('255000.00');
  });

  it('con corte en septiembre solo cuenta lo depreciado hasta septiembre; uno posterior al último cerrado se rechaza', async () => {
    const septiembre = await reporte('registro-de-activos', '?corte=2026-09-01');
    const futuro = await reporte('registro-de-activos', '?corte=2026-11-01');

    const pickUp = septiembre.cuerpo.filas.find((f: { descripcion: string }) => f.descripcion === 'Pick-up');
    expect(pickUp.depreciacionAcumuladaContable).toBe('4166.67');
    expect([futuro.estado, futuro.cuerpo.error.codigo]).toEqual([422, 'reporte_corte_sin_cerrar']);
  });

  it('un corte anterior al primer mes cerrado se rechaza', async () => {
    const antes = await reporte('registro-de-activos', '?corte=2026-08-01');

    expect([antes.estado, antes.cuerpo.error.codigo]).toEqual([422, 'reporte_corte_anterior_al_primer_cierre']);
  });

  it('la depreciación del período suma las cuotas de los meses cerrados', async () => {
    const respuesta = await reporte('depreciacion-del-periodo', '?desde=2026-09-01&hasta=2026-10-01');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.filas).toHaveLength(4);
    expect(respuesta.cuerpo.porClase).toEqual([expect.objectContaining({ nombre: 'Vehículos' })]);
    expect(respuesta.cuerpo.cuotaFiscalDeBienesOciosos).toBe('0.00');
    const soloFiscal = await reporte('depreciacion-del-periodo', '?desde=2026-09-01&hasta=2026-09-01&libro=fiscal');
    expect(soloFiscal.cuerpo.libro).toBe('fiscal');
    expect(soloFiscal.cuerpo.total.contable).toBe('0.00');
    const invertido = await reporte('depreciacion-del-periodo', '?desde=2026-10-01&hasta=2026-09-01');
    expect([invertido.estado, invertido.cuerpo.error.codigo]).toEqual([400, 'reporte_rango_invalido']);
  });

  it('el cuadro fiscal y contable da la diferencia temporaria; sin régimen sobre utilidades no lleva ISR', async () => {
    const respuesta = await reporte('cuadro-fiscal-y-contable');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.anio).toBe(2026);
    expect(respuesta.cuerpo.total.diferenciaTemporaria).toBe('0.00');
    expect(respuesta.cuerpo.filas[0]).toHaveProperty('valorFiscalPorDepreciar');
  });

  it('los movimientos del período traen altas, costos, traslados y se filtran por tipo', async () => {
    const todos = await reporte('movimientos-del-periodo', '?desde=2026-09-01&hasta=2026-10-31');
    const traslados = await reporte('movimientos-del-periodo', '?desde=2026-09-01&hasta=2026-10-31&tipo=traslado');

    const tipos = new Set(todos.cuerpo.filas.map((f: { tipo: string }) => f.tipo));
    expect([...tipos].sort()).toEqual(['alta', 'costo', 'traslado']);
    expect(traslados.cuerpo.filas).toHaveLength(2);
    expect(traslados.cuerpo.filas.some((f: { detalle: string }) => f.detalle.includes('Bodega de activos'))).toBe(true);
  });

  it('no hay obras ni totalmente depreciados en este escenario', async () => {
    expect((await reporte('obras-en-construccion')).cuerpo.filas).toEqual([]);
    expect((await reporte('totalmente-depreciados')).cuerpo.filas).toEqual([]);
  });
});

describe('bienes de uso: existencias, bodega y responsiva', () => {
  it('las existencias cuentan unidades en bodega y entregadas y se filtran por bodega', async () => {
    const todas = await reporte('existencias-de-bienes-de-uso');
    const enBodega = await reporte('existencias-de-bienes-de-uso', '?soloEnBodega=true');

    expect(todas.cuerpo.filas).toHaveLength(2);
    expect(enBodega.cuerpo.filas).toEqual([expect.objectContaining({ descripcion: 'Silla apilable', enBodega: 50 })]);
  });

  it('el reporte de bodega muestra desde cuándo y cuántos meses lleva cada bien sin asignar', async () => {
    const respuesta = await reporte('en-bodega');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.mesesDeAviso).toBe(6);
    expect(respuesta.cuerpo.filas).toHaveLength(1);
    expect(respuesta.cuerpo.filas[0]).toMatchObject({
      descripcion: 'Silla apilable',
      desde: '2026-09-20',
      cantidad: 50,
    });
    expect(respuesta.cuerpo.filas[0].mesesEnBodega).toBeGreaterThanOrEqual(2);
    expect((await reporte('en-bodega', '?mesesMinimos=1200')).cuerpo.filas).toEqual([]);
  });

  it('la responsiva agrupa por responsable con el título de la empresa y no incluye lo que está en bodega', async () => {
    const respuesta = await reporte('responsiva', '?responsable=marta');

    expect(respuesta.cuerpo.titulo).toBe('Responsiva de bienes');
    expect(respuesta.cuerpo.responsables).toEqual([
      expect.objectContaining({ responsable: 'Marta López', totalDeUnidades: 1 }),
    ]);
    expect(respuesta.cuerpo.responsables[0].bienes[0]).toMatchObject({
      descripcion: 'Pick-up',
      fechaDeEntrega: '2026-10-05',
    });
  });

  it('activos por localidad y responsable lista los dos con sus unidades', async () => {
    const respuesta = await reporte('activos-por-localidad-y-responsable', `?localidadId=${ubicacion.localidadId}`);

    expect(respuesta.cuerpo.totalDeUnidades).toBe(51);
  });
});

describe('el hallazgo de bodega en la revisión del cierre', () => {
  it('con un aviso de un mes, lo que lleva más en la bodega sale como aviso del cierre', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const ajuste = await entorno.soporte.put('/api/configuracion/activos-fijos.bodega.meses_de_aviso', {
      nivel: 'empresa',
      valor: 1,
    });
    expect(ajuste.estado).toBe(204);

    const revision = await cuenta.propietario.get('/api/activos-fijos/depreciacion/2026-11-01/revision');

    const aviso = revision.cuerpo.hallazgos.find((h: { codigo: string }) => h.codigo === 'bodega_antigua');
    expect(aviso).toMatchObject({ nivel: 'aviso', cantidad: 1 });
    expect(await reporte('en-bodega')).toMatchObject({ cuerpo: { mesesDeAviso: 1 } });
  });
});

describe('Excel', () => {
  it('el registro se exporta con su fila de total y el existencias con las unidades', async () => {
    const registro = await hojaDe(cuenta.propietario, `${REPORTES}/registro-de-activos/exportar`);
    const existencias = await hojaDe(cuenta.propietario, `${REPORTES}/existencias-de-bienes-de-uso/exportar`);

    expect(registro.getRow(1).getCell(1).value).toBe('Código');
    const codigos = registro.getColumn(1).values.map((valor) => String(valor ?? ''));
    expect(codigos).toContain('TOTAL');
    expect(existencias.rowCount).toBeGreaterThanOrEqual(4);
  });

  it('el Excel lleva el mismo filtro que la pantalla y valida la consulta', async () => {
    const malo = await cuenta.propietario.get(`${REPORTES}/registro-de-activos/exportar?corte=2026-09-15`);

    expect(malo.estado).toBe(400);
    const hoja = await hojaDe(cuenta.propietario, `${REPORTES}/responsiva/exportar?responsable=marta`);
    expect(hoja.rowCount).toBeGreaterThanOrEqual(3);
  });
});

describe('permisos y aislamiento', () => {
  it('ver no da derecho a exportar, y sin permiso no se ve nada', async () => {
    const sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Permisos',
      permisos: ['activos-fijos.activos.ver'],
    });

    expect((await reporte('en-bodega', '', soloVer)).estado).toBe(200);
    expect((await soloVer.get(`${REPORTES}/en-bodega/exportar`)).estado).toBe(403);
    expect((await reporte('en-bodega', '', sinPermiso)).estado).toBe(403);
  });

  it('otra cuenta no ve los activos de esta', async () => {
    const existencias = await reporte('existencias-de-bienes-de-uso', '', ajena.propietario);
    const responsiva = await reporte('responsiva', '', ajena.propietario);

    expect(existencias.cuerpo.filas).toEqual([]);
    expect(responsiva.cuerpo.responsables).toEqual([]);
  });
});
