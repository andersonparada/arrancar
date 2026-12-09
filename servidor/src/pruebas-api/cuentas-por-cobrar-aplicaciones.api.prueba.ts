/**
 * CXC-2: una nota de crédito recibida se aplica sola a su factura; el saldo libre de un abono se aplica a mano a otros
 * cargos del cliente y se puede quitar con su motivo (queda en la auditoría); los saldos se calculan a una fecha de corte.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ManejadorDuplicadoParaLaOrden } from '../modulos/core/mediador/aplicacion/errores.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar';
const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;
let facturaUno: { libro: string; cartera: string };
let facturaDos: { libro: string; cartera: string };
let nota: string;
let notaLibre: string;

const propietario = () => escenario.cuenta.propietario;
const registrar = (cambios: Record<string, unknown> = {}) =>
  propietario().post(RUTA_LIBRO, documentoDeVentaDePrueba(escenario, cambios));
const documento = async (id: string) => (await propietario().get(`${RUTA}/documentos/${id}`)).cuerpo;
const aplicacionesDe = async (id: string) =>
  (await propietario().get(`${RUTA}/documentos/${id}/aplicaciones`)).cuerpo as Array<{ id: string; monto: string }>;
const saldos = (corte = '') => propietario().get(`${RUTA}/clientes/${escenario.clienteId}/saldos${corte}`);

/** El id de cartera de un documento del libro. */
async function idDeCartera(documentoDelLibro: string): Promise<string> {
  const filas = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.documentos where documento_id = $1',
    [documentoDelLibro],
  );
  return filas[0]!.id;
}

/** Libro de ventas pregunta al módulo si admite documentos nuevos: se responde con el interruptor real de la empresa. */
function responderElInterruptor(): void {
  try {
    mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.admite_documentos_nuevos', async (_datos, operador) => {
      const [fila] = await comoPropietario<{ cartera: boolean }>(
        'select cartera from cuentas_por_cobrar.funciones_de_empresa where empresa_id = $1',
        [operador.empresaId],
      );
      return { admite: fila?.cartera ?? false };
    });
  } catch (error) {
    if (!(error instanceof ManejadorDuplicadoParaLaOrden)) throw error;
  }
}

async function facturar(numero: string): Promise<{ libro: string; cartera: string }> {
  const respuesta = await registrar({ serie: 'B', numero });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { libro: respuesta.cuerpo.documento.id, cartera: await idDeCartera(respuesta.cuerpo.documento.id) };
}

