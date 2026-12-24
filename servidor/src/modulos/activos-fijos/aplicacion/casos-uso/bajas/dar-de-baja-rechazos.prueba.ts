import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { BajaInvalida } from '../../../dominio/errores-de-baja.js';
import { FechaDeBajaAnteriorAlUso } from '../../../dominio/errores-de-baja.js';
import { ActivoDadoDeBaja, ActivoNoEnUso } from '../../../dominio/errores-de-activo.js';
import { MesCerrado } from '../../../dominio/errores-de-depreciacion.js';
import { FechaAnteriorAlUltimoTraslado } from '../../../dominio/errores-de-traslado.js';
import { Traslado } from '../../../dominio/traslado.js';
import {
  armarBajas,
  solicitudDeBaja,
  solicitudDeVenta,
  type EscenarioDeBajas,
} from '../../../pruebas/escenario-de-bajas.soporte.js';

let e: EscenarioDeBajas;

beforeEach(() => {
  e = armarBajas();
});

describe('DarDeBaja: lo que rechaza', () => {
  it('una venta no se registra como baja', async () => {
    const camioneta = await e.activoEnUso();

    await expect(e.darDeBaja(solicitudDeVenta(camioneta))).rejects.toBeInstanceOf(BajaInvalida);
  });

  it('un activo que no existe', async () => {
    const camioneta = await e.activoEnUso();
    const solicitud = solicitudDeBaja(camioneta, { activoId: '99999999-9999-4999-8999-999999999999' });

    await expect(e.darDeBaja(solicitud)).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('un activo en construcción o ya dado de baja', async () => {
    const clase = await e.claseDe('maquinaria_y_vehiculos', '20.00');
    const obra = await e.activoConCosto(clase, '1000.00');
    const camioneta = await e.activoEnUso();
    await e.darDeBaja(solicitudDeBaja(camioneta));

    await expect(e.darDeBaja(solicitudDeBaja(obra))).rejects.toBeInstanceOf(ActivoNoEnUso);
    await expect(e.darDeBaja(solicitudDeBaja(camioneta))).rejects.toBeInstanceOf(ActivoDadoDeBaja);
  });

  it('fecha futura, anterior al uso o de un mes cerrado', async () => {
    const camioneta = await e.activoEnUso();

    await expect(e.darDeBaja(solicitudDeBaja(camioneta, { fecha: '2027-07-01' }))).rejects.toBeInstanceOf(BajaInvalida);
    await expect(e.darDeBaja(solicitudDeBaja(camioneta, { fecha: '2027-03-01' }))).rejects.toBeInstanceOf(
      FechaDeBajaAnteriorAlUso,
    );
    e.cierres.ultimoMes = '2027-06-01';
    await expect(e.darDeBaja(solicitudDeBaja(camioneta))).rejects.toBeInstanceOf(MesCerrado);
  });

  it('una fecha anterior al último traslado', async () => {
    const camioneta = await e.activoEnUso();
    const boleta = { grupoId: crypto.randomUUID(), numero: 1, anioDeNumero: 2027 };
    const traslado = Traslado.registrar(
      { empresaId: camioneta.instantanea().empresaId, activoId: camioneta.id.valor, ...boleta },
      {
        fecha: '2027-06-12',
        localidadId: null,
        departamentoId: null,
        responsable: null,
        aBodega: false,
        recibidoPor: 'Ana',
        motivo: 'Entrega',
      },
      '2027-06-15',
    );
    await e.traslados.agregarVarios([traslado]);

    await expect(e.darDeBaja(solicitudDeBaja(camioneta))).rejects.toBeInstanceOf(FechaAnteriorAlUltimoTraslado);
  });

  it('los datos sin descripción o sin quien autoriza', async () => {
    const sillas = await e.activoEnUso({ datos: { cantidad: 30 } });

    await expect(e.darDeBaja(solicitudDeBaja(sillas, { cantidad: 31 }))).rejects.toBeInstanceOf(BajaInvalida);
    await expect(e.darDeBaja(solicitudDeBaja(sillas, { descripcion: '  ' }))).rejects.toBeInstanceOf(BajaInvalida);
    await expect(e.darDeBaja(solicitudDeBaja(sillas, { autorizadaPor: '' }))).rejects.toBeInstanceOf(BajaInvalida);
  });

  it('la baja de una parte de un grupo lo divide con la causa baja y da de baja solo el activo nuevo', async () => {
    const sillas = await e.activoEnUso({ datos: { cantidad: 30 } });

    const baja = await e.darDeBaja(solicitudDeBaja(sillas, { cantidad: 3 }));

    const [pedido] = e.separador.pedidos;
    expect(pedido).toMatchObject({ cantidad: 3, causa: 'baja', fecha: baja.fecha });
    // Sin reinicio anual el acta no lleva año: nunca «0-0001» (3O5).
    expect(pedido!.motivo).toContain(`acta ${anioConNumero(baja.anioDeNumero, String(baja.numero).padStart(4, '0'))}`);
    expect(baja.activo.id).not.toBe(sillas.id.valor);
    expect(sillas.instantanea()).toMatchObject({ cantidad: 27, estado: 'en_uso' });
    expect(e.activos.registros.get(baja.activo.id)!.instantanea()).toMatchObject({
      cantidad: 3,
      estado: 'dado_de_baja',
    });
    expect(e.publicador.publicados.map((evento) => evento.nombre)).toEqual(
      expect.arrayContaining(['activos-fijos.activo_dividido', 'activos-fijos.activo_dado_de_baja']),
    );
  });

  it('con la cantidad entera no divide', async () => {
    const sillas = await e.activoEnUso({ datos: { cantidad: 30 } });

    const baja = await e.darDeBaja(solicitudDeBaja(sillas, { cantidad: 30 }));

    expect(e.separador.pedidos).toHaveLength(0);
    expect(baja.activo.id).toBe(sillas.id.valor);
  });
});
