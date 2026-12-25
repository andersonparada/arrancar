/**
 * VCJ-9 corta: las órdenes con que Cuentas por cobrar registra y anula en el Libro de ventas la factura transcrita desde
 * una venta, contra PostgreSQL y con la cartera de verdad (crea un solo cargo).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { FacturaDeUnaVenta } from '../modulos/core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import {
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;
let operador: Operador;

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'facturasdeventas', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
  const { cuenta } = escenario;
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
    cuenta.empresaId,
  ]);
  const [usuario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
    cuenta.usuario,
  ]);
  operador = {
    cuentaId: cuenta.cuentaId,
    empresaId: cuenta.empresaId,
    usuarioId: usuario!.id,
    esSuperacceso: false,
  };
});

let consecutivo = 0;

/** Una FACT de hoy por Q11,200.00; `cambios` la ajusta. */
function factura(cambios: Partial<FacturaDeUnaVenta> = {}): FacturaDeUnaVenta {
  consecutivo += 1;
  return {
    tipoDte: 'FACT',
    serie: 'vta',
    numero: String(consecutivo),
    autorizacionFel: crypto.randomUUID(),
    fechaEmision: HOY,
    clienteId: escenario.clienteId,
    localidadId: null,
    lineas: [{ conceptoDeIngresoId: escenario.conceptoId, descripcion: 'Maíz', totalCentavos: 1_120_000 }],
    ...cambios,
  };
}
const registrar = (datos: FacturaDeUnaVenta) => mediador.enviar(operador, 'libro-de-ventas.registrar_documento', datos);
const anular = (documentoId: string, causa: 'error_de_captura' | 'fel_anulada_en_la_sat') =>
  mediador.enviar(operador, 'libro-de-ventas.anular_documento', {
    documentoId,
    causa,
    motivo: 'Venta anulada',
    fechaDeAnulacion: causa === 'fel_anulada_en_la_sat' ? HOY : null,
  });
const cargosDe = (documentoId: string) =>
  comoPropietario<{ total: string; estado: string }>(
    'select total, estado from cuentas_por_cobrar.documentos where documento_id = $1',
    [documentoId],
  );
const codigoDe = (promesa: Promise<unknown>) =>
  promesa.then(
    () => 'sin error',
    (error: { codigo?: string }) => error.codigo,
  );

describe('registrar_documento', () => {
  it('anota la factura con su origen y la cartera crea un solo cargo', async () => {
    const respuesta = await registrar(factura());

    expect(respuesta).toMatchObject({ serie: 'VTA', totalCentavos: 1_120_000, ivaCentavos: 120_000 });
    expect(await cargosDe(respuesta.documentoId)).toEqual([{ total: '11200.00', estado: 'vigente' }]);
    const [documento] = await comoPropietario<{ modulo_de_origen: string }>(
      'select modulo_de_origen from libro_de_ventas.documentos where id = $1',
      [respuesta.documentoId],
    );
    expect(documento!.modulo_de_origen).toBe('cuentas-por-cobrar');
  });

  it('una autorización ya registrada no deja nada', async () => {
    const primera = factura();
    await registrar(primera);

    const repetida = factura({ autorizacionFel: primera.autorizacionFel });

    expect(await codigoDe(registrar(repetida))).toBe('documento_repetido');
    const filas = await comoPropietario('select 1 from libro_de_ventas.documentos where autorizacion_fel = $1', [
      primera.autorizacionFel,
    ]);
    expect(filas).toHaveLength(1);
  });

  it('dice lo que se espera que retenga un exportador', async () => {
    await hacerAgenteElCliente(escenario, {
      agenteDeRetencionIva: 'exportador',
      exportaProductosAgropecuarios: true,
    });

    const respuesta = await registrar(factura());

    expect(respuesta.retencionesCentavos).toBe(78_000);
    await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'ninguno' });
  });
});

describe('anular_documento', () => {
  it('desde el libro responde que se anule la venta y nada cambia', async () => {
    const { documentoId } = await registrar(factura());
    const propietario = escenario.cuenta.propietario;

    const anulacion = await propietario.post(`${RUTA}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Desde el libro',
    });
    const eliminacion = await propietario.delete(`${RUTA}/${documentoId}`);

    expect(anulacion.cuerpo.error.codigo).toBe('documento_de_una_venta');
    expect(eliminacion.cuerpo.error.codigo).toBe('documento_de_una_venta');
    expect(await cargosDe(documentoId)).toEqual([{ total: '11200.00', estado: 'vigente' }]);
  });

  it('por error de captura anula el cargo y la factura se vuelve a registrar', async () => {
    const datos = factura();
    const { documentoId } = await registrar(datos);

    await anular(documentoId, 'error_de_captura');

    expect((await cargosDe(documentoId))[0]!.estado).toBe('anulado');
    expect(await codigoDe(registrar(datos))).toBe('sin error');
  });

  it('anulada en la SAT la factura sigue ocupada', async () => {
    const datos = factura();
    const { documentoId } = await registrar(datos);

    await anular(documentoId, 'fel_anulada_en_la_sat');

    expect(await codigoDe(registrar(datos))).toBe('documento_repetido');
  });
});
