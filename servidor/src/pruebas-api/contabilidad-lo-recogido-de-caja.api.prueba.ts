/**
 * CT-ORI-h2 con Caja chica: devolver a la bandeja un comprobante anterior al inicio con la apertura armada deja cuadrado
 * el día de hoy, el cierre del mes intermedio explica la diferencia y propone el motivo, y lo asignado después del corte
 * entra en la apertura que se arma luego. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { EscenarioDeComprobantes, RUTA_DE_CAJA_CHICA } from './soporte/caja-chica-comprobantes.js';
import { MODULOS_DE_CAJA_CHICA } from './soporte/caja-chica-fondos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  crearCuentaDeDetalle,
  diferenciasDeCadaMes,
  fijarElInicioDeLaEmpresa,
} from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { cerrarMes, reabrirMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const EMPRESA_DESDE = '2026-08-01';
const INICIO = '2026-09-01';
const EMISION = '2026-08-10';

const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;
let fondoId: string;
let asignado: string;
let enBandeja: string;
let deVuelta: string;
let conCompraAnulada: { documentoId: string };

const exigir = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};
const carga = (parte: string) => `/api/empresas/${e.caja.cuenta.empresaId}/carga-inicial${parte}`;
const reprocesar = async () => exigir(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));

/** Las diferencias de hoy de las cuentas de Caja chica. */
async function diferenciasDeHoy(): Promise<unknown[]> {
  const cuadratura = exigir(await e.propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${HOY}`));
  return cuadratura.diferencias.filter(({ modulos }: { modulos: string[] }) => modulos.includes('Caja chica'));
}

async function enlazarCuentas(): Promise<void> {
  const enlazar = async (rol: string, codigo: string, llave: string | null = null) => {
    const cuentaId = await crearCuentaDeDetalle(e.propietario(), { codigo, nombre: `Cuenta de ${rol}` });
    await enlazarRol(e.libro, { rol, llave, cuentaId });
  };
  await enlazar('cuenta_bancaria', '1.4', e.caja.cuentaBancariaId);
  await enlazar('caja_chica', '1.5');
  await enlazar('documentos_por_asignar', '1.6');
  await enlazar('puente_de_apertura', '1.7');
  await enlazar('apertura_por_regularizar', '1.8');
}

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'recogidocaja', [...MODULOS_DE_CAJA_CHICA, 'contabilidad']);
  await fijarElInicioDeLaEmpresa(e.caja.cuenta, EMPRESA_DESDE);
  fondoId = (await e.abrirFondo('Fondo de la finca', { monto: '9000.00' })).id;
  // El fondo se abre hoy: se le atrasa la apertura para que sus compras sean anteriores al inicio.
  await comoPropietario('update caja_chica.fondos set fecha_de_apertura = $2 where empresa_id = $1', [
    e.caja.cuenta.empresaId,
    EMPRESA_DESDE,
  ]);
  const primero = await e.registrarEnElLibro({ fechaEmision: EMISION });
  asignado = (await e.enLaBandeja(primero.documentoId)).id;
  await e.asignarBien(fondoId, [{ comprobanteId: asignado }]);
  const tercero = await e.registrarEnElLibro({ fechaEmision: EMISION });
  deVuelta = (await e.enLaBandeja(tercero.documentoId)).id;
  conCompraAnulada = await e.registrarEnElLibro({ fechaEmision: EMISION });
  const cuarto = (await e.enLaBandeja(conCompraAnulada.documentoId)).id;
  await e.asignarBien(fondoId, [{ comprobanteId: deVuelta }, { comprobanteId: cuarto }]);
  const segundo = await e.registrarEnElLibro({ fechaEmision: EMISION });
  enBandeja = (await e.enLaBandeja(segundo.documentoId)).id;
  exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista' }));
  await iniciarContabilidad(e.libro, INICIO, 'posterior');
  await enlazarCuentas();
  exigir(await e.propietario().post('/api/contabilidad/inicio/aperturas', {}));
  await reprocesar();
});

describe('devolver a la bandeja un comprobante que recogió la apertura', () => {
  it('al armar la apertura todo cuadra', async () => {
    expect(await diferenciasDeHoy()).toEqual([]);
  });

  it('devolverlo lo asienta hoy y hoy sigue cuadrando', async () => {
    const ruta = `${RUTA_DE_CAJA_CHICA}/comprobantes/${asignado}/devolver-a-la-bandeja`;
    exigir(await e.propietario().post(ruta, { motivo: 'No era de este fondo' }));
    await reprocesar();

    expect(await diferenciasDeHoy()).toEqual([]);
  });

  it('el cierre de un mes intermedio explica la diferencia y propone el motivo', async () => {
    const { hallazgos } = await revisar(e.propietario(), 10);

    const deCaja = hallazgos.find(({ mensaje }: { mensaje: string }) => mensaje.includes('1.5 Cuenta'));
    expect(deCaja.mensaje).toContain('La explica lo anterior al inicio que se corrigió después');
    expect(deCaja.mensaje).not.toContain('Falta explicar');
    expect(deCaja.motivoPropuesto).toMatch(
      new RegExp(`^Registro anterior al inicio, anulado el \\d\\d/\\d\\d/${HOY.slice(0, 4)}`),
    );
  });

  it('lo asignado después del corte entra en la apertura que se arma luego', async () => {
    await e.asignarBien(fondoId, [{ comprobanteId: enBandeja }]);
    await reprocesar();
    expect(await diferenciasDeHoy()).toEqual([]);

    exigir(await e.propietario().post(carga('/reabrir'), { motivo: 'Corregir' }));
    exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista otra vez' }));
    await reprocesar();

    expect(await diferenciasDeHoy()).toEqual([]);
  });
});

const devolver = async (comprobanteId: string) => {
  const ruta = `${RUTA_DE_CAJA_CHICA}/comprobantes/${comprobanteId}/devolver-a-la-bandeja`;
  exigir(await e.propietario().post(ruta, { motivo: 'No era de este fondo' }));
};

async function armarOtraVez(): Promise<void> {
  exigir(await e.propietario().post(carga('/reabrir'), { motivo: 'Corregir' }));
  exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista otra vez' }));
  await reprocesar();
}

/** Sin la cuenta del banco (`1.4`), cuyo depósito de preparación no se contabiliza. */
const diferenciasPorMes = async () =>
  (await diferenciasDeCadaMes(e.propietario(), INICIO)).filter((una) => !una.includes(' 1.4 '));

/** Un vale del 20 de agosto, anterior al inicio, registrado con la apertura armada y anulado después. */
async function valeTardioAnulado(antesDeAnular: () => Promise<unknown> = async () => undefined): Promise<void> {
  const vale = exigir(await e.registrarVale(fondoId, { fecha: '2026-08-20' }), 201);
  await antesDeAnular();
  const ruta = `${RUTA_DE_CAJA_CHICA}/comprobantes/${vale.comprobantes[0].id}/anular`;
  exigir(await e.propietario().post(ruta, { motivo: 'El gasto no se hizo' }));
  await reprocesar();
}

describe('lo que pasa después con el mismo comprobante', () => {
  it('devuelto y asignado otra vez, al armar de nuevo conserva la asignación nueva en todos los meses', async () => {
    await devolver(deVuelta);
    await e.asignarBien(fondoId, [{ comprobanteId: deVuelta, fecha: '2026-09-10' }]);
    await reprocesar();

    await armarOtraVez();

    expect(await diferenciasPorMes()).toEqual([]);
  });

  it('anular la compra de un comprobante recogido devuelve el dinero al fondo', async () => {
    const ruta = `${RUTA_DOCUMENTOS}/${conCompraAnulada.documentoId}/anular`;
    exigir(await e.propietario().post(ruta, { causa: 'error_de_captura', motivo: 'No era' }));
    await reprocesar();

    expect(await diferenciasDeHoy()).toEqual([]);
    await armarOtraVez();
    expect(await diferenciasPorMes()).toEqual([]);
  });

  it('un vale registrado tarde y anulado entra en la apertura nueva con su contraria', async () => {
    await valeTardioAnulado();

    await armarOtraVez();

    expect(await diferenciasPorMes()).toEqual([]);
  });

  it('lo mismo si el mes del inicio estaba cerrado al anularlo', async () => {
    await valeTardioAnulado(async () => exigir(await cerrarMes(e.propietario(), 9, { motivo: 'Prueba' })));
    exigir(await reabrirMes(e.propietario(), 9));

    await armarOtraVez();

    expect(await diferenciasPorMes()).toEqual([]);
  });
});
