import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { MotivoDeSolicitudInvalido } from '../../../dominio/errores-de-solicitudes.js';
import { Solicitud, type DatosDeSolicitud, type PropiedadesDeSolicitud } from '../../../dominio/solicitud.js';
import { SolicitudesEnMemoria } from '../../../pruebas/dobles-de-solicitudes.js';
import {
  AprobadorEsElSolicitante,
  SolicitudYaResuelta,
  SoloElSolicitanteCancela,
  SuperaccesoNoAprueba,
  YaAprobada,
} from '../../errores-de-resolucion.js';
import { AprobarSolicitud } from './aprobar-solicitud.js';
import { CancelarSolicitud } from './cancelar-solicitud.js';
import type { DependenciasDeResolucion } from './dependencias-de-resolucion.js';
import { RechazarSolicitud } from './rechazar-solicitud.js';

const solicitante = operadorDePrueba();
const aprobador = operadorDePrueba({ empresaId: solicitante.empresaId, cuentaId: solicitante.cuentaId });
const otroAprobador = operadorDePrueba({ empresaId: solicitante.empresaId, cuentaId: solicitante.cuentaId });
const soporte = operadorDePrueba({ empresaId: solicitante.empresaId, esSuperacceso: true });
const TODOS = () => true;

const datos: DatosDeSolicitud = {
  tipo: 'cheque',
  cuentaBancariaId: 'cuenta-1',
  cuentaDestinoId: null,
  chequeraId: 'chequera-1',
  fecha: '2026-11-20',
  monto: '1500.00',
  beneficiario: 'Juan Pérez',
  conceptoId: 'concepto-1',
  referencia: null,
  observaciones: null,
  terceroId: null,
  noNegociable: true,
  paraAbonoEnCuenta: false,
};

let solicitudes: SolicitudesEnMemoria;
let dependencias: DependenciasDeResolucion;
let llamadasDelEjecutor: { fecha: string; solicitud: Readonly<PropiedadesDeSolicitud> }[];
let auditoria: AuditoriaEnMemoria;
let reloj: RelojFijo;
let falla: Error | null;

/** Una solicitud pendiente que pidió `solicitante`, con `requeridas` aprobaciones. */
async function pedir(requeridas: 1 | 2 = 1, cambios: Partial<DatosDeSolicitud> = {}): Promise<string> {
  const solicitud = Solicitud.crear(
    Identificador.desde(solicitante.empresaId),
    { ...datos, ...cambios },
    {
      aprobacionesRequeridas: requeridas,
      acumuladoAlSolicitar: '1500.00',
      montoEnQuetzales: '1500.00',
      numero: 1,
      anioDeNumero: 0,
    },
  );
  solicitudes.solicitantes.set(solicitud.id.valor, solicitante.usuarioId);
  const propiedades = solicitud.instantanea();
  await solicitudes.agregar(Solicitud.reconstruir({ ...propiedades, solicitadaPor: solicitante.usuarioId }));
  return solicitud.id.valor;
}

beforeEach(() => {
  solicitudes = new SolicitudesEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  reloj = new RelojFijo('2026-11-24');
  llamadasDelEjecutor = [];
  falla = null;
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: solicitudes,
    consultas: solicitudes,
    auditoria,
    reloj,
    ejecutor: {
      async ejecutar(_operador, solicitud, fecha) {
        if (falla) throw falla;
        llamadasDelEjecutor.push({ fecha, solicitud });
        return { movimientoId: 'movimiento-nuevo', transferenciaId: null };
      },
    },
  };
});

const aprobar = (operador: typeof aprobador, solicitudId: string) =>
  new AprobarSolicitud(dependencias).ejecutar({ operador, puede: TODOS, solicitudId });

