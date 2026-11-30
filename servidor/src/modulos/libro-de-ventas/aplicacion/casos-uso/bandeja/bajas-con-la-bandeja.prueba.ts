import { beforeEach, describe, expect, it } from 'vitest';

import { CLIENTE, CONCEPTO } from '../../../pruebas/escenario-de-ventas.soporte.js';
import {
  armarEscenarioDeRegistro,
  type EscenarioDeRegistro,
} from '../../../pruebas/escenario-de-registro-de-bandeja.soporte.js';

let e: EscenarioDeRegistro['e'];
let agregar: EscenarioDeRegistro['agregar'];
let registrarFilas: EscenarioDeRegistro['registrarFilas'];

beforeEach(() => {
  ({ e, agregar, registrarFilas } = armarEscenarioDeRegistro());
});

describe('las bajas devuelven la fila a la bandeja', () => {
  const registrada = async () => {
    const fila = await agregar();
    const { resultados } = await registrarFilas([fila.id.valor]);
    return { fila, documentoId: (resultados[0] as { documentoId: string }).documentoId };
  };

  it('eliminar el documento deja la fila pendiente otra vez', async () => {
    const { fila, documentoId } = await registrada();

    await e.eliminar.ejecutar(e.operador, documentoId);

    expect(fila.instantanea()).toMatchObject({ estado: 'pendiente', documentoId: null });
  });

  it('eliminar una factura suelta la factura afectada de los borradores de nota que la apuntan', async () => {
    const { documentoId } = await registrada();
    const nota = await agregar({ tipoDte: 'NCRE' });
    nota.completar({ documentoAfectadoId: documentoId });

    await e.eliminar.ejecutar(e.operador, documentoId);

    expect(nota.instantanea().documentoAfectadoId).toBeNull();
  });

  it('anular por error de captura o por no ser de la empresa deja la fila pendiente; anulado en la SAT, registrada', async () => {
    const primera = await registrada();
    await e.anular.ejecutar(e.operador, { documentoId: primera.documentoId, causa: 'error_de_captura', motivo: 'Mal' });
    expect(primera.fila.estado).toBe('pendiente');

    const segunda = await registrada();
    await e.anular.ejecutar(e.operador, {
      documentoId: segunda.documentoId,
      causa: 'no_corresponde_a_la_empresa',
      motivo: 'Ajena',
    });
    expect(segunda.fila.estado).toBe('pendiente');

    const tercera = await registrada();
    await e.anular.ejecutar(e.operador, {
      documentoId: tercera.documentoId,
      causa: 'fel_anulada_en_la_sat',
      motivo: 'Anulada',
      fechaDeAnulacion: '2026-04-01',
    });
    expect(tercera.fila.instantanea()).toMatchObject({ estado: 'registrado', documentoId: tercera.documentoId });
  });

  it('registrar a mano un documento con la misma autorización deja registrada la fila', async () => {
    const fila = await agregar();
    const solicitud = {
      tipo: null,
      tipoDte: 'FACT' as const,
      clienteId: CLIENTE,
      tipoDeIdentificacion: null,
      nitReceptor: null,
      nombreReceptor: null,
      serie: 'A',
      numero: '1',
      autorizacionFel: fila.instantanea().autorizacionFel,
      localidadId: null,
      fechaEmision: '2026-03-10',
      documentoAfectadoId: null,
      facturaAnterior: null,
      destino: undefined,
      ivaDelDte: null,
      observaciones: null,
      lineas: [
        {
          conceptoDeIngresoId: CONCEPTO,
          tipo: null,
          claseFiscal: null,
          descripcion: null,
          total: '112.00',
          otrosImpuestos: null,
        },
      ],
    };

    const { documento } = await e.registrar.ejecutar(e.operador, solicitud);

    expect(documento.origen).toBe('manual');
    expect(fila.instantanea()).toMatchObject({ estado: 'registrado', documentoId: documento.id });
  });
});
