import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  ActivoSinObraEnConstruccion,
  CostoDeActivoNegativo,
  CostoInvalido,
  CostoNoAnulable,
  SalidaDeObraNoAnulable,
} from '../../../dominio/errores-de-costo.js';
import {
  activoNuevo,
  armarCostos,
  asignacion,
  lineaDePrueba,
  operador,
  type EscenarioDeCostos,
} from '../../../pruebas/escenario-de-costos.soporte.js';
import { UmbralFijo } from '../../../pruebas/dobles-de-costos.js';
import { AnularCostoDeInventario } from './anular-costo-de-inventario.js';
import { ObtenerActivoParaInventarios } from './obtener-activo-para-inventarios.js';
import { ObtenerUmbralDeCapitalizacion } from './obtener-umbral-de-capitalizacion.js';
import { RecibirCostoDeInventario } from './recibir-costo-de-inventario.js';

let e: EscenarioDeCostos;
let activoId: string;
let recibir: RecibirCostoDeInventario;
let anular: AnularCostoDeInventario;

const DOCUMENTO = 'a3f6a1d0-0000-4000-8000-000000000001';

const pedido = (cambios = {}) => ({
  activoId,
  documentoDeInventarioId: DOCUMENTO,
  fecha: '2026-11-10',
  montoCentavos: 45_000,
  ...cambios,
});

beforeEach(async () => {
  e = await armarCostos();
  const linea = lineaDePrueba();
  e.lineas.sembrar(linea);
  const creado = await e.capitalizar.ejecutar(operador, {
    asignaciones: [asignacion(linea.lineaId, 100_000, { activoNuevo: activoNuevo(e.claseId) })],
  });
  activoId = creado.activos[0]!.id;
  recibir = new RecibirCostoDeInventario(e.dependencias);
  anular = new AnularCostoDeInventario(e.dependencias);
  e.publicador.publicados.length = 0;
});

describe('RecibirCostoDeInventario', () => {
  it('suma el costo al activo en construcción con su origen y la referencia, y publica la capitalización', async () => {
    const { costoId } = await recibir.ejecutar(operador, pedido());

    const costo = await e.costos.obtener(costoId);
    expect(costo).toMatchObject({
      origen: 'inventario',
      claseDeCosto: 'construccion',
      monto: '450.00',
      fecha: '2026-11-10',
    });
    expect(costo.aplicaAlLibroFiscal).toBe(true);
    expect((await e.costos.vigentesDeSalidaDeInventario(DOCUMENTO, activoId)).length).toBe(1);
    expect(e.publicador.nombres()).toEqual(['activos-fijos.activo_capitalizado']);
  });

  it('rechaza un activo que no existe, un monto en cero y el que ya no está en construcción', async () => {
    await expect(recibir.ejecutar(operador, pedido({ activoId: 'no-existe' }))).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
    await expect(recibir.ejecutar(operador, pedido({ montoCentavos: 0 }))).rejects.toBeInstanceOf(CostoInvalido);
    ponerEnUso();
    await expect(recibir.ejecutar(operador, pedido())).rejects.toBeInstanceOf(ActivoSinObraEnConstruccion);
  });

  it('una devolución de obra manda un costo negativo que resta del activo (U-7)', async () => {
    await recibir.ejecutar(operador, pedido());

    const { costoId } = await recibir.ejecutar(
      operador,
      pedido({ documentoDeInventarioId: 'a3f6a1d0-0000-4000-8000-000000000002', montoCentavos: -15_000 }),
    );

    expect(await e.costos.obtener(costoId)).toMatchObject({ origen: 'inventario', monto: '-150.00' });
    expect((await e.costos.totalesVigentes([activoId])).get(activoId)).toBe(130_000);
  });

  it('una devolución que dejaría el costo del activo negativo se rechaza', async () => {
    await expect(recibir.ejecutar(operador, pedido({ montoCentavos: -100_001 }))).rejects.toBeInstanceOf(
      CostoDeActivoNegativo,
    );
  });

  it('el costo que viene de Inventarios no se anula con el anular costo de Activos fijos', async () => {
    const { costoId } = await recibir.ejecutar(operador, pedido());

    await expect(e.anular.ejecutar(operador, { costoId, motivo: 'A mano' })).rejects.toBeInstanceOf(CostoNoAnulable);
  });
});

describe('AnularCostoDeInventario', () => {
  it('anula los costos de la salida, los deja en la auditoría y publica el costo anulado', async () => {
    const { costoId } = await recibir.ejecutar(operador, pedido());
    e.publicador.publicados.length = 0;

    await anular.ejecutar(operador, { documentoId: DOCUMENTO, activoId });

    expect(await e.costos.obtener(costoId)).toMatchObject({ estado: 'anulado' });
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'activos-fijos.costos', accion: 'anular', registroId: costoId }),
    ]);
    expect(e.publicador.nombres()).toEqual(['activos-fijos.costo_anulado']);
  });

  it('una salida sin costos vigentes en el activo no hace nada', async () => {
    await anular.ejecutar(operador, { documentoId: DOCUMENTO, activoId });
    await anular.ejecutar(operador, { documentoId: DOCUMENTO, activoId: 'no-existe' });

    expect(e.publicador.publicados).toEqual([]);
  });

  it('si el activo ya no está en construcción lanza su error y no anula nada', async () => {
    const { costoId } = await recibir.ejecutar(operador, pedido());
    ponerEnUso();

    await expect(anular.ejecutar(operador, { documentoId: DOCUMENTO, activoId })).rejects.toBeInstanceOf(
      SalidaDeObraNoAnulable,
    );
    expect(await e.costos.obtener(costoId)).toMatchObject({ estado: 'vigente' });
  });

  it('si el costo es anterior a una división vigente lanza su error y no anula nada', async () => {
    const { costoId } = await recibir.ejecutar(operador, pedido());
    e.costos.anterioresADivision.add(costoId);

    await expect(anular.ejecutar(operador, { documentoId: DOCUMENTO, activoId })).rejects.toBeInstanceOf(
      SalidaDeObraNoAnulable,
    );
    expect(await e.costos.obtener(costoId)).toMatchObject({ estado: 'vigente' });
  });
});

describe('órdenes de consulta', () => {
  it('el activo para Inventarios lleva código, descripción y estado; sin activo responde null', async () => {
    const consulta = new ObtenerActivoParaInventarios(e.dependencias);

    expect(await consulta.ejecutar(operador, { activoId })).toMatchObject({ activoId, estado: 'en_construccion' });
    expect(await consulta.ejecutar(operador, { activoId: 'a3f6a1d0-0000-4000-8000-0000000000ff' })).toBeNull();
  });

  it('el umbral va en centavos y es null si es 0', async () => {
    const umbral = new UmbralFijo(0);
    const consulta = new ObtenerUmbralDeCapitalizacion({ unidadDeTrabajo: e.dependencias.unidadDeTrabajo, umbral });

    expect(await consulta.ejecutar(operador)).toBeNull();
    umbral.centavos = 80_000;
    expect(await consulta.ejecutar(operador)).toEqual({ umbralCentavos: 80_000 });
  });
});

/** Pone el activo en uso por la vía del dominio. */
function ponerEnUso(): void {
  const activo = e.activos.registros.get(activoId)!;
  activo.ponerEnUso({
    fechaDeInicioDeUso: '2026-11-15',
    porcentajeFiscal: '20.00',
    vidaUtilContableMeses: 60,
    valorResidual: '0.00',
  });
}