beforeAll(async () => {
  responderElInterruptor();
  escenario = await prepararEscenarioDeVentas(entorno, 'carteraaplicaciones', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
  facturaUno = await facturar('1');
  facturaDos = await facturar('2');
});

describe('la nota recibida se aplica sola', () => {
  it('rebaja la factura que corrige, deja el abono sin saldo libre y lo muestra en las aplicaciones', async () => {
    const respuesta = await registrar({
      tipo: 'nota_de_credito',
      serie: 'N',
      numero: '1',
      documentoAfectadoId: facturaUno.libro,
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '112.00' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    nota = await idDeCartera(respuesta.cuerpo.documento.id);
    expect(await documento(facturaUno.cartera)).toMatchObject({
      total: '1120.00',
      aplicado: '112.00',
      saldo: '1008.00',
    });
    expect(await documento(nota)).toMatchObject({ total: '112.00', aplicado: '112.00', saldo: '0.00' });
    const [aplicacion] = await aplicacionesDe(nota);
    expect(aplicacion).toMatchObject({ monto: '112.00', abono: 'N-1', cargo: 'B-1', automatica: true });
  });

  it('los saldos del cliente suman los cargos y respetan la fecha de corte', async () => {
    const hoy = (await saldos()).cuerpo;
    expect(hoy).toMatchObject({ corte: HOY, deuda: '2128.00', aFavor: '0.00', neto: '2128.00' });
    expect(hoy.cargos).toHaveLength(2);
    expect(hoy.cargos[0]).toMatchObject({ deControl: false });
    expect(hoy.abonos).toHaveLength(0);
    const antes = (await saldos('?corte=2020-01-01')).cuerpo;
    expect(antes).toMatchObject({ corte: '2020-01-01', deuda: '0.00', neto: '0.00' });
    const futuro = await saldos('?corte=2999-01-01');
    expect(futuro.cuerpo.error.codigo).toBe('corte_futuro');
  });
});

describe('quitar una aplicación y aplicarla a mano', () => {
  const aplicar = (abono: string, aplicaciones: Array<{ cargoId: string; monto: string }>) =>
    propietario().post(`${RUTA}/abonos/${abono}/aplicar`, { aplicaciones });

  it('la aplicación automática de la nota a su factura no se quita', async () => {
    const [aplicacion] = await aplicacionesDe(nota);
    const quitada = await propietario().post(`${RUTA}/aplicaciones-de-abonos/${aplicacion!.id}/quitar`, {
      motivo: 'Quiero otra factura',
    });
    expect(quitada.cuerpo.error.codigo).toBe('aplicacion_automatica_no_se_quita');
    expect(await documento(facturaUno.cartera)).toMatchObject({ saldo: '1008.00' });
  });

  it('un abono sin factura propia se aplica a mano; quitarla pide motivo, libera el saldo y se audita', async () => {
    const chica = await registrar({
      serie: 'B',
      numero: '3',
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '112.00' }],
    });
    expect(chica.estado, JSON.stringify(chica.cuerpo)).toBe(201);
    const respuesta = await registrar({
      tipo: 'nota_de_credito',
      serie: 'N',
      numero: '2',
      documentoAfectadoId: chica.cuerpo.documento.id,
      lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '112.00' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    notaLibre = await idDeCartera(respuesta.cuerpo.documento.id);
    // Deja el abono con saldo libre: como si la aplicación automática no existiera.
    await comoPropietario('update cuentas_por_cobrar.aplicaciones_de_abonos set vigente = false where abono_id = $1', [
      notaLibre,
    ]);
    const hecha = await aplicar(notaLibre, [{ cargoId: facturaDos.cartera, monto: '112.00' }]);
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
    const aplicacion = (await aplicacionesDe(notaLibre)).find(({ monto }) => monto === '112.00');
    expect(aplicacion).toMatchObject({ automatica: false });
    const ruta = `${RUTA}/aplicaciones-de-abonos/${aplicacion!.id}/quitar`;
    expect((await propietario().post(ruta, { motivo: '  ' })).estado).toBe(400);
    const quitada = await propietario().post(ruta, { motivo: 'Era de la otra factura' });
    expect(quitada.estado, JSON.stringify(quitada.cuerpo)).toBe(204);
    expect(await documento(notaLibre)).toMatchObject({ saldo: '112.00' });
    expect(await documento(facturaDos.cartera)).toMatchObject({ saldo: '1120.00' });
    const auditado = await comoPropietario<{ motivo: string }>(
      "select motivo from core.auditoria where recurso = 'cuentas-por-cobrar.aplicaciones-de-abonos' and accion = 'quitar' and registro_id = $1",
      [aplicacion!.id],
    );
    expect(auditado[0]?.motivo).toBe('Era de la otra factura');
    const otraVez = await propietario().post(ruta, { motivo: 'Otra vez' });
    expect(otraVez.cuerpo.error.codigo).toBe('aplicacion_no_vigente');
    expect((await saldos()).cuerpo).toMatchObject({ deuda: '2240.00', aFavor: '112.00', neto: '2128.00' });
  });

  it('el saldo libre se aplica a mano a otra factura, todo o nada, sin pasarse', async () => {
    const demasiado = await aplicar(notaLibre, [{ cargoId: facturaDos.cartera, monto: '112.01' }]);
    expect(demasiado.cuerpo.error.codigo).toBe('aplicacion_excede_el_abono');
    const aMano = await aplicar(notaLibre, [{ cargoId: facturaDos.cartera, monto: '100.00' }]);
    expect(aMano.estado, JSON.stringify(aMano.cuerpo)).toBe(200);
    expect(aMano.cuerpo).toMatchObject({ id: notaLibre, aplicado: '100.00', saldo: '12.00' });
    expect(await documento(facturaDos.cartera)).toMatchObject({ saldo: '1020.00' });
    const sobrante = await aplicar(notaLibre, [{ cargoId: facturaDos.cartera, monto: '12.01' }]);
    expect(sobrante.cuerpo.error.codigo).toBe('aplicacion_excede_el_abono');
    expect((await aplicacionesDe(notaLibre)).map(({ monto }) => monto).sort()).toEqual(['100.00']);
  });

  it('no aplica a un cargo que no es de este cliente ni a un documento que no es abono', async () => {
    const aUnAbono = await propietario().post(`${RUTA}/abonos/${facturaUno.cartera}/aplicar`, {
      aplicaciones: [{ cargoId: facturaDos.cartera, monto: '1.00' }],
    });
    expect(aUnAbono.cuerpo.error.codigo).toBe('no_es_abono_con_saldo');
    const aUnAbonoComoCargo = await propietario().post(`${RUTA}/abonos/${nota}/aplicar`, {
      aplicaciones: [{ cargoId: nota, monto: '1.00' }],
    });
    expect(aUnAbonoComoCargo.cuerpo.error.codigo).toBe('cargo_no_disponible');
  });
});

describe('permisos', () => {
  it('quien solo ve documentos puede ver saldos y aplicaciones, pero no aplicar ni quitar', async () => {
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Aplicaciones',
      permisos: ['cuentas-por-cobrar.documentos.ver'],
    });
    expect((await lector.get(`${RUTA}/clientes/${escenario.clienteId}/saldos`)).estado).toBe(200);
    expect((await lector.get(`${RUTA}/documentos/${nota}/aplicaciones`)).estado).toBe(200);
    const aplicar = await lector.post(`${RUTA}/abonos/${nota}/aplicar`, {
      aplicaciones: [{ cargoId: facturaDos.cartera, monto: '1.00' }],
    });
    expect(aplicar.estado).toBe(403);
    const [aplicacion] = await aplicacionesDe(nota);
    const quitar = await lector.post(`${RUTA}/aplicaciones-de-abonos/${aplicacion!.id}/quitar`, { motivo: 'X' });
    expect(quitar.estado).toBe(403);
  });
});