describe('AprobarSolicitud', () => {
  it('con un aprobador ejecuta y deja la solicitud aprobada y ligada al movimiento', async () => {
    const id = await pedir(1);

    const resultado = await aprobar(aprobador, id);

    expect(resultado).toMatchObject({
      estado: 'aprobada',
      movimientoId: 'movimiento-nuevo',
      resueltaPor: aprobador.usuarioId,
    });
    expect(llamadasDelEjecutor).toHaveLength(1);
  });

  it('con dos aprobadores, la primera aprobación no ejecuta y la segunda sí', async () => {
    const id = await pedir(2);

    const primera = await aprobar(aprobador, id);
    expect(primera).toMatchObject({ estado: 'solicitada', puedeAprobar: false });
    expect(llamadasDelEjecutor).toHaveLength(0);

    const segunda = await aprobar(otroAprobador, id);
    expect(segunda).toMatchObject({ estado: 'aprobada', resueltaPor: otroAprobador.usuarioId });
    expect(segunda.aprobaciones.map((a) => a.usuarioId)).toEqual([aprobador.usuarioId, otroAprobador.usuarioId]);
    expect(llamadasDelEjecutor).toHaveLength(1);
  });

  it('quien pidió el pago no lo aprueba, aunque tenga todos los permisos', async () => {
    const id = await pedir(1);

    await expect(aprobar(solicitante, id)).rejects.toBeInstanceOf(AprobadorEsElSolicitante);
    expect(llamadasDelEjecutor).toHaveLength(0);
  });

  it('el superacceso no aprueba', async () => {
    const id = await pedir(1);

    await expect(aprobar(soporte, id)).rejects.toBeInstanceOf(SuperaccesoNoAprueba);
  });

  it('la misma persona no aprueba dos veces', async () => {
    const id = await pedir(2);
    await aprobar(aprobador, id);

    await expect(aprobar(aprobador, id)).rejects.toBeInstanceOf(YaAprobada);
  });

  it('lo ya resuelto responde «ya resuelta»', async () => {
    const id = await pedir(1);
    await aprobar(aprobador, id);

    await expect(aprobar(otroAprobador, id)).rejects.toBeInstanceOf(SolicitudYaResuelta);
  });

  it('usa la fecha de hoy si la pedida ya pasó, y conserva una futura (posfechado)', async () => {
    await aprobar(aprobador, await pedir(1, { fecha: '2026-11-20' }));
    await aprobar(aprobador, await pedir(1, { fecha: '2026-12-15' }));
    await aprobar(aprobador, await pedir(1, { fecha: '2026-11-24' }));

    expect(llamadasDelEjecutor.map(({ fecha }) => fecha)).toEqual(['2026-11-24', '2026-12-15', '2026-11-24']);
  });

  it('si el registro falla, el error sube tal cual para que la transacción deshaga la aprobación', async () => {
    const id = await pedir(1);
    falla = new Error('Saldo insuficiente');

    await expect(aprobar(aprobador, id)).rejects.toThrow('Saldo insuficiente');
  });
});

describe('RechazarSolicitud y CancelarSolicitud', () => {
  it('rechazar deja el motivo, la audita como «anular» con la solicitud como estaba y no registra nada', async () => {
    const id = await pedir(2);
    await aprobar(aprobador, id);

    const resultado = await new RechazarSolicitud(dependencias).ejecutar({
      operador: otroAprobador,
      puede: TODOS,
      solicitudId: id,
      motivo: 'No hay presupuesto',
    });

    expect(resultado).toMatchObject({ estado: 'rechazada', motivo: 'No hay presupuesto' });
    expect(llamadasDelEjecutor).toHaveLength(0);
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'bancos.solicitudes',
      accion: 'anular',
      registroId: id,
      motivo: 'No hay presupuesto',
      anterior: { estado: 'solicitada' },
    });
  });

  it('cancelar solo lo hace quien la pidió y con el permiso de la acción', async () => {
    const id = await pedir(1);
    const cancelar = new CancelarSolicitud(dependencias);

    await expect(
      cancelar.ejecutar({ operador: aprobador, puede: TODOS, solicitudId: id, motivo: 'Mío no es' }),
    ).rejects.toBeInstanceOf(SoloElSolicitanteCancela);
    await expect(
      cancelar.ejecutar({ operador: solicitante, puede: () => false, solicitudId: id, motivo: 'Sin permiso' }),
    ).rejects.toBeInstanceOf(AccesoDenegado);
    const cancelada = await cancelar.ejecutar({
      operador: solicitante,
      puede: TODOS,
      solicitudId: id,
      motivo: 'Error',
    });

    expect(cancelada).toMatchObject({ estado: 'cancelada', motivo: 'Error' });
    expect(auditoria.acciones()).toEqual(['bancos.solicitudes:anular']);
  });

  it('el motivo es obligatorio y lo ya resuelto no se cancela', async () => {
    const id = await pedir(1);
    const cancelar = new CancelarSolicitud(dependencias);

    await expect(
      cancelar.ejecutar({ operador: solicitante, puede: TODOS, solicitudId: id, motivo: '  ' }),
    ).rejects.toBeInstanceOf(MotivoDeSolicitudInvalido);
    await aprobar(aprobador, id);
    await expect(
      cancelar.ejecutar({ operador: solicitante, puede: TODOS, solicitudId: id, motivo: 'Tarde' }),
    ).rejects.toBeInstanceOf(SolicitudYaResuelta);
  });
});
