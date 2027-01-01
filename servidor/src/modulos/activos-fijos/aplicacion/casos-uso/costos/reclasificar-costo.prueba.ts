import { beforeEach, describe, expect, it } from 'vitest';
import {
  ActivoSinObraEnConstruccion,
  CostoDeActivoNegativo,
  CostoInvalido,
  CostoNoAnulable,
  CostoNoReclasificable,
} from '../../../dominio/errores-de-costo.js';
import {
  activoNuevo,
  armarCostos,
  asignacion,
  lineaDePrueba,
  operador,
  type EscenarioDeCostos,
} from '../../../pruebas/escenario-de-costos.soporte.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Costo, type CostoId } from '../../../dominio/costo.js';
import { RecibirCostoDeInventario } from './recibir-costo-de-inventario.js';
import { ReclasificarCosto } from './reclasificar-costo.js';

let e: EscenarioDeCostos;
let origenId: string;
let destinoId: string;
let reclasificar: ReclasificarCosto;

beforeEach(async () => {
  e = await armarCostos();
  const [uno, dos] = [lineaDePrueba(), lineaDePrueba()];
  e.lineas.sembrar(uno);
  e.lineas.sembrar(dos);
  const creado = await e.capitalizar.ejecutar(operador, {
    asignaciones: [
      asignacion(uno.lineaId, 100_000, { activoNuevo: activoNuevo(e.claseId) }),
      asignacion(dos.lineaId, 50_000, { activoNuevo: activoNuevo(e.claseId, { descripcion: 'Bodega' }) }),
    ],
  });
  [origenId, destinoId] = creado.activos.map((activo) => activo.id) as [string, string];
  reclasificar = new ReclasificarCosto(e.dependencias);
  e.publicador.publicados.length = 0;
});

const costoDelOrigen = async () => (await e.costos.vigentesDeActivo(origenId))[0]!.id.valor;
const pedido = async (cambios = {}) => ({
  costoId: await costoDelOrigen(),
  activoDestinoId: destinoId,
  motivo: 'Se cargó a la obra equivocada',
  ...cambios,
});

describe('ReclasificarCosto (U-7)', () => {
  it('anula el costo en el origen, lo registra igual en el destino, lo audita y publica los dos eventos', async () => {
    const original = await costoDelOrigen();

    const nuevo = await reclasificar.ejecutar(operador, await pedido());

    expect(nuevo).toMatchObject({
      activoId: destinoId,
      monto: '1000.00',
      origen: 'linea_de_compra',
      estado: 'vigente',
    });
    expect(await e.costos.obtener(original)).toMatchObject({ estado: 'anulado' });
    expect((await e.costos.totalesVigentes([origenId, destinoId])).get(destinoId)).toBe(150_000);
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'activos-fijos.costos', accion: 'anular', registroId: original }),
    ]);
    expect(e.publicador.nombres()).toEqual(['activos-fijos.costo_anulado', 'activos-fijos.activo_capitalizado']);
  });

  it('los dos eventos llevan la fecha del costo raíz', async () => {
    const { fecha } = (await e.costos.vigentesDeActivo(origenId))[0]!.instantanea();

    await reclasificar.ejecutar(operador, await pedido());

    const [baja, alta] = e.publicador.publicados;
    expect(baja!.datos).toMatchObject({ fechaDelCosto: fecha });
    expect(alta!.datos).toMatchObject({ costos: [{ fechaDelCosto: fecha }] });
  });

  it('rechaza el mismo activo, el destino que no está en construcción y el motivo vacío', async () => {
    await expect(reclasificar.ejecutar(operador, await pedido({ activoDestinoId: origenId }))).rejects.toBeInstanceOf(
      CostoNoReclasificable,
    );
    await expect(reclasificar.ejecutar(operador, await pedido({ motivo: ' ' }))).rejects.toBeInstanceOf(CostoInvalido);
    e.activos.registros.get(destinoId)!.ponerEnUso({
      fechaDeInicioDeUso: '2026-11-15',
      porcentajeFiscal: '20.00',
      vidaUtilContableMeses: 60,
      valorResidual: '0.00',
    });
    await expect(reclasificar.ejecutar(operador, await pedido())).rejects.toBeInstanceOf(ActivoSinObraEnConstruccion);
  });

  it('no pasa el costo de una salida de Inventarios: allá se devuelve la mercadería', async () => {
    const { costoId } = await new RecibirCostoDeInventario(e.dependencias).ejecutar(operador, {
      activoId: origenId,
      documentoDeInventarioId: 'a3f6a1d0-0000-4000-8000-000000000001',
      fecha: '2026-11-10',
      montoCentavos: 45_000,
    });

    await expect(reclasificar.ejecutar(operador, await pedido({ costoId }))).rejects.toBeInstanceOf(CostoNoAnulable);
  });

  it('no deja el costo del origen negativo', async () => {
    const { costoId } = await new RecibirCostoDeInventario(e.dependencias).ejecutar(operador, {
      activoId: origenId,
      documentoDeInventarioId: 'a3f6a1d0-0000-4000-8000-000000000001',
      fecha: '2026-11-10',
      montoCentavos: -100_000,
    });
    expect(costoId).toBeTruthy();

    await expect(reclasificar.ejecutar(operador, await pedido())).rejects.toBeInstanceOf(CostoDeActivoNegativo);
  });

  it('no deja el costo del destino negativo al pasarle un crédito mayor que su total', async () => {
    const [vigente] = await e.costos.vigentesDeActivo(origenId);
    const credito = Costo.reconstruir({
      ...vigente!.instantanea(),
      id: Identificador.nuevo() as CostoId,
      montoCentavos: -60_000,
    });
    await e.costos.agregarVarios([credito]);

    await expect(reclasificar.ejecutar(operador, await pedido({ costoId: credito.id.valor }))).rejects.toBeInstanceOf(
      CostoDeActivoNegativo,
    );
  });
});
