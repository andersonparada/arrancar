import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ConceptosEnMemoria } from '../../../pruebas/dobles-de-conceptos.js';
import type { SolicitudDeConcepto } from '../../dto/concepto.dto.js';
import { ActualizarConcepto } from './actualizar-concepto.js';
import { CrearConcepto } from './crear-concepto.js';

const operador = operadorDePrueba();
const QUIEN_APRUEBA = { puedeAprobar: true };

const solicitud = (cambios: Partial<SolicitudDeConcepto> = {}): SolicitudDeConcepto => ({
  nombre: 'Pago de préstamo',
  aplicaA: 'debito',
  actividadDeFlujo: 'financiamiento',
  grupoDeFlujo: null,
  esCargoBancario: false,
  pideDatosDeIntereses: false,
  admiteFactura: false,
  noAsignableAProduccion: false,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let crear: CrearConcepto;
let actualizar: ActualizarConcepto;

beforeEach(() => {
  const registros = new ConceptosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  crear = new CrearConcepto(dependencias);
  actualizar = new ActualizarConcepto(dependencias);
});

describe('si un concepto pide aprobación', () => {
  it('un concepto nuevo la pide, a menos que quien aprueba diga lo contrario', async () => {
    const creado = await crear.ejecutar(operador, solicitud());

    expect(creado.pideAprobacion).toBe(true);
  });

  it('quien no puede aprobar solicitudes no registra un concepto que no la pide', async () => {
    await expect(crear.ejecutar(operador, solicitud({ pideAprobacion: false }))).rejects.toBeInstanceOf(AccesoDenegado);
  });

  it('quien aprueba registra un concepto que no la pide (un débito automático del banco)', async () => {
    const creado = await crear.ejecutar(operador, solicitud({ pideAprobacion: false }), QUIEN_APRUEBA);

    expect(creado.pideAprobacion).toBe(false);
  });

  it('soporte no decide que un concepto no pida aprobación, ni con el permiso (SOP-1)', async () => {
    const soporte = { ...operador, esSuperacceso: true };

    const creacion = crear.ejecutar(soporte, solicitud({ pideAprobacion: false }), QUIEN_APRUEBA);

    await expect(creacion).rejects.toMatchObject({ codigo: 'superacceso_no_opera' });
  });

  it('editar sin tocarla la conserva, aunque el editor no pueda aprobar', async () => {
    const creado = await crear.ejecutar(operador, solicitud({ pideAprobacion: false }), QUIEN_APRUEBA);

    const editado = await actualizar.ejecutar(operador, {
      conceptoId: creado.id,
      solicitud: solicitud({ nombre: 'Pago de seguro' }),
    });

    expect(editado).toMatchObject({ nombre: 'Pago de seguro', pideAprobacion: false });
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('cambiarla exige poder aprobar solicitudes', async () => {
    const creado = await crear.ejecutar(operador, solicitud());

    await expect(
      actualizar.ejecutar(operador, { conceptoId: creado.id, solicitud: solicitud({ pideAprobacion: false }) }),
    ).rejects.toBeInstanceOf(AccesoDenegado);
  });

  it('cambiarla queda en la auditoría como corrección, con cómo estaba', async () => {
    const creado = await crear.ejecutar(operador, solicitud());

    const editado = await actualizar.ejecutar(
      operador,
      { conceptoId: creado.id, solicitud: solicitud({ pideAprobacion: false }) },
      QUIEN_APRUEBA,
    );

    expect(editado.pideAprobacion).toBe(false);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.conceptos',
        accion: 'corregir',
        registroId: creado.id,
        anterior: expect.objectContaining({ pideAprobacion: true }),
      }),
    ]);
  });

  it('mandar el mismo valor que ya tiene no exige permiso ni deja rastro', async () => {
    const creado = await crear.ejecutar(operador, solicitud());

    await actualizar.ejecutar(operador, { conceptoId: creado.id, solicitud: solicitud({ pideAprobacion: true }) });

    expect(auditoria.entradas).toHaveLength(0);
  });
});
