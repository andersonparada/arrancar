import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  CriasDelPartoNoVisibles,
  LactanciaNoAbierta,
  PartoConCriasConHistoria,
} from '../../../dominio/errores-de-reproduccion.js';
import { diagnostico, escenario, operador, parto, servicio } from '../../../pruebas/escenario-de-reproduccion.js';

let e: Awaited<ReturnType<typeof escenario>>;

beforeEach(async () => {
  e = await escenario();
});

describe('anular un parto', () => {
  it('elimina a las crías y la lactancia, y deja el parto anulado con su rastro', async () => {
    const { parto: registrado, crias } = await e.parto.ejecutar(operador, parto(e.vaca));

    const anulado = await e.anular.ejecutar(operador, {
      partoId: registrado.id,
      solicitud: { motivo: 'Se capturó en la vaca equivocada' },
    });

    expect(anulado.estado).toBe('anulado');
    expect(await e.dependencias.hato.repositorio.buscar(Identificador.desde(crias[0]!.id))).toBeNull();
    expect(await e.lactancias.vigenteDe(e.vaca)).toBeNull();
    const acciones = e.auditoria.acciones();
    expect(acciones).toContain('ganaderia.reproduccion:anular');
    expect(acciones).toContain('ganaderia.animales:eliminar');
  });

  it('no se anula si una cría ya tiene historia', async () => {
    const { parto: registrado } = await e.parto.ejecutar(operador, parto(e.vaca));
    e.historiales.conHistoria = true;

    await expect(
      e.anular.ejecutar(operador, { partoId: registrado.id, solicitud: { motivo: 'Por equivocación' } }),
    ).rejects.toThrow(PartoConCriasConHistoria);
  });

  it('no se anula si alguna cría no se ve (está en otra finca)', async () => {
    const { parto: registrado } = await e.parto.ejecutar(operador, parto(e.vaca));
    e.partos.criasPorParto.set(registrado.id, []);

    await expect(
      e.anular.ejecutar(operador, { partoId: registrado.id, solicitud: { motivo: 'Por equivocación' } }),
    ).rejects.toThrow(CriasDelPartoNoVisibles);
  });

  it('el motivo es obligatorio', async () => {
    const { parto: registrado } = await e.parto.ejecutar(operador, parto(e.vaca));

    await expect(
      e.anular.ejecutar(operador, { partoId: registrado.id, solicitud: { motivo: 'no' } }),
    ).rejects.toThrow();
  });
});

describe('secar y destetar', () => {
  it('el secado cierra la lactancia', async () => {
    await e.parto.ejecutar(operador, parto(e.vaca));

    const lactancia = await e.secar.ejecutar(operador, e.vaca, { fecha: '2026-09-25' });

    expect(lactancia).toMatchObject({ hasta: '2026-09-25', motivoDeCierre: 'secado' });
  });

  it('secar sin lactancia abierta es un error', async () => {
    await expect(e.secar.ejecutar(operador, e.vaca, { fecha: '2026-09-25' })).rejects.toThrow(LactanciaNoAbierta);
  });

  it('el destete reclasifica a la cría y deja su peso', async () => {
    const { crias } = await e.parto.ejecutar(operador, parto(e.vaca));

    const ficha = await e.destetar.ejecutar(operador, crias[0]!.id, {
      fecha: '2026-09-28',
      pesoKg: '180.00',
      metodoDelPeso: 'bascula',
    });

    expect(ficha.categoria).toBe('destete_hembra');
  });
});

describe('eliminar servicios y diagnósticos', () => {
  it('eliminar un servicio deja rastro en la auditoría', async () => {
    const { servicio: guardado } = await e.servicio.ejecutar(operador, servicio(e.vaca));

    await e.eliminarServicio.ejecutar(operador, guardado.id);

    expect(e.servicios.cantidad).toBe(0);
    expect(e.auditoria.entradas).toContainEqual(
      expect.objectContaining({ recurso: 'ganaderia.reproduccion', accion: 'eliminar', registroId: guardado.id }),
    );
  });

  it('eliminar un diagnóstico deja rastro en la auditoría', async () => {
    const { diagnostico: guardado } = await e.diagnostico.ejecutar(operador, diagnostico(e.vaca));

    await e.eliminarDiagnostico.ejecutar(operador, guardado.id);

    expect(e.auditoria.entradas).toContainEqual(
      expect.objectContaining({ recurso: 'ganaderia.reproduccion', accion: 'eliminar', registroId: guardado.id }),
    );
  });
});
