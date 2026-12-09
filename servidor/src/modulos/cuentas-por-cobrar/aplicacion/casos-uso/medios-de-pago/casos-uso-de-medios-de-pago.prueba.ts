import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { MedioDePagoInvalido, MedioDeSistemaProtegido } from '../../../dominio/medio-de-pago.js';
import { MediosDePagoEnMemoria } from '../../../pruebas/dobles-de-medios-de-pago.js';
import type { SolicitudDeMedioDePago } from '../../dto/medio-de-pago.dto.js';
import { ActualizarMedioDePago } from './actualizar-medio-de-pago.js';
import { CrearMedioDePago } from './crear-medio-de-pago.js';
import { EliminarMedioDePago } from './eliminar-medio-de-pago.js';
import { ListarMediosDePago } from './listar-medios-de-pago.js';
import { ObtenerMedioDePago } from './obtener-medio-de-pago.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeMedioDePago> = {}): SolicitudDeMedioDePago => ({
  nombre: 'Registro de prueba',
  esEfectivo: false,
  pideReferencia: false,
  activo: true,
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new MediosDePagoEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarMediosDePago(dependencias),
    obtener: new ObtenerMedioDePago(dependencias),
    crear: new CrearMedioDePago(dependencias),
    actualizar: new ActualizarMedioDePago(dependencias),
    eliminar: new EliminarMedioDePago(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('medios de pago', () => {
  it('registra un medio de pago y aparece en la lista', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(await casos.listar.ejecutar(operador)).toContainEqual(creado);
  });

  it('siembra los cuatro de sistema una sola vez, y solo efectivo cuenta en el arqueo', async () => {
    await casos.listar.ejecutar(operador);
    const lista = await casos.listar.ejecutar(operador);

    expect(lista.map((medio) => medio.claveDeSistema).sort()).toEqual([
      'cheque',
      'efectivo',
      'tarjeta',
      'transferencia',
    ]);
    expect(lista.filter((medio) => medio.esEfectivo).map((medio) => medio.claveDeSistema)).toEqual(['efectivo']);
  });

  it('un medio de sistema no se inactiva, no cambia si es efectivo y no se elimina', async () => {
    const efectivo = (await casos.listar.ejecutar(operador)).find((medio) => medio.claveDeSistema === 'efectivo')!;
    const { id, claveDeSistema, ...datos } = efectivo;

    const inactivar = casos.actualizar.ejecutar(operador, {
      medioDePagoId: id,
      solicitud: { ...datos, activo: false },
    });
    const noEfectivo = casos.actualizar.ejecutar(operador, {
      medioDePagoId: id,
      solicitud: { ...datos, esEfectivo: false },
    });

    await expect(inactivar).rejects.toThrow(MedioDeSistemaProtegido);
    await expect(noEfectivo).rejects.toThrow(MedioDeSistemaProtegido);
    await expect(casos.eliminar.ejecutar(operador, id)).rejects.toThrow(MedioDeSistemaProtegido);
  });

  it('cambia sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      medioDePagoId: creado.id,
      solicitud: solicitud({ nombre: 'Registro cambiado' }),
    });

    expect(cambiado.nombre).toBe('Registro cambiado');
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no se registra sin "Nombre"', async () => {
    const invalido = casos.crear.ejecutar(operador, solicitud({ nombre: '  ' }));

    await expect(invalido).rejects.toThrow(MedioDePagoInvalido);
  });

  it('se inactiva sin perder sus datos', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.actualizar.ejecutar(operador, {
      medioDePagoId: creado.id,
      solicitud: solicitud({ activo: false }),
    });

    expect(inactivo).toEqual({ ...creado, activo: false });
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.medios-de-pago:inactivar']);
  });

  it('elimina uno propio y queda en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).not.toContainEqual(creado);
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.medios-de-pago:eliminar']);
  });
});
