import type { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FacturaDeUnaVenta } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import {
  FacturaDeUnaVenta as FacturaSoloDeLaVenta,
  FacturaQueNoEsDeUnaVenta,
  FechaDeFacturaFutura,
  TipoDeFacturaNoAdmitidoEnUnaVenta,
} from '../../../dominio/errores-de-una-venta.js';
import type { PublicadorEventosEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DocumentoConNotasVigentes } from '../../../dominio/errores-de-baja.js';
import {
  armarEscenarioDeVentas,
  CLIENTE,
  CONCEPTO,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import { PeriodoDeclarado } from '../../errores.js';
import { AnularFacturaDeUnaVenta } from './anular-factura-de-una-venta.js';
import { RegistrarFacturaDeUnaVenta } from './registrar-factura-de-una-venta.js';

let e: EscenarioDeVentas;
let registrar: RegistrarFacturaDeUnaVenta;
let anularDesdeLaVenta: AnularFacturaDeUnaVenta;
let filaDeLaSat: DteEmitido | null;

beforeEach(() => {
  e = armarEscenarioDeVentas();
  e.destinos.activosDeLaCuenta = ['cuentas-por-cobrar'];
  filaDeLaSat = null;
  registrar = new RegistrarFacturaDeUnaVenta({
    ...e,
    filasDeLaBandeja: { buscarPorAutorizacion: async () => filaDeLaSat },
  });
  anularDesdeLaVenta = new AnularFacturaDeUnaVenta({
    ...e,
    filasDeLaBandeja: { buscarPorAutorizacion: async () => filaDeLaSat },
  });
});

const factura = (cambios: Partial<FacturaDeUnaVenta> = {}): FacturaDeUnaVenta => ({
  tipoDte: 'FACT',
  serie: 'abc',
  numero: '15',
  autorizacionFel: 'a1b2c3d4-1111-4222-8333-444455556666',
  fechaEmision: '2026-03-15',
  clienteId: CLIENTE,
  localidadId: null,
  lineas: [{ conceptoDeIngresoId: CONCEPTO, descripcion: 'Maíz', totalCentavos: 1_120_000 }],
  ...cambios,
});
const registrada = () => registrar.ejecutar(e.operador, factura());
const anular = (documentoId: string, causa: 'error_de_captura' | 'fel_anulada_en_la_sat' = 'error_de_captura') =>
  anularDesdeLaVenta.ejecutar(e.operador, { documentoId, causa, motivo: 'Venta anulada', fechaDeAnulacion: null });
const ficha = async (documentoId: string) => e.obtener.ejecutar(e.operador, documentoId);

describe('registrar la factura de una venta', () => {
  it('la anota en el libro, la manda a la cartera y responde cómo quedó', async () => {
    const respuesta = await registrada();

    expect(respuesta).toMatchObject({
      serie: 'ABC',
      numero: '15',
      totalCentavos: 1_120_000,
      ivaCentavos: 120_000,
      retencionesCentavos: 0,
    });
    expect(await ficha(respuesta.documentoId)).toMatchObject({
      destino: 'cuentas-por-cobrar',
      puedeAnular: false,
      puedeEliminar: false,
    });
    expect(e.destinos.recibidos).toHaveLength(1);
  });

  it('un IVA de cero en el XML no se cambia por el calculado: la factura gravada no cuadra y no se anota', async () => {
    await expect(registrar.ejecutar(e.operador, factura({ ivaDelDteCentavos: 0 }))).rejects.toThrow();
    expect(e.destinos.recibidos).toHaveLength(0);
  });

  it('rechaza una nota y una fecha futura sin anotar nada', async () => {
    const nota = factura({ tipoDte: 'NCRE' as FacturaDeUnaVenta['tipoDte'] });

    await expect(registrar.ejecutar(e.operador, nota)).rejects.toThrow(TipoDeFacturaNoAdmitidoEnUnaVenta);
    await expect(registrar.ejecutar(e.operador, factura({ fechaEmision: '2026-04-21' }))).rejects.toThrow(
      FechaDeFacturaFutura,
    );
    expect(e.destinos.recibidos).toHaveLength(0);
  });
});

describe('registrar la factura certificada de una venta', () => {
  it('sin ficha no va a la cartera, anota el receptor y el IVA del DTE, y lleva el dinero en el evento', async () => {
    const cobradoEnLaVenta = [{ montoCentavos: 1_120_000, destinoDelDinero: 'caja' as const }];

    const respuesta = await registrar.ejecutar(
      e.operador,
      factura({
        clienteId: null,
        receptor: { tipoDeIdentificacion: 'cf', nit: 'CF', nombre: 'Doña Marta' },
        ivaDelDteCentavos: 120_001,
        cobradoEnLaVenta,
      }),
    );

    expect(respuesta).toMatchObject({ ivaCentavos: 120_001, retencionesCentavos: 0 });
    expect(await ficha(respuesta.documentoId)).toMatchObject({ destino: null, nombreReceptor: 'Doña Marta' });
    expect(e.destinos.recibidos).toHaveLength(0);
    expect((e.publicadorEventos as PublicadorEventosEnMemoria).publicados.at(-1)?.datos).toMatchObject({
      cobradoEnLaVenta,
    });
  });

  it('en un mes declarado solo se registra, en ese mes, con el motivo de quien lo pide', async () => {
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;

    await expect(registrada()).rejects.toThrow(PeriodoDeclarado);
    const respuesta = await registrar.ejecutar(e.operador, factura({ motivoDelMesDeclarado: 'Llegó tarde' }));

    expect(respuesta.avisos.join(' ')).toMatch(/rectifique/);
    expect(e.auditoria.entradas.map((entrada) => entrada.motivo)).toContain('mes_declarado: Llegó tarde');
  });
});

describe('dar de baja la factura de una venta', () => {
  it('desde el libro no se anula ni se elimina', async () => {
    const { documentoId } = await registrada();
    const peticion = { documentoId, causa: 'error_de_captura', motivo: 'Desde el libro' };

    await expect(e.anular.ejecutar(e.operador, peticion)).rejects.toThrow(FacturaSoloDeLaVenta);
    await expect(e.eliminar.ejecutar(e.operador, documentoId)).rejects.toThrow(FacturaSoloDeLaVenta);
    expect(await ficha(documentoId)).toMatchObject({ estado: 'vigente' });
  });

  it('la venta la anula y avisa a la cartera', async () => {
    const { documentoId } = await registrada();

    const { fechaDeAnulacion } = await anular(documentoId);

    expect(fechaDeAnulacion).toBe('2026-04-20');
    expect(await ficha(documentoId)).toMatchObject({ estado: 'anulado' });
  });

  it('respeta las reglas del libro: notas vigentes y mes declarado', async () => {
    const { documentoId } = await registrada();
    await e.registrar.ejecutar(
      e.operador,
      solicitudDeVenta({ tipo: 'nota_de_credito', documentoAfectadoId: documentoId }),
    );
    await expect(anular(documentoId)).rejects.toThrow(DocumentoConNotasVigentes);

    const otra = await registrar.ejecutar(e.operador, factura({ numero: '16', autorizacionFel: crypto.randomUUID() }));
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;
    await expect(anular(otra.documentoId)).rejects.toThrow(PeriodoDeclarado);
  });

  it('la venta no anula un documento que se registró en el libro', async () => {
    const { documento } = await e.registrar.ejecutar(e.operador, solicitudDeVenta());

    await expect(anular(documento.id)).rejects.toThrow(FacturaQueNoEsDeUnaVenta);
  });
});

describe('una factura que la SAT tiene anulada', () => {
  it('no se registra en una venta', async () => {
    filaDeLaSat = { instantanea: () => ({ estadoSat: 'anulado' }) } as unknown as DteEmitido;

    await expect(registrar.ejecutar(e.operador, factura())).rejects.toMatchObject({
      codigo: 'factura_anulada_en_la_sat',
    });
  });
});
