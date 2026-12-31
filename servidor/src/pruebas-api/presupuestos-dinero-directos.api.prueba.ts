/** Lo que Bancos, Caja chica y Ventas y cobros dicen de lo pagado o cobrado sin documento, sin repetir lo que ya va. */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../modulos/core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi } from './soporte/escenario-de-cobros.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const DESDE = `${HOY.slice(0, 7)}-01`;
const MOMENTO = expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:]{8}\.\d{6}Z$/);

async function aporteDe(cuenta: CuentaDePrueba, titulo: string) {
  const operador = await operadorDeLaCuenta(cuenta);
  const consulta = { hoy: HOY, desde: DESDE, permisos: new Set<string>() };
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, 'presupuestos.dinero', consulta),
  );
  return respuestas.map(({ respuesta }) => respuesta).find((respuesta) => respuesta.titulo === titulo)!;
}

const directosDe = async (cuenta: CuentaDePrueba, titulo: string) => (await aporteDe(cuenta, titulo)).directos;

describe('bancos y anticipos', () => {
  let cobros: EscenarioDeCobrosApi;
  beforeAll(async () => {
    cobros = await EscenarioDeCobrosApi.preparar(entorno, 'dirbancos', ['presupuestos']);
  });

  it('una nota suelta sale con su concepto; el saldo inicial y la anulada no', async () => {
    const conceptoId = await conceptoGeneral(cobros.propietario);
    const nota = async (tipo: string, monto: string) => {
      const respuesta = await cobros.propietario.post('/api/bancos/notas', {
        ...{ cuentaBancariaId: cobros.cuentaBancariaId, tipo, fecha: HOY, monto, conceptoId },
        ...{ referencia: null, beneficiario: null, observaciones: null },
      });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      return respuesta.cuerpo.id as string;
    };
    await nota('debito', '75.00');
    await nota('credito', '20.00');
    const anulada = await nota('debito', '9.00');
    const anulacion = await cobros.propietario.post(`/api/bancos/notas/${anulada}/anular`, { motivo: 'Prueba' });
    expect(anulacion.estado, JSON.stringify(anulacion.cuerpo)).toBeLessThan(300);

    const directos = await directosDe(cobros.escenario.cuenta, 'Bancos');

    expect(directos).toHaveLength(2);
    expect(directos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ clase: 'pago_bancario', centavos: 7500, conceptoBancarioId: conceptoId }),
        expect.objectContaining({ clase: 'cobro_bancario', centavos: 2000, registradoEn: MOMENTO, mes: DESDE }),
      ]),
    );
  });

  it('dice si un depósito es cobro a clientes y si es interés o cargo del banco', async () => {
    const depositar = async (nombre: string, grupoDeFlujo: string | null, esCargoBancario: boolean) => {
      const concepto = await cobros.propietario.post('/api/bancos/conceptos', {
        ...{ nombre, aplicaA: 'credito', actividadDeFlujo: 'operacion', grupoDeFlujo, esCargoBancario },
      });
      expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
      const nota = await cobros.propietario.post('/api/bancos/notas', {
        ...{ cuentaBancariaId: cobros.cuentaBancariaId, tipo: 'credito', fecha: HOY, monto: '1.00' },
        ...{ conceptoId: concepto.cuerpo.id, referencia: null, beneficiario: null, observaciones: null },
      });
      expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
      return concepto.cuerpo.id as string;
    };
    const leche = await depositar('Venta de leche', 'Cobros a clientes', false);
    const abono = await depositar('Abono del banco', null, true);

    const directos = await directosDe(cobros.escenario.cuenta, 'Bancos');

    expect(directos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ conceptoBancarioId: leche, esCobroDeClientes: true, esInteresOCargo: false }),
        expect.objectContaining({ conceptoBancarioId: abono, esCobroDeClientes: false, esInteresOCargo: true }),
      ]),
    );
  });

  it('el anticipo sin aplicar sale por lo que le queda', async () => {
    const respuesta = await cobros.cobrar({
      ...{
        forma: 'deposito',
        medio: 'transferencia',
        monto: '300.00',
        fecha: HOY,
        cuentaBancariaId: cobros.cuentaBancariaId,
      },
      ...{ aplicaciones: [], anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'cobro' },
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);

    const directos = await directosDe(cobros.escenario.cuenta, 'Ventas y cobros');

    expect(directos).toMatchObject([{ clase: 'anticipo', centavos: 30_000, mes: DESDE, registradoEn: MOMENTO }]);
  });
});

describe('caja chica', () => {
  it('un vale de gasto sale con su concepto', async () => {
    const caja = await EscenarioDeComprobantes.preparar(entorno, 'dircaja', [
      ...['terceros', 'libro-de-compras', 'bancos', 'caja-chica', 'presupuestos'],
    ]);
    const fondo = await caja.abrirFondo('Caja del dinero', { monto: '1000.00' });
    const vale = await caja.registrarVale(fondo.id);
    expect(vale.estado, JSON.stringify(vale.cuerpo)).toBe(201);

    const directos = await directosDe(caja.libro.cuenta, 'Caja chica');

    expect(directos).toMatchObject([{ clase: 'gasto', centavos: 5000, conceptoDeGastoId: caja.conceptoId }]);
  });

  it('la factura que espera fondo en la bandeja es dinero que falta pagar', async () => {
    const caja = await EscenarioDeComprobantes.preparar(entorno, 'dirbandeja', [
      ...['terceros', 'libro-de-compras', 'bancos', 'caja-chica', 'presupuestos'],
    ]);
    await caja.registrarEnElLibro();

    const { pagos } = await aporteDe(caja.libro.cuenta, 'Caja chica');

    expect(pagos).toEqual([
      { sentido: 'sale', concepto: 'Facturas sin asignar a un fondo', fecha: HOY, centavos: 112000 },
    ]);
  });
});
