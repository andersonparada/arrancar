/**
 * CT-ORI-h2 con Cuentas por liquidar: un gasto recogido por la apertura se quita, se vuelve a asignar y se arma otra vez,
 * y un gasto registrado tarde y anulado entra en la apertura nueva. Cada paso revisa la cuadratura de todos los meses.
 * Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  diferenciasDeCadaMes,
  fijarElInicioDeLaEmpresa,
} from './soporte/contabilidad-de-modulos.js';
import { RUTA_DE_ANTICIPOS } from './soporte/cuentas-por-liquidar-anticipos.js';
import { EscenarioDeGastos } from './soporte/cuentas-por-liquidar-gastos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const EMPRESA_DESDE = '2026-08-01';
const INICIO = '2026-09-01';
const MODULOS = ['terceros', 'libro-de-compras', 'bancos', 'cuentas-por-liquidar', 'contabilidad'];

const entorno = usarEntornoApi();
let e: EscenarioDeGastos;
let anticipoId: string;
let gastoId: string;

const exigir = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};
const carga = (parte: string) => `/api/empresas/${e.anticipos.cuenta.empresaId}/carga-inicial${parte}`;
const reprocesar = async () => exigir(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
/** Sin la cuenta del banco (`1.4`), cuyo depósito de preparación no se contabiliza. */
const diferencias = async () =>
  (await diferenciasDeCadaMes(e.propietario(), INICIO)).filter((una) => !una.includes(' 1.4 '));

async function armarOtraVez(): Promise<void> {
  exigir(await e.propietario().post(carga('/reabrir'), { motivo: 'Corregir' }));
  exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista otra vez' }));
  await reprocesar();
}

const asignar = async (fecha?: string) =>
  exigir(await e.asignar(e.propietario(), anticipoId, [{ gastoId, ...(fecha ? { fecha } : {}) }]), 201);

async function enlazarCuentas(): Promise<void> {
  const libro = { cuenta: e.anticipos.cuenta } as EscenarioDeDocumentos;
  const enlazar = async (rol: string, codigo: string, llave: string | null = null) => {
    const cuentaId = await crearCuentaDeDetalle(e.propietario(), { codigo, nombre: `Cuenta de ${rol}` });
    await enlazarRol(libro, { rol, llave, cuentaId });
  };
  await enlazar('cuenta_bancaria', '1.4', e.anticipos.cuentaBancariaId);
  await enlazar('anticipos_por_liquidar', '1.5');
  await enlazar('documentos_por_asignar', '1.6');
  await enlazar('puente_de_apertura', '1.7');
  await enlazar('apertura_por_regularizar', '1.8');
}

beforeAll(async () => {
  e = await EscenarioDeGastos.preparar(entorno, 'recogidoanticipos', MODULOS);
  await fijarElInicioDeLaEmpresa(e.anticipos.cuenta, EMPRESA_DESDE);
  const beneficiario = await e.anticipos.tercero('Pedro', 'López');
  const cheque = e.anticipos.conCheque(beneficiario, '9000.00', { fecha: '2026-08-05', fechaLimite: '2026-12-31' });
  anticipoId = (await e.anticipos.entregar(cheque)).id;
  gastoId = (await e.enLaBandeja({ fechaEmision: '2026-08-10' })).gastoId;
  await asignar('2026-08-12');
  const libro = { cuenta: e.anticipos.cuenta, conceptoId: e.anticipos.conceptoDeGastoId } as EscenarioDeDocumentos;
  exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista' }));
  await iniciarContabilidad(libro, INICIO, 'posterior');
  await enlazarCuentas();
  exigir(await e.propietario().post('/api/contabilidad/inicio/aperturas', {}));
  await reprocesar();
});

describe('un gasto de anticipo que recogió la apertura', () => {
  it('al armar la apertura todos los meses cuadran', async () => {
    expect(await diferencias()).toEqual([]);
  });

  it('quitado y asignado otra vez, al armar de nuevo conserva la asignación nueva', async () => {
    exigir(await e.quitar(e.propietario(), gastoId));
    // Con fecha desde el inicio: su partida no es de las registradas tarde.
    await asignar('2026-09-10');
    await reprocesar();

    await armarOtraVez();

    expect(await diferencias()).toEqual([]);
  });

  it('un gasto sin documento registrado tarde y anulado entra en la apertura nueva', async () => {
    const gasto = {
      ...{ fecha: '2026-08-20', monto: '500.00', descripcion: 'Peaje', pagadoA: 'Caseta' },
      ...{ conceptoDeGastoId: e.anticipos.conceptoDeGastoId, motivoSinDocumento: 'No da factura' },
    };
    const creado = exigir(
      await e.propietario().post(`${RUTA_DE_ANTICIPOS}/${anticipoId}/gastos/sin-documento`, gasto),
      201,
    );
    await reprocesar();
    exigir(await e.quitar(e.propietario(), creado.gasto?.id ?? creado.id));
    await reprocesar();

    await armarOtraVez();

    expect(await diferencias()).toEqual([]);
  });
});
