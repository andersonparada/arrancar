/** Lo que cada módulo responde a «Dinero por mes», pedido directamente: monedas, notas, retenciones y planilla. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../modulos/core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { inscribirEnElIgss } from './planilla-declaraciones.soporte.js';
import { PERMISOS_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const DESDE = `${HOY.slice(0, 7)}-01`;
let dolares: BancosEnDolares | undefined;

afterAll(() => dolares?.limpiar());

/** Lo que responde un módulo de la cuenta, por su título. */
async function respuestaDe(cuenta: CuentaDePrueba, titulo: string) {
  const operador = await operadorDeLaCuenta(cuenta);
  const consulta = { hoy: HOY, desde: DESDE, permisos: new Set<string>() };
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, 'presupuestos.dinero', consulta),
  );
  return respuestas.map(({ respuesta }) => respuesta).find((respuesta) => respuesta.titulo === titulo)!;
}

describe('bancos', () => {
  beforeAll(async () => {
    dolares = await BancosEnDolares.preparar(entorno, 'pdin');
  });

  it('una cuenta en dólares entra convertida a quetzales con el tipo de hoy', async () => {
    await dolares!.cuentaConDolares();

    const { saldos } = await respuestaDe(dolares!.con, 'Bancos');

    expect(saldos!.map(({ centavos }) => centavos)).toEqual([750_000]);
  });
});

describe('libro de ventas', () => {
  let cobros: EscenarioDeCobrosApi;
  beforeAll(async () => {
    cobros = await EscenarioDeCobrosApi.preparar(entorno, 'dinerohechos');
  });

  it('la nota de abono rebaja lo vendido y no el impuesto; el recibo no cuenta; la factura especial solo consume', async () => {
    const factura = await cobros.facturar('11200.00');
    const conceptoDeIngresoId = cobros.escenario.conceptoId;
    const linea = (total: string) => ({ serie: 'H', lineas: [{ conceptoDeIngresoId, total }] });
    await cobros.facturar('1120.00', {
      tipo: 'nota_de_abono',
      documentoAfectadoId: factura.libro,
      ...linea('1120.00'),
    });
    for (const [tipo, total] of [
      ['recibo', '500.00'],
      ['factura_especial_recibida', '2240.00'],
    ]) {
      const respuesta = await cobros.propietario.post('/api/libro-de-ventas/documentos', {
        ...{ tipo, clienteId: cobros.clienteId, numero: total, fechaEmision: HOY },
        confirmar: { motivo: 'Prueba del dinero por mes' },
        ...linea(total!),
      });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    }

    const { hechos } = await respuestaDe(cobros.escenario.cuenta, 'Libro de ventas');

    // 10,000 de la factura y 2,000 de la especial, menos los 1,120 de la nota de abono, que no lleva IVA y rebaja la
    // factura. Cada documento llega por separado, con cuándo se registró.
    const suma = (campo: 'baseCentavos' | 'ivaCentavos' | 'totalCentavos' | 'consumeCentavos') =>
      hechos!.reduce((total, hecho) => total + hecho[campo], 0);
    expect(
      [suma('baseCentavos'), suma('ivaCentavos'), suma('totalCentavos'), suma('consumeCentavos')],
      JSON.stringify(hechos),
    ).toEqual([1_000_000, 120_000, 1_120_000, 1_088_000]);
    expect(hechos).toHaveLength(3);
    expect(hechos!.filter(({ corrigeId }) => corrigeId === factura.libro)).toMatchObject([
      { consumeCentavos: -112_000 },
    ]);
    expect(hechos!.every(({ registradoEn }) => /^\d{4}-\d\d-\d\dT[\d:]{8}\.\d{6}Z$/.test(registradoEn))).toBe(true);
  });

  it('la retención sin cobrar llega aunque su mes sea anterior a lo que se consulta', async () => {
    const factura = await cobros.facturar('11200.00');
    await comoPropietario(
      `update libro_de_ventas.retenciones_recibidas set periodo_de_aplicacion = '2024-01-01' where id = $1`,
      [factura.retencion!.id],
    );

    const { retencionesQueNosHacen } = await respuestaDe(cobros.escenario.cuenta, 'Libro de ventas');

    expect(retencionesQueNosHacen).toContainEqual(
      expect.objectContaining({ mes: '2024-01-01', documentoDeVentaId: factura.libro, pendienteDeCobro: true }),
    );
  });
});

describe('planilla', () => {
  it('dice lo devengado y la cuota patronal de lo aprobado', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Hechos de planilla',
      usuario: 'hechosplanilla',
      modulos: ['terceros', 'planilla', 'bancos'],
    });
    await inscribirEnElIgss(cuenta);
    const escenario = await prepararPlanilla(cuenta, {
      trabajador: { afiliadoIgss: true, numeroDeAfiliacion: '12345', motivoSinIgss: null },
      relacion: { tipoDeContrato: 'indefinido', fechaDeFinEstimada: null },
    });
    const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Aprobador',
      apellidos: 'De Hechos',
      permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
    });
    const { planillaId } = await planillaAprobada(cuenta, { escenario, semana: 1, aprobador });
    const [totales] = await comoPropietario<{ devengado: string; aportes: string; fecha: string }>(
      `select total_devengado::text as devengado, total_aportes::text as aportes,
         to_char(fecha_de_devengo, 'YYYY-MM-01') as fecha from planilla.planillas where id = $1`,
      [planillaId],
    );
    const operador = await operadorDeLaCuenta(cuenta);
    const consulta = { hoy: HOY, desde: totales!.fecha, permisos: new Set<string>() };

    const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.preguntarATodos(operador, 'presupuestos.dinero', consulta),
    );

    const { hechos } = respuestas.map(({ respuesta }) => respuesta).find(({ titulo }) => titulo === 'Planilla')!;
    expect(Number(totales!.aportes)).toBeGreaterThan(0);
    expect(hechos).toMatchObject([
      {
        consumeCentavos: Math.round(Number(totales!.devengado) * 100),
        patronalCentavos: Math.round(Number(totales!.aportes) * 100),
      },
    ]);
  });
});
