import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Caja } from '../../../dominio/caja.js';
import { CajaConTurnoAbierto, CajaDirectaIntocable, CajaInvalida } from '../../../dominio/errores-de-cajas.js';
import { AccesosACajasEnMemoria, CajasEnMemoria, TurnosEnMemoria } from '../../../pruebas/dobles-de-cajas.js';
import type { SolicitudDeCaja } from '../../dto/caja.dto.js';
import { ActualizarCaja } from './actualizar-caja.js';
import { CrearCaja } from './crear-caja.js';
import { EliminarCaja } from './eliminar-caja.js';
import { ListarCajas } from './listar-cajas.js';
import { ObtenerCaja } from './obtener-caja.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const solicitud = (cambios: Partial<SolicitudDeCaja> = {}): SolicitudDeCaja => ({
  nombre: 'Caja principal',
  localidadId: null,
  bodegaId: null,
  activa: true,
  ...cambios,
});

/** Como el disparador de la base de datos: quien crea la caja queda con acceso a ella. */
class CajasConCreador extends CajasEnMemoria {
  constructor(private readonly accesos: AccesosACajasEnMemoria) {
    super();
  }

  override async agregar(caja: Caja): Promise<void> {
    await super.agregar(caja);
    this.accesos.dar(caja.id.valor, { usuarioId: operador.usuarioId, usuario: 'creador' });
  }
}

let accesos: AccesosACajasEnMemoria;
let cajas: CajasConCreador;
let turnos: TurnosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let dependencias: ConstructorParameters<typeof CrearCaja>[0];

beforeEach(() => {
  accesos = new AccesosACajasEnMemoria();
  cajas = new CajasConCreador(accesos);
  turnos = new TurnosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: cajas,
    consultas: cajas,
    auditoria,
    accesos,
    turnos,
  };
});

const directa = async () => {
  const caja = Caja.reconstruir({
    ...Caja.crear(Identificador.desde(operador.empresaId), solicitud({ nombre: 'Venta directa' })).instantanea(),
    clase: 'directa',
  });
  await cajas.agregar(caja);
  return caja.id.valor;
};

describe('CrearCaja', () => {
  it('crea una caja con turno y deja en la auditoría el acceso del creador', async () => {
    const creada = await new CrearCaja(dependencias).ejecutar(operador, solicitud());

    expect(creada).toMatchObject({ nombre: 'Caja principal', clase: 'con_turno', activa: true });
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'cuentas-por-cobrar.accesos-a-cajas',
        accion: 'asignar',
        registroId: creada.id,
        anterior: expect.objectContaining({ usuarioId: operador.usuarioId, aSiMismo: true }),
      }),
    ]);
  });

  it('al importar no asigna ni audita: devuelve la caja sin volver a leerla', async () => {
    const creada = await new CrearCaja(dependencias).ejecutar({ ...operador, sinAsignarAlCrear: true }, solicitud());

    expect(creada.nombre).toBe('Caja principal');
    expect(auditoria.entradas).toEqual([]);
  });

  it('rechaza un nombre vacío sin escribir nada', async () => {
    await expect(new CrearCaja(dependencias).ejecutar(operador, solicitud({ nombre: ' ' }))).rejects.toThrow(
      CajaInvalida,
    );
    expect(await cajas.listar()).toEqual([]);
  });
});

describe('ActualizarCaja', () => {
  const crear = () => new CrearCaja(dependencias).ejecutar(operador, solicitud());

  it('cambia los datos y bloquea la fila para actualizar', async () => {
    const { id } = await crear();

    const cambiada = await new ActualizarCaja(dependencias).ejecutar(operador, {
      cajaId: id,
      solicitud: solicitud({ nombre: 'Caja del frente' }),
    });

    expect(cambiada.nombre).toBe('Caja del frente');
    expect(cajas.bloqueos).toEqual(['actualizar']);
  });

  it('inactivar y reactivar quedan en la auditoría', async () => {
    const { id } = await crear();
    const actualizar = new ActualizarCaja(dependencias);

    await actualizar.ejecutar(operador, { cajaId: id, solicitud: solicitud({ activa: false }) });
    await actualizar.ejecutar(operador, { cajaId: id, solicitud: solicitud({ activa: true }) });

    expect(auditoria.acciones().slice(-2)).toEqual([
      'cuentas-por-cobrar.cajas:inactivar',
      'cuentas-por-cobrar.cajas:reactivar',
    ]);
  });

  it('no inactiva una caja con turno abierto', async () => {
    const { id } = await crear();
    turnos.registros.push({ instantanea: () => ({ cajaId: id }) } as never);

    await expect(
      new ActualizarCaja(dependencias).ejecutar(operador, { cajaId: id, solicitud: solicitud({ activa: false }) }),
    ).rejects.toThrow(CajaConTurnoAbierto);
  });

  it('no toca la caja directa y responde no encontrada si no existe', async () => {
    const actualizar = new ActualizarCaja(dependencias);

    await expect(
      actualizar.ejecutar(operador, { cajaId: await directa(), solicitud: solicitud({ activa: false }) }),
    ).rejects.toThrow(CajaDirectaIntocable);
    await expect(actualizar.ejecutar(operador, { cajaId: randomUUID(), solicitud: solicitud() })).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });
});

describe('EliminarCaja', () => {
  it('elimina la caja y deja en la auditoría cómo estaba y quién tenía acceso', async () => {
    const { id } = await new CrearCaja(dependencias).ejecutar(operador, solicitud());

    await new EliminarCaja(dependencias).ejecutar(operador, id);

    expect(await cajas.listar()).toEqual([]);
    expect(auditoria.entradas.at(-1)).toMatchObject({
      recurso: 'cuentas-por-cobrar.cajas',
      accion: 'eliminar',
      registroId: id,
      anterior: { nombre: 'Caja principal', usuariosConAcceso: [{ usuarioId: operador.usuarioId }] },
    });
  });

  it('no elimina la caja directa', async () => {
    await expect(new EliminarCaja(dependencias).ejecutar(operador, await directa())).rejects.toThrow(
      CajaDirectaIntocable,
    );
  });
});

describe('ListarCajas y ObtenerCaja', () => {
  it('lista por nombre y obtiene una; una inexistente no se encuentra', async () => {
    const crear = new CrearCaja(dependencias);
    const b = await crear.ejecutar(operador, solicitud({ nombre: 'B' }));
    await crear.ejecutar(operador, solicitud({ nombre: 'A' }));

    expect((await new ListarCajas(dependencias).ejecutar(operador)).map((c) => c.nombre)).toEqual(['A', 'B']);
    expect((await new ObtenerCaja(dependencias).ejecutar(operador, b.id)).nombre).toBe('B');
    await expect(new ObtenerCaja(dependencias).ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});
