import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba, RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { AjustesEnMemoria, SaldosDeCobrosEnMemoria } from '../../../pruebas/dobles-de-saldos.js';
import { EscenarioDeCobros, HOY_DE_PRUEBA } from '../../../pruebas/escenario-de-cobros.js';
import type { RetencionPorDevolver } from '../../puertos/puertos-de-anulacion.js';
import { QuitarRetencionDeCobro } from './quitar-retencion-de-cobro.js';

const operador = operadorDePrueba();
let escenario: EscenarioDeCobros;
let saldos: SaldosDeCobrosEnMemoria;
let ajustes: AjustesEnMemoria;
let vigentes: RetencionPorDevolver[];

beforeEach(() => {
  escenario = new EscenarioDeCobros();
  saldos = new SaldosDeCobrosEnMemoria();
  ajustes = new AjustesEnMemoria();
  vigentes = [];
});

const caso = () =>
  new QuitarRetencionDeCobro({
    guardia: guardiaDePrueba(),
    saldos,
    anulaciones: { retencionesVigentes: async () => vigentes },
    aplicadas: {
      cobroDe: async (id) => (vigentes.some((linea) => linea.id === id) ? [...saldos.cobros.keys()][0]! : null),
      desactivar: async (id) => {
        vigentes = vigentes.filter((linea) => linea.id !== id);
      },
    },
    retenciones: escenario.retenciones,
    lecturas: escenario.cobros,
    documentos: escenario.documentos,
    movimientos: {
      tieneMovimientosVigentes: async () => false,
      soltarAplicacionesDelAbono: async () => 0,
      movimientosDelCargo: async () => [],
      compensacionDelCargo: async () => null,
    },
    libro: escenario.libro,
    ajustes,
    publicadorEventos: escenario.publicador,
    auditoria: escenario.auditoria,
    reloj: new RelojFijo(HOY_DE_PRUEBA),
    cargaInicial: escenario.cargaInicial,
  });

/** Un recibo registrado con su retención, y ese mismo recibo visto por los saldos. */
async function reciboConRetencion(cambios: Parameters<SaldosDeCobrosEnMemoria['sembrar']>[0] = {}) {
  const factura = escenario.factura();
  escenario.retenciones.disponibles = [escenario.retencion(factura.documentoId)];
  const { retencionId } = escenario.retenciones.disponibles[0]!;
  const cobro = await escenario.caso().ejecutar(
    operador,
    escenario.pedido({
      forma: 'solo_retenciones',
      medio: undefined,
      monto: undefined,
      cuentaBancariaId: undefined,
      aplicaciones: [],
      retenciones: [{ retencionId }],
    }),
  );
  saldos.sembrar({ id: cobro.id, clienteId: cobro.clienteId, ...cambios });
  const [linea] = escenario.cobros.retenciones;
  vigentes = [
    { id: linea!.id, cargoId: factura.id, retencionRecibidaId: retencionId, montoCentavos: 1200, fecha: '2026-01-15' },
  ];
  escenario.libro.ordenes = [];
  escenario.retenciones.descontadas = [];
  return { factura, cobro, retencionAplicadaId: linea!.id, retencionId };
}

describe('quitar una retención ya aplicada', () => {
  it('la deja pendiente en el libro, suelta el cargo, anula la diferencia, audita y publica', async () => {
    const { factura, cobro, retencionAplicadaId, retencionId } = await reciboConRetencion({ estado: 'rechazado' });
    const comun = { clienteId: cobro.clienteId, cobroId: cobro.id, fecha: HOY_DE_PRUEBA, motivo: 'm' };
    await ajustes.agregar({ ...comun, id: 'aj', documentoId: factura.id, montoCentavos: 50 });

    await caso().ejecutar(operador, { retencionAplicadaId, motivo: ' No retuvo ' });

    expect(vigentes).toEqual([]);
    expect(escenario.retenciones.descontadas).toEqual([{ retencionId, cobroId: null, fecha: null }]);
    expect(escenario.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: false }]);
    expect(ajustes.lista[0]?.estado).toBe('anulado');
    expect(escenario.auditoria.entradas).toContainEqual(
      expect.objectContaining({ recurso: 'cuentas-por-cobrar.retenciones-aplicadas', accion: 'quitar' }),
    );
    expect(escenario.publicador.publicados.at(-2)).toMatchObject({
      nombre: 'cuentas-por-cobrar.retencion_desaplicada',
      datos: { fecha: HOY_DE_PRUEBA, montoCentavos: 1200 },
    });
  });

  it('no quita la última de un recibo sin dinero ni la de un recibo anulado', async () => {
    const sinDinero = await reciboConRetencion({ forma: 'solo_retenciones' });
    await expect(
      caso().ejecutar(operador, { retencionAplicadaId: sinDinero.retencionAplicadaId, motivo: 'x' }),
    ).rejects.toMatchObject({ codigo: 'ultima_retencion_de_su_recibo' });

    saldos.cobros.clear();
    const anulado = await reciboConRetencion({ estado: 'anulado' });
    await expect(
      caso().ejecutar(operador, { retencionAplicadaId: anulado.retencionAplicadaId, motivo: 'x' }),
    ).rejects.toMatchObject({ codigo: 'cobro_no_vigente' });
    await expect(caso().ejecutar(operador, { retencionAplicadaId: 'otra', motivo: 'x' })).rejects.toThrow('retención');
  });
});
