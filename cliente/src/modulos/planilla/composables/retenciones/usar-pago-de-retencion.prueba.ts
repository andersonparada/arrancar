import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiRetenciones, type PagoDeRetencion, type RetencionesPorEntregar } from '../../servicios/retenciones.api';
import type { Retencion } from '../../servicios/retenciones.tipos';
import { agrupar } from './grupos-de-retencion';
import { usarFichaDePagoDeRetencion } from './usar-ficha-de-pago-de-retencion';
import { usarPagoDeRetencion } from './usar-pago-de-retencion';

const linea = (monto: string) =>
  ({
    lineaId: 'l1',
    descuentoId: 'd1',
    clase: 'embargo_comun',
    referencia: 'EMB-1',
    beneficiario: { id: 'b', nombre: 'Luis' },
    trabajador: { id: 't', nombre: 'Ana' },
    ...{ retenido: monto, pagado: '0.00', enDisputa: '0.00', frenado: '0.00', porPagar: monto },
    sinDisputa: { monto, puedePagar: true, porQueNo: [], conExcepcion: false },
    liberada: { monto: '0.00', puedePagar: false, porQueNo: [], conExcepcion: false },
    avisos: [],
    frenos: [],
  }) as unknown as Retencion;

/** La API responde en cada consulta con lo siguiente de la fila. */
function conLoRetenido(...montos: string[]) {
  const espia = vi.spyOn(apiRetenciones, 'porEntregar');
  for (const monto of montos)
    espia.mockResolvedValueOnce({
      lineas: [linea(monto)],
      reasignaciones: [] as never[],
    } as unknown as RetencionesPorEntregar);
  vi.spyOn(apiRetenciones, 'destino').mockResolvedValue({
    entrega: 'al_beneficiario',
    receptor: 'Luis',
    cuentaDeEntrega: null,
  });
  return espia;
}

async function abrirVentana() {
  const pantalla = usarPagoDeRetencion(async () => {});
  await pantalla.abrir(agrupar([linea('700.00')])[0]!);
  Object.assign(pantalla.edicion.value, { medioReal: 'efectivo', pagador: 'Marta' });
  return pantalla;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe('el monto que se confirma es el que se paga', () => {
  it('al abrir vuelve a traer lo retenido, aunque la lista tenga cifras viejas', async () => {
    conLoRetenido('300.00');

    const pantalla = await abrirVentana();

    expect(pantalla.edicion.value.lineas[0]?.sinDisputa.monto).toBe('300.00');
  });

  it('después de un fallo trae las cifras de hoy y conserva lo escrito', async () => {
    conLoRetenido('700.00', '300.00');
    vi.spyOn(apiRetenciones, 'pagar').mockRejectedValue(new Error('Cambió lo frenado.'));
    const pantalla = await abrirVentana();

    await pantalla.guardar();

    expect(pantalla.edicion.value).toMatchObject({ abierta: true, pagador: 'Marta' });
    expect(pantalla.edicion.value.lineas[0]?.sinDisputa.monto).toBe('300.00');
  });

  it('dice lo registrado y advierte si difiere de lo confirmado', async () => {
    conLoRetenido('700.00');
    vi.spyOn(apiRetenciones, 'pagar').mockResolvedValue({ monto: '300.00', avisos: [] } as unknown as PagoDeRetencion);
    const exito = vi.spyOn(usarAvisos(), 'exito');
    const pantalla = await abrirVentana();

    await pantalla.guardar();

    expect(exito).toHaveBeenCalledWith(expect.stringContaining('300.00'));
    expect(pantalla.resultado.value?.avisos.map(({ codigo }) => codigo)).toEqual(['monto_distinto']);
  });
});

describe('anular un pago', () => {
  it('muestra el aviso que solo viene en la respuesta de anular', async () => {
    const vigente = { id: 'p', estado: 'vigente', incompleto: false, avisos: [] } as unknown as PagoDeRetencion;
    vi.spyOn(apiRetenciones, 'pago').mockResolvedValue({ ...vigente, estado: 'anulado' });
    vi.spyOn(apiRetenciones, 'anular').mockResolvedValue({
      ...vigente,
      estado: 'anulado',
      avisos: [{ codigo: 'aviso_al_anular', detalle: 'Deshaga también la partida.' }],
    });
    const ficha = usarFichaDePagoDeRetencion('p');
    ficha.anulacion.abrir();
    ficha.anulacion.edicion.value.motivo = 'Se entregó a quien no era';

    await ficha.anulacion.guardar();

    expect(ficha.avisos.value.map(({ codigo }) => codigo)).toEqual(['aviso_al_anular']);
  });
});
